import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import {
  generateMcpOAuthToken,
  hashOAuthSecret,
  verifyPkceS256,
} from '@/lib/mcp-oauth'

export async function POST(request: NextRequest) {
  const contentType = request.headers.get('content-type') || ''
  let grantType = ''
  let code = ''
  let redirectUri = ''
  let codeVerifier = ''
  let clientId = ''

  if (contentType.includes('application/x-www-form-urlencoded')) {
    const form = await request.formData()
    grantType = String(form.get('grant_type') || '')
    code = String(form.get('code') || '')
    redirectUri = String(form.get('redirect_uri') || '')
    codeVerifier = String(form.get('code_verifier') || '')
    clientId = String(form.get('client_id') || '')
  } else {
    const json = (await request.json().catch(() => ({}))) as Record<string, unknown>
    grantType = String(json.grant_type || '')
    code = String(json.code || '')
    redirectUri = String(json.redirect_uri || '')
    codeVerifier = String(json.code_verifier || '')
    clientId = String(json.client_id || '')
  }

  if (grantType !== 'authorization_code' || !code || !codeVerifier) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 })
  }

  const admin = await createAdminSupabase()
  const codeHash = hashOAuthSecret(code)

  const { data: authCode } = await admin
    .from('mcp_oauth_codes')
    .select('code_hash, client_id, user_id, project_id, scopes, redirect_uri, code_challenge, expires_at, used_at')
    .eq('code_hash', codeHash)
    .maybeSingle()

  if (!authCode || authCode.used_at || Date.parse(authCode.expires_at) <= Date.now()) {
    return NextResponse.json({ error: 'invalid_grant', error_description: 'Authorization code is invalid or expired.' }, { status: 400 })
  }
  if (clientId && clientId !== authCode.client_id) {
    return NextResponse.json({ error: 'invalid_grant', error_description: 'Client mismatch.' }, { status: 400 })
  }
  if (redirectUri && redirectUri !== authCode.redirect_uri) {
    return NextResponse.json({ error: 'invalid_grant', error_description: 'Redirect URI mismatch.' }, { status: 400 })
  }
  if (!verifyPkceS256(codeVerifier, authCode.code_challenge)) {
    return NextResponse.json({ error: 'invalid_grant', error_description: 'Invalid PKCE code_verifier.' }, { status: 400 })
  }

  const { data: consumed } = await admin
    .from('mcp_oauth_codes')
    .update({ used_at: new Date().toISOString() })
    .eq('code_hash', codeHash)
    .is('used_at', null)
    .select('code_hash')
    .maybeSingle()

  if (!consumed) {
    return NextResponse.json({ error: 'invalid_grant', error_description: 'Authorization code already used.' }, { status: 400 })
  }

  const { data: client } = await admin
    .from('mcp_oauth_clients')
    .select('client_name')
    .eq('client_id', authCode.client_id)
    .maybeSingle()

  const accessToken = generateMcpOAuthToken()
  const expiresIn = 30 * 24 * 3600
  const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString()

  const { error: tokenError } = await admin.from('mcp_oauth_tokens').insert({
    token_hash: hashOAuthSecret(accessToken),
    client_id: authCode.client_id,
    client_name: client?.client_name || 'MCP Coding Agent',
    user_id: authCode.user_id,
    project_id: authCode.project_id,
    scopes: authCode.scopes,
    expires_at: expiresAt,
  })

  if (tokenError) {
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }

  return NextResponse.json({
    access_token: accessToken,
    token_type: 'Bearer',
    expires_in: expiresIn,
    scope: (authCode.scopes || []).join(' '),
  })
}
