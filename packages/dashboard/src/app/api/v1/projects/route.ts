import { NextRequest, NextResponse } from 'next/server'
import { authenticateApiKey } from '@/lib/api-auth'
import { assertFeatureAccess } from '@/lib/billing'
import { apiV1Error } from '@/lib/api-v1-response'
import { checkRateLimit } from '@/lib/rate-limit'
import { getProjectPublishableKey } from '@/lib/project-api-keys'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-API-Key, Authorization',
}

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: CORS_HEADERS })
}

function jsonError(message: string, status: number) {
  return apiV1Error(message, status, CORS_HEADERS)
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

export async function GET(request: NextRequest) {
  try {
    // Use API key auth only. Wildcard CORS routes have no cookie fallback.
    const apiAuth = await authenticateApiKey(request, 'project:read')
    if (!apiAuth) return jsonError('Invalid or missing API key', 401)
    const rate = await checkRateLimit(request, 'v1-projects-read', apiAuth.rateLimitPerMin, 1, apiAuth.project.id)
    if (!rate.allowed) return apiV1Error('Project request limit reached. Try again in a minute.', 429, { ...CORS_HEADERS, 'Retry-After': '60' })

    const feature = await assertFeatureAccess(apiAuth.project.owner_user_id, 'apiAccess')
    if (!feature.allowed) return jsonError(feature.message, 403)

    const p = apiAuth.project
    const sanitizedProject = {
      id: p.id,
      name: p.name,
      domain: p.domain,
      publishable_key: getProjectPublishableKey(p.id),
      api_key_last_four: p.api_key_last_four,
      created_at: p.created_at,
      updated_at: p.updated_at,
    }

    // API key only gives access to its own project
    return json({ data: [sanitizedProject] })
  } catch (err) {
    console.error('v1 projects GET error:', err)
    return jsonError('Internal server error', 500)
  }
}
