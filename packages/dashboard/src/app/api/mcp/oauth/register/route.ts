import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { readJsonBody } from '@/lib/api-request'
import { checkRateLimit } from '@/lib/rate-limit'
import {
  OAUTH_CORS_HEADERS,
  generateOAuthClientId,
  isAllowedOAuthRedirectUri,
} from '@/lib/mcp-oauth'

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: OAUTH_CORS_HEADERS })
}

export async function POST(request: NextRequest) {
  const rate = await checkRateLimit(request, 'mcp-oauth-register', 20, 1)
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'temporarily_unavailable', error_description: 'Too many client registration requests. Wait a minute.' },
      { status: 429, headers: { ...OAUTH_CORS_HEADERS, 'Retry-After': '60' } },
    )
  }

  const bodyResult = await readJsonBody<{
    client_name?: string
    redirect_uris?: string[]
  }>(request, { maxBytes: 8_192 })
  if (!bodyResult.ok) return bodyResult.response

  const rawUris = Array.isArray(bodyResult.data.redirect_uris) ? bodyResult.data.redirect_uris : []
  const redirectUris = Array.from(
    new Set(
      rawUris
        .filter((u): u is string => typeof u === 'string')
        .map((u) => u.trim())
        .filter(isAllowedOAuthRedirectUri),
    ),
  ).slice(0, 10)

  if (redirectUris.length === 0) {
    return NextResponse.json(
      {
        error: 'invalid_redirect_uri',
        error_description: 'At least one valid HTTPS, localhost, or IDE redirect URI (without fragment or credentials) is required.',
      },
      { status: 400, headers: OAUTH_CORS_HEADERS },
    )
  }

  const clientId = generateOAuthClientId()
  const clientName = (bodyResult.data.client_name || 'MCP Coding Agent').trim().slice(0, 80)

  const admin = await createAdminSupabase()
  const { error } = await admin.from('mcp_oauth_clients').insert({
    client_id: clientId,
    client_name: clientName,
    redirect_uris: redirectUris,
  })

  if (error) {
    return NextResponse.json(
      { error: 'server_error', error_description: 'Could not register OAuth client.' },
      { status: 500, headers: OAUTH_CORS_HEADERS },
    )
  }

  return NextResponse.json(
    {
      client_id: clientId,
      client_name: clientName,
      redirect_uris: redirectUris,
      grant_types: ['authorization_code'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    },
    {
      status: 201,
      headers: {
        ...OAUTH_CORS_HEADERS,
        'Cache-Control': 'no-store',
      },
    },
  )
}
