import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const auth = await authenticateApiKey(request, 'project:read')
    if (!auth) return jsonError('Invalid or missing API key', 401)
    if (auth.project.id !== id) return jsonError('Forbidden', 403)
    const rate = await checkRateLimit(request, 'v1-project-detail', auth.rateLimitPerMin, 1, auth.project.id)
    if (!rate.allowed) return apiV1Error('Project request limit reached. Try again in a minute.', 429, { ...CORS_HEADERS, 'Retry-After': '60' })

    const feature = await assertFeatureAccess(auth.project.owner_user_id, 'apiAccess')
    if (!feature.allowed) return jsonError(feature.message, 403)

    const admin = await createAdminSupabase()

    const [{ count: totalFeedback }, { count: newFeedback }, typeRes, statusRes] = await Promise.all([
      admin
        .from('feedback')
        .select('*', { count: 'exact', head: true })
        .eq('project_id', id)
        .eq('is_archived', false),
      admin
        .from('feedback')
        .select('*', { count: 'exact', head: true })
        .eq('project_id', id)
        .eq('is_archived', false)
        .eq('status', 'new'),
      Promise.resolve(admin.rpc('count_by_column', {
        table_name: 'feedback',
        column_name: 'type',
        filter_project_id: id,
      })).catch(() => ({ data: null })),
      Promise.resolve(admin.rpc('count_by_column', {
        table_name: 'feedback',
        column_name: 'status',
        filter_project_id: id,
      })).catch(() => ({ data: null })),
    ])

    const byType = (typeRes.data || []) as { type: string; count: number }[]
    const byStatus = (statusRes.data || []) as { status: string; count: number }[]
    const p = auth.project

    return json({
      project: {
        id: p.id,
        name: p.name,
        domain: p.domain,
        publishable_key: getProjectPublishableKey(p.id),
        api_key_last_four: p.api_key_last_four,
        created_at: p.created_at,
        updated_at: p.updated_at,
      },
      stats: {
        totalFeedback: totalFeedback ?? 0,
        newFeedback: newFeedback ?? 0,
        feedbackByType: byType,
        feedbackByStatus: byStatus,
      },
    })
  } catch (err) {
    console.error('v1 project detail error:', err)
    return jsonError('Internal server error', 500)
  }
}
