import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { checkRateLimit } from '@/lib/rate-limit'
import { readRequestBodyWithLimit, RequestBodyTooLargeError } from '@/lib/request-body-limit'
import {
  OAUTH_CORS_HEADERS,
  generateMcpOAuthToken,
  hashOAuthSecret,
  verifyPkceS256,
} from '@/lib/mcp-oauth'

const TOKEN_HEADERS: Record<string, string> = {
  ...OAUTH_CORS_HEADERS,
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: OAUTH_CORS_HEADERS })
}

export async function POST(request: NextRequest) {
  const rate = await checkRateLimit(request, 'mcp-oauth-token', 30, 1)
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'temporarily_unavailable', error_description: 'Too many token exchange attempts.' },
      { status: 429, headers: { ...TOKEN_HEADERS, 'Retry-After': '60' } },
    )
  }

  let bodyBytes: Uint8Array
  try {
    bodyBytes = await readRequestBodyWithLimit(request, 16_384)
  } catch (err) {
    if (err instanceof RequestBodyTooLargeError) {
      return NextResponse.json({ error: 'invalid_request' }, { status: 413, headers: TOKEN_HEADERS })
    }
    return NextResponse.json({ error: 'invalid_request' }, { status: 400, headers: TOKEN_HEADERS })
  }

  const rawText = new TextDecoder().decode(bodyBytes)
  const contentType = (request.headers.get('content-type') || '').toLowerCase()
  let grantType = ''
  let code = ''
  let redirectUri = ''
  let codeVerifier = ''
  let clientId = ''

  if (contentType.includes('application/x-www-form-urlencoded')) {
    const params = new URLSearchParams(rawText)
    grantType = String(params.get('grant_type') || '')
    code = String(params.get('code') || '')
    redirectUri = String(params.get('redirect_uri') || '')
    codeVerifier = String(params.get('code_verifier') || '')
    clientId = String(params.get('client_id') || '')
  } else {
    let json: Record<string, unknown> = {}
    try {
      const parsed = JSON.parse(rawText || '{}')
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        json = parsed as Record<string, unknown>
      }
    } catch {
      return NextResponse.json({ error: 'invalid_request' }, { status: 400, headers: TOKEN_HEADERS })
    }
    grantType = String(json.grant_type || '')
    code = String(json.code || '')
    redirectUri = String(json.redirect_uri || '')
    codeVerifier = String(json.code_verifier || '')
    clientId = String(json.client_id || '')
  }

  if (grantType !== 'authorization_code' || !code || !codeVerifier || !clientId || !redirectUri) {
    return NextResponse.json(
      { error: 'invalid_request', error_description: 'grant_type, code, client_id, redirect_uri, and code_verifier are required.' },
      { status: 400, headers: TOKEN_HEADERS },
    )
  }

  const admin = await createAdminSupabase()
  const codeHash = hashOAuthSecret(code)

  const { data: authCode } = await admin
    .from('mcp_oauth_codes')
    .select('code_hash, client_id, user_id, project_id, scopes, redirect_uri, code_challenge, expires_at, used_at')
    .eq('code_hash', codeHash)
    .maybeSingle()

  if (!authCode || authCode.used_at || Date.parse(authCode.expires_at) <= Date.now()) {
    return NextResponse.json(
      { error: 'invalid_grant', error_description: 'Authorization code is invalid or expired.' },
      { status: 400, headers: TOKEN_HEADERS },
    )
  }
  if (clientId !== authCode.client_id) {
    return NextResponse.json(
      { error: 'invalid_grant', error_description: 'Client mismatch.' },
      { status: 400, headers: TOKEN_HEADERS },
    )
  }
  if (redirectUri !== authCode.redirect_uri) {
    return NextResponse.json(
      { error: 'invalid_grant', error_description: 'Redirect URI mismatch.' },
      { status: 400, headers: TOKEN_HEADERS },
    )
  }
  if (!verifyPkceS256(codeVerifier, authCode.code_challenge)) {
    return NextResponse.json(
      { error: 'invalid_grant', error_description: 'Invalid PKCE code_verifier.' },
      { status: 400, headers: TOKEN_HEADERS },
    )
  }

  const { data: consumed } = await admin
    .from('mcp_oauth_codes')
    .update({ used_at: new Date().toISOString() })
    .eq('code_hash', codeHash)
    .is('used_at', null)
    .select('code_hash')
    .maybeSingle()

  if (!consumed) {
    return NextResponse.json(
      { error: 'invalid_grant', error_description: 'Authorization code already used.' },
      { status: 400, headers: TOKEN_HEADERS },
    )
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
    return NextResponse.json({ error: 'server_error' }, { status: 500, headers: TOKEN_HEADERS })
  }

  return NextResponse.json(
    {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: expiresIn,
      scope: (authCode.scopes || []).join(' '),
    },
    { headers: TOKEN_HEADERS },
  )
}
