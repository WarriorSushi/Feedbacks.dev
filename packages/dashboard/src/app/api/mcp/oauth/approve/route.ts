import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase-server'
import { readJsonBody } from '@/lib/api-request'
import {
  generateOAuthAuthCode,
  hashOAuthSecret,
  isAllowedOAuthRedirectUri,
  sanitizeOAuthScopes,
} from '@/lib/mcp-oauth'

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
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
  if (!isAllowedOAuthRedirectUri(redirectUri)) {
    return NextResponse.json({ error: 'Redirect URI is not allowed.' }, { status: 400 })
  }

  const admin = await createAdminSupabase()
  const { data: project } = await admin
    .from('projects')
    .select('id')
    .eq('id', projectId)
    .eq('owner_user_id', user.id)
    .maybeSingle()

  if (!project) {
    return NextResponse.json({ error: 'Project not found.' }, { status: 404 })
  }

  const code = generateOAuthAuthCode()
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString()

  const { error } = await admin.from('mcp_oauth_codes').insert({
    code_hash: hashOAuthSecret(code),
    client_id: clientId,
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

  return NextResponse.json({ redirectUrl: target.toString() })
}
