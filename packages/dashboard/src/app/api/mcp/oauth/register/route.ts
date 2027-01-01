import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { readJsonBody } from '@/lib/api-request'
import { generateOAuthClientId, isAllowedOAuthRedirectUri } from '@/lib/mcp-oauth'

export async function POST(request: NextRequest) {
  const bodyResult = await readJsonBody<{
    client_name?: string
    redirect_uris?: string[]
  }>(request, { maxBytes: 8_192 })
  if (!bodyResult.ok) return bodyResult.response

  const rawUris = Array.isArray(bodyResult.data.redirect_uris) ? bodyResult.data.redirect_uris : []
  const redirectUris = rawUris
    .filter((u): u is string => typeof u === 'string')
    .map((u) => u.trim())
    .filter(isAllowedOAuthRedirectUri)
    .slice(0, 10)

  if (redirectUris.length === 0) {
    return NextResponse.json(
      { error: 'invalid_redirect_uri', error_description: 'At least one valid HTTPS, localhost, or IDE redirect URI is required.' },
      { status: 400 },
    )
  }

  const clientId = generateOAuthClientId()
  const clientName = (bodyResult.data.client_name || 'MCP Coding Agent').trim().slice(0, 80)

  const admin = await createAdminSupabase()
  await admin.from('mcp_oauth_clients').insert({
    client_id: clientId,
    client_name: clientName,
    redirect_uris: redirectUris,
  })

  return NextResponse.json(
    {
      client_id: clientId,
      client_name: clientName,
      redirect_uris: redirectUris,
      grant_types: ['authorization_code'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    },
    { status: 201 },
  )
}
