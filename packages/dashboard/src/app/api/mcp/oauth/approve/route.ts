import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase-server'
import { getUserEntitlementsOnly } from '@/lib/billing'
import { readJsonBody } from '@/lib/api-request'
import { checkRateLimit } from '@/lib/rate-limit'
import {
  doesRedirectUriMatchRegistered,
  generateOAuthAuthCode,
  hashOAuthSecret,
  sanitizeOAuthScopes,
} from '@/lib/mcp-oauth'

const MAX_ACTIVE_OAUTH_TOKENS_FREE = 10
const MAX_ACTIVE_OAUTH_TOKENS_PRO = 50

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const rate = await checkRateLimit(request, 'mcp-oauth-approve', 25, 1, user.id)
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many authorization attempts. Please wait a minute.' },
      { status: 429 },
    )
  }

  const bodyResult = await readJsonBody<{
    clientId?: string
    redirectUri?: string
    state?: string
    codeChallenge?: string
    projectId?: string
    scopes?: string[]
  }>(request, { maxBytes: 8_192 })
  if (!bodyResult.ok) return bodyResult.response

  const { clientId, redirectUri, state, codeChallenge, projectId, scopes } = bodyResult.data
  if (!clientId || !redirectUri || !codeChallenge || !projectId) {
    return NextResponse.json({ error: 'Missing required OAuth authorization parameters.' }, { status: 400 })
  }

  const admin = await createAdminSupabase()
  const [{ data: client }, { data: project }] = await Promise.all([
    admin
      .from('mcp_oauth_clients')
      .select('client_id, client_name, redirect_uris')
      .eq('client_id', clientId)
      .maybeSingle(),
    admin
      .from('projects')
      .select('id, plan_frozen_at')
      .eq('id', projectId)
      .eq('owner_user_id', user.id)
      .maybeSingle(),
  ])

  if (!client || !doesRedirectUriMatchRegistered(redirectUri, client.redirect_uris || [])) {
    return NextResponse.json(
      { error: 'Unregistered OAuth client or redirect URI mismatch.' },
      { status: 400 },
    )
  }

  if (!project) {
    return NextResponse.json({ error: 'Project not found.' }, { status: 404 })
  }
  if (project.plan_frozen_at) {
    return NextResponse.json(
      { error: 'This project is frozen on your current plan. Upgrade to Pro to connect MCP clients.' },
      { status: 403 },
    )
  }

  const { entitlements } = await getUserEntitlementsOnly(user.id)
  const maxActiveTokens = entitlements.planTier === 'pro' ? MAX_ACTIVE_OAUTH_TOKENS_PRO : MAX_ACTIVE_OAUTH_TOKENS_FREE
  const { count: activeTokenCount } = await admin
    .from('mcp_oauth_tokens')
    .select('id', { count: 'exact', head: true })
    .eq('project_id', project.id)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())

  if ((activeTokenCount || 0) >= maxActiveTokens) {
    return NextResponse.json(
      {
        error: `This project already has ${maxActiveTokens} active OAuth sessions. Revoke an unused client in API & AI first.`,
      },
      { status: 403 },
    )
  }

  const code = generateOAuthAuthCode()
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString()

  const { error } = await admin.from('mcp_oauth_codes').insert({
    code_hash: hashOAuthSecret(code),
    client_id: client.client_id,
    user_id: user.id,
    project_id: project.id,
    scopes: sanitizeOAuthScopes(scopes),
    redirect_uri: redirectUri,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    expires_at: expiresAt,
  })

  if (error) {
    return NextResponse.json(
      { error: 'OAuth tables are not ready yet. Apply migration 070 or use a scoped fb_live_ key.' },
      { status: 500 },
    )
  }

  const target = new URL(redirectUri)
  target.searchParams.set('code', code)
  if (state) target.searchParams.set('state', state)

  return NextResponse.json(
    { redirectUrl: target.toString() },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
