import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { getUserEntitlementsOnly } from '@/lib/billing'
import {
  generateProjectApiKey,
  getProjectApiKeyLastFour,
  hashProjectApiKey,
} from '@/lib/project-api-keys'
import { readJsonBody } from '@/lib/api-request'
import {
  API_KEY_PRESETS,
  isValidProjectApiScope,
  type ApiKeyPresetId,
  type ProjectApiScope,
} from '@feedbacks/shared'

type RouteParams = { params: Promise<{ id: string }> }

const MAX_ACTIVE_KEYS_PER_PROJECT = 25

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const { project, admin } = result

    // Fetch scoped keys, recent MCP tool call logs, and lightweight playground context in parallel
    const [
      extended,
      { data: logs },
      { data: recentFeedback },
      { data: recentSignals },
      { data: recentUpdates },
      oauthRes,
    ] = await Promise.all([
      admin
        .from('project_api_keys')
        .select('id, project_id, name, description, preset, key_last_four, scopes, rate_limit_per_min, request_count, created_at, expires_at, revoked_at, last_used_at')
        .eq('project_id', project.id)
        .order('created_at', { ascending: false })
        .limit(50),
      admin
        .from('mcp_tool_logs')
        .select('id, project_id, api_key_id, key_name, tool_name, status, duration_ms, summary, created_at')
        .eq('project_id', project.id)
        .order('created_at', { ascending: false })
        .limit(30),
      admin
        .from('feedback')
        .select('id, message, type, status, email')
        .eq('project_id', project.id)
        .eq('is_archived', false)
        .order('created_at', { ascending: false })
        .limit(8),
      admin
        .from('feedback_signals')
        .select('id, title, status, category')
        .eq('project_id', project.id)
        .order('updated_at', { ascending: false })
        .limit(8),
      admin
        .from('product_updates')
        .select('id, title, status')
        .eq('project_id', project.id)
        .order('updated_at', { ascending: false })
        .limit(8),
      admin
        .from('mcp_oauth_tokens')
        .select('id, client_id, client_name, scopes, created_at, expires_at, last_used_at, revoked_at')
        .eq('project_id', project.id)
        .is('revoked_at', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(25),
    ])

    // Graceful fallback if migration 067 extended columns are not applied
    let keys: Array<Record<string, unknown>> = []
    if (extended.error) {
      const fallback = await admin
        .from('project_api_keys')
        .select('id, project_id, name, key_last_four, scopes, created_at, expires_at, revoked_at, last_used_at')
        .eq('project_id', project.id)
        .order('created_at', { ascending: false })
        .limit(50)
      keys = (fallback.data || []).map((row) => ({
        ...row,
        description: null,
        preset: 'custom',
        rate_limit_per_min: 60,
        request_count: 0,
      }))
    } else {
      keys = extended.data || []
    }

    const playgroundContext = {
      feedback: (recentFeedback || []).map((row) => ({
        id: row.id,
        label: String(row.message || '').replace(/\s+/g, ' ').trim().slice(0, 72) || 'Untitled feedback',
        type: row.type,
        status: row.status,
        email: row.email || null,
      })),
      signals: (recentSignals || []).map((row) => ({
        id: row.id,
        label: String(row.title || '').slice(0, 72) || 'Untitled signal',
        status: row.status,
        category: row.category,
      })),
      updates: (recentUpdates || []).map((row) => ({
        id: row.id,
        label: String(row.title || '').slice(0, 72) || 'Untitled release note',
        status: row.status,
      })),
    }

    return NextResponse.json({
      project_id: project.id,
      keys,
      oauth_tokens: oauthRes.error ? [] : oauthRes.data || [],
      mcp_logs: logs || [],
      playground_context: playgroundContext,
    })
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

type CreateApiKeyBody = {
  name?: string
  description?: string
  preset?: ApiKeyPresetId
  scopes?: string[]
  rate_limit_per_min?: number
  expires_in_days?: number | null
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const { project, user, admin } = result
    const bodyResult = await readJsonBody<CreateApiKeyBody>(request)
    if (!bodyResult.ok) return bodyResult.response
    const body = bodyResult.data

    const name = body.name?.trim()
    if (!name || name.length < 1 || name.length > 80) {
      return NextResponse.json({ error: 'Key name must be 1–80 characters.' }, { status: 400 })
    }

    const description = body.description?.trim().slice(0, 240) || null
    const presetInput = body.preset || 'custom'
    const validPresets = new Set(['full', 'chatbot', 'coding_agent', 'analytics', 'custom'])
    if (!validPresets.has(presetInput)) {
      return NextResponse.json({ error: 'Invalid key preset.' }, { status: 400 })
    }

    let resolvedScopes: ProjectApiScope[]
    if (presetInput !== 'custom' && (!body.scopes || body.scopes.length === 0)) {
      const presetDef = API_KEY_PRESETS.find((p) => p.id === presetInput)
      resolvedScopes = presetDef ? [...presetDef.scopes] : ['feedback:read', 'project:read']
    } else {
      const rawScopes = Array.isArray(body.scopes) ? body.scopes : []
      resolvedScopes = Array.from(new Set(rawScopes.filter(isValidProjectApiScope)))
    }

    if (resolvedScopes.length === 0) {
      return NextResponse.json({ error: 'Select at least one permission scope.' }, { status: 400 })
    }

    const rateLimitPerMin =
      typeof body.rate_limit_per_min === 'number' && Number.isFinite(body.rate_limit_per_min)
        ? Math.max(10, Math.min(600, Math.trunc(body.rate_limit_per_min)))
        : 60

    let expiresAt: string | null = null
    if (typeof body.expires_in_days === 'number' && Number.isFinite(body.expires_in_days) && body.expires_in_days > 0) {
      const days = Math.min(365, Math.trunc(body.expires_in_days))
      expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
    }

    const nowIso = new Date().toISOString()
    const { count: activeCount } = await admin
      .from('project_api_keys')
      .select('*', { count: 'exact', head: true })
      .eq('project_id', project.id)
      .is('revoked_at', null)
      .or(`expires_at.is.null,expires_at.gt.${nowIso}`)

    const { entitlements } = await getUserEntitlementsOnly(user.id)
    const maxKeys = entitlements.mcpKeyLimit ?? MAX_ACTIVE_KEYS_PER_PROJECT
    if ((activeCount || 0) >= maxKeys) {
      return NextResponse.json(
        {
          code: entitlements.mcpKeyLimit ? 'feature_not_in_plan' : 'key_limit_reached',
          error: entitlements.mcpKeyLimit
            ? `Free plan includes ${entitlements.mcpKeyLimit} active scoped MCP key per project. Upgrade to Pro for unlimited scoped keys, or revoke the existing key first.`
            : `Maximum ${MAX_ACTIVE_KEYS_PER_PROJECT} active keys per project reached. Revoke unused keys first.`,
        },
        { status: entitlements.mcpKeyLimit ? 403 : 400 },
      )
    }

    const plaintextKey = generateProjectApiKey()
    const keyHash = await hashProjectApiKey(plaintextKey)
    const keyLastFour = getProjectApiKeyLastFour(plaintextKey)
    const now = new Date().toISOString()

    // Try extended insert (migration 067); gracefully fall back to base scopes/columns if migration 067 isn't applied yet
    const extendedInsert = await admin
      .from('project_api_keys')
      .insert({
        project_id: project.id,
        name,
        description,
        preset: presetInput,
        key_hash: keyHash,
        key_last_four: keyLastFour,
        scopes: resolvedScopes,
        rate_limit_per_min: rateLimitPerMin,
        created_by: user.id,
        expires_at: expiresAt,
        created_at: now,
      })
      .select('id, project_id, name, description, preset, key_last_four, scopes, rate_limit_per_min, request_count, created_at, expires_at, revoked_at, last_used_at')
      .single()

    let createdKey = extendedInsert.data as Record<string, unknown> | null

    if (extendedInsert.error) {
      const legacyAllowed = new Set(['feedback:read', 'feedback:write', 'project:read', 'project:write', 'setup:read'])
      const legacyScopes = resolvedScopes.filter((s) => legacyAllowed.has(s))
      const fallbackInsert = await admin
        .from('project_api_keys')
        .insert({
          project_id: project.id,
          name,
          key_hash: keyHash,
          key_last_four: keyLastFour,
          scopes: legacyScopes.length > 0 ? legacyScopes : ['feedback:read', 'project:read'],
          expires_at: expiresAt,
          created_at: now,
        })
        .select('id, project_id, name, key_last_four, scopes, created_at, expires_at, revoked_at, last_used_at')
        .single()

      if (fallbackInsert.error || !fallbackInsert.data) {
        return NextResponse.json({ error: 'Failed to create API key.' }, { status: 500 })
      }
      createdKey = {
        ...fallbackInsert.data,
        description,
        preset: presetInput,
        rate_limit_per_min: rateLimitPerMin,
        request_count: 0,
      }
    }

    await Promise.all([
      admin.from('project_api_key_events').insert({
        project_id: project.id,
        api_key_id: createdKey?.id,
        actor_user_id: user.id,
        event_type: 'created',
        metadata: { name, preset: presetInput, scopes: resolvedScopes },
        created_at: now,
      }),
      admin
        .from('projects')
        .update({ api_key_last_four: keyLastFour, updated_at: now })
        .eq('id', project.id),
    ])

    return NextResponse.json(
      {
        api_key: plaintextKey,
        key: createdKey,
      },
      { status: 201 },
    )
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
