import { after } from 'next/server'
import { NextResponse } from 'next/server'
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase-server'
import { hashProjectApiKey, isPrivateProjectApiKey } from '@/lib/project-api-keys'
import { hashOAuthSecret, isMcpOAuthToken } from '@/lib/mcp-oauth'
import type { Project } from '@/lib/types'
import type { ProjectApiScope } from '@feedbacks/shared'
import type { SupabaseClient } from '@supabase/supabase-js'

export const SAFE_PROJECT_COLUMNS = 'id, owner_user_id, name, api_key_last_four, domain, webhooks, settings, environment, test_namespace, expires_at, quarantined_at, plan_frozen_at, plan_freeze_reason, created_at, updated_at'

export type { ProjectApiScope }

export interface AuthenticatedApiKeyContext {
  project: Project
  apiKeyId: string | null
  rateLimitBucketId?: string
  keyName: string
  scopes: ProjectApiScope[]
  rateLimitPerMin: number
}

export function extractPrivateApiKeyFromRequest(request: Request): string | null {
  const xApiKey = request.headers.get('X-API-Key')?.trim()
  if (xApiKey) return xApiKey

  const authHeader = request.headers.get('Authorization')?.trim()
  if (authHeader) {
    const match = /^Bearer\s+(.+)$/i.exec(authHeader)
    if (match?.[1]) return match[1].trim()
  }

  return null
}

export async function authenticateApiKey(
  request: Request,
  requiredScope: ProjectApiScope | 'any',
): Promise<AuthenticatedApiKeyContext | null> {
  const apiKey = extractPrivateApiKeyFromRequest(request)
  if (!apiKey || apiKey.length > 200) return null

  // Support Remote MCP OAuth 2.1 bearer tokens (fb_mcp_...)
  if (isMcpOAuthToken(apiKey)) {
    const admin = await createAdminSupabase()
    const tokenHash = hashOAuthSecret(apiKey)
    const { data: oauthRow, error } = await admin
      .from('mcp_oauth_tokens')
      .select('id, project_id, client_name, scopes, expires_at, revoked_at')
      .eq('token_hash', tokenHash)
      .maybeSingle()

    if (error || !oauthRow || oauthRow.revoked_at || Date.parse(oauthRow.expires_at) <= Date.now()) {
      return null
    }
    const scopes = (oauthRow.scopes || []) as ProjectApiScope[]
    if (requiredScope !== 'any' && !scopes.includes(requiredScope)) return null

    const { data: project } = await admin
      .from('projects')
      .select(SAFE_PROJECT_COLUMNS)
      .eq('id', oauthRow.project_id)
      .maybeSingle()
    if (!project || project.plan_frozen_at) return null

    const usedAt = new Date().toISOString()
    try {
      after(async () => {
        await admin.from('mcp_oauth_tokens').update({ last_used_at: usedAt }).eq('id', oauthRow.id)
      })
    } catch {
      void admin.from('mcp_oauth_tokens').update({ last_used_at: usedAt }).eq('id', oauthRow.id)
    }

    return {
      project: project as Project,
      apiKeyId: null,
      rateLimitBucketId: `oauth:${oauthRow.id}`,
      keyName: `OAuth: ${oauthRow.client_name}`,
      scopes,
      rateLimitPerMin: 120,
    }
  }

  if (!isPrivateProjectApiKey(apiKey)) return null

  const admin = await createAdminSupabase()
  const keyHash = await hashProjectApiKey(apiKey)

  // Try selecting upgraded columns first, fall back cleanly if migration 067 is not yet applied
  let keyRecord: {
    id: string
    project_id: string
    name: string
    scopes: string[]
    expires_at: string | null
    revoked_at: string | null
    last_used_at: string | null
    rate_limit_per_min?: number | null
    request_count?: number | null
  } | null = null

  const extendedLookup = await admin
    .from('project_api_keys')
    .select('id, project_id, name, scopes, expires_at, revoked_at, last_used_at, rate_limit_per_min, request_count')
    .eq('key_hash', keyHash)
    .maybeSingle()

  if (extendedLookup.error) {
    const fallbackLookup = await admin
      .from('project_api_keys')
      .select('id, project_id, name, scopes, expires_at, revoked_at, last_used_at')
      .eq('key_hash', keyHash)
      .maybeSingle()
    keyRecord = fallbackLookup.data
  } else {
    keyRecord = extendedLookup.data
  }

  if (
    !keyRecord ||
    keyRecord.revoked_at ||
    (keyRecord.expires_at && new Date(keyRecord.expires_at).getTime() <= Date.now())
  ) {
    return null
  }

  const scopes = (keyRecord.scopes || []) as ProjectApiScope[]
  if (requiredScope !== 'any' && !scopes.includes(requiredScope)) {
    await admin.from('project_api_key_events').insert({
      project_id: keyRecord.project_id,
      api_key_id: keyRecord.id,
      event_type: 'rejected',
      metadata: { reason: 'missing_scope', required_scope: requiredScope },
    })
    return null
  }

  const { data: project } = await admin
    .from('projects')
    .select(SAFE_PROJECT_COLUMNS)
    .eq('id', keyRecord.project_id)
    .maybeSingle()

  if (!project || project.plan_frozen_at) return null

  const usedAt = new Date().toISOString()
  const lastUsedAt = keyRecord.last_used_at ? new Date(keyRecord.last_used_at).getTime() : 0
  const shouldRecordUsageEvent = Date.now() - lastUsedAt > 5 * 60 * 1000

  const updatePayload: Record<string, unknown> = { last_used_at: usedAt }
  if (typeof keyRecord.request_count === 'number') {
    updatePayload.request_count = keyRecord.request_count + 1
  }

  const runUsageWrite = async () => {
    try {
      await Promise.all([
        admin.from('project_api_keys').update(updatePayload).eq('id', keyRecord.id),
        shouldRecordUsageEvent
          ? admin.from('project_api_key_events').insert({
              project_id: keyRecord.project_id,
              api_key_id: keyRecord.id,
              event_type: 'used',
              metadata: { scope: requiredScope },
              created_at: usedAt,
            })
          : Promise.resolve(),
      ])
    } catch {
      // Non-blocking API key telemetry write
    }
  }

  try {
    after(runUsageWrite)
  } catch {
    void runUsageWrite()
  }

  return {
    project: project as Project,
    apiKeyId: keyRecord.id,
    rateLimitBucketId: `key:${keyRecord.id}`,
    keyName: keyRecord.name || 'API key',
    scopes,
    rateLimitPerMin: typeof keyRecord.rate_limit_per_min === 'number' && keyRecord.rate_limit_per_min >= 10
      ? keyRecord.rate_limit_per_min
      : 60,
  }
}

type AuthResult =
  | { error: NextResponse }
  | { user: { id: string }; project: Project; admin: SupabaseClient }

/**
 * Get the authenticated user and verify they own the given project.
 * Returns the user, project, and admin client, or an error NextResponse.
 */
export async function getAuthedUserAndProject(projectId: string): Promise<AuthResult> {
  const supabase = await createServerSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }

  const admin = await createAdminSupabase()
  const { data: project, error } = await admin
    .from('projects')
    .select(SAFE_PROJECT_COLUMNS)
    .eq('id', projectId)
    .eq('owner_user_id', user.id)
    .single()

  if (error || !project) return { error: NextResponse.json({ error: 'Project not found' }, { status: 404 }) }
  return { user, project: project as Project, admin }
}
