import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { authenticateApiKey } from '@/lib/api-auth'
import { assertFeatureAccess } from '@/lib/billing'
import { checkRateLimit } from '@/lib/rate-limit'
import { readJsonBody } from '@/lib/api-request'
import { apiV1Error } from '@/lib/api-v1-response'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-API-Key, Authorization',
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    if (!UUID_RE.test(id)) return apiV1Error('Invalid feedback ID', 400, CORS_HEADERS)

    const auth = await authenticateApiKey(request, 'feedback:write')
    if (!auth) return apiV1Error('Invalid or missing API key', 401, CORS_HEADERS)
    const rate = await checkRateLimit(request, 'v1-feedback-notes', auth.rateLimitPerMin, 1, auth.project.id)
    if (!rate.allowed) return apiV1Error('Project request limit reached. Try again in a minute.', 429, { ...CORS_HEADERS, 'Retry-After': '60' })

    const feature = await assertFeatureAccess(auth.project.owner_user_id, 'apiAccess')
    if (!feature.allowed) return apiV1Error(feature.message, 403, CORS_HEADERS)

    if (auth.project.plan_frozen_at) {
      return apiV1Error('This project is frozen while your workspace exceeds the Free project limit.', 403, CORS_HEADERS)
    }

    const bodyResult = await readJsonBody<{ content?: string; is_public?: boolean }>(request, { headers: CORS_HEADERS })
    if (!bodyResult.ok) return bodyResult.response
    if (
      bodyResult.data.is_public === true &&
      !auth.scopes.includes('board:write') &&
      !auth.scopes.includes('project:write')
    ) {
      return apiV1Error('Missing board:write scope for public reply', 403, CORS_HEADERS)
    }
    const content = typeof bodyResult.data.content === 'string' ? bodyResult.data.content.trim().slice(0, 2000) : ''
    if (!content) return apiV1Error('content is required', 400, CORS_HEADERS)

    const admin = await createAdminSupabase()
    const { data: item } = await admin
      .from('feedback')
      .select('id')
      .eq('id', id)
      .eq('project_id', auth.project.id)
      .maybeSingle()

    if (!item) return apiV1Error('Feedback not found', 404, CORS_HEADERS)

    const { data: note, error } = await admin
      .from('feedback_notes')
      .insert({
        feedback_id: id,
        user_id: auth.project.owner_user_id,
        content,
        is_public: bodyResult.data.is_public === true,
      })
      .select('id, feedback_id, content, is_public, created_at')
      .single()

    if (error || !note) return apiV1Error('Failed to add note', 500, CORS_HEADERS)
    return NextResponse.json({ data: note }, { status: 201, headers: CORS_HEADERS })
  } catch (err) {
    console.error('v1 feedback notes POST error:', err)
    return apiV1Error('Internal server error', 500, CORS_HEADERS)
  }
}
