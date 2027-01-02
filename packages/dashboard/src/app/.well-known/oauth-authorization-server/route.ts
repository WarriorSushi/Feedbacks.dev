import { NextResponse } from 'next/server'
import { publicEnv } from '@/lib/public-env'
import { OAUTH_CORS_HEADERS } from '@/lib/mcp-oauth'
import { PROJECT_API_SCOPES } from '@feedbacks/shared'

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: OAUTH_CORS_HEADERS })
}

export async function GET() {
  const appOrigin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
  return NextResponse.json(
    {
      issuer: appOrigin,
      authorization_endpoint: `${appOrigin}/mcp-oauth/authorize`,
      token_endpoint: `${appOrigin}/api/mcp/oauth/token`,
      registration_endpoint: `${appOrigin}/api/mcp/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: [...PROJECT_API_SCOPES],
    },
    {
      headers: {
        ...OAUTH_CORS_HEADERS,
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      },
    },
  )
}
