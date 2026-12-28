import { NextRequest, NextResponse } from 'next/server'
import { authenticateApiKey } from '@/lib/api-auth'
import { assertFeatureAccess } from '@/lib/billing'
import { apiV1Error } from '@/lib/api-v1-response'
import { buildAgentSetupPacket } from '@/lib/agent-setup'
import { getProjectPublishableKey } from '@/lib/project-api-keys'

import { checkRateLimit } from '@/lib/rate-limit'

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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const auth = await authenticateApiKey(request, 'setup:read')
    if (!auth) return jsonError('Invalid or missing API key', 401)
    if (auth.project.id !== id) return jsonError('Forbidden', 403)
    const rate = await checkRateLimit(request, 'v1-setup-packet', auth.rateLimitPerMin, 1, auth.project.id)
    if (!rate.allowed) return apiV1Error('Project request limit reached. Try again in a minute.', 429, { ...CORS_HEADERS, 'Retry-After': '60' })

    const feature = await assertFeatureAccess(auth.project.owner_user_id, 'apiAccess')
    if (!feature.allowed) return jsonError(feature.message, 403)

    return json(buildAgentSetupPacket(auth.project, getProjectPublishableKey(auth.project.id)))
  } catch (error) {
    console.error('v1 setup packet error:', error)
    return jsonError('Internal server error', 500)
  }
}
