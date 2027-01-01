import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { authenticateApiKey } from '@/lib/api-auth'
import { assertFeatureAccess } from '@/lib/billing'
import { checkRateLimit } from '@/lib/rate-limit'
import { readJsonBody } from '@/lib/api-request'
import { apiV1Error } from '@/lib/api-v1-response'
import type { FeedbackPriority, FeedbackStatus } from '@/lib/types'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-API-Key, Authorization',
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const VALID_STATUSES: FeedbackStatus[] = ['new', 'reviewed', 'planned', 'in_progress', 'closed']
const VALID_PRIORITIES: FeedbackPriority[] = ['low', 'medium', 'high', 'critical']
const SAFE_V1_FEEDBACK_COLUMNS =
  'id, project_id, message, email, url, user_agent, type, rating, priority, status, tags, screenshot_url, attachments, metadata, is_archived, is_public, vote_count, agent_name, agent_session_id, structured_data, telemetry, customer_mrr_cents, customer_plan, customer_company, signal_id, resolved_at, read_at, created_at, updated_at'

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
    if (!UUID_RE.test(id)) return jsonError('Invalid feedback ID', 400)

    const auth = await authenticateApiKey(request, 'feedback:read')
    if (!auth) return jsonError('Invalid or missing API key', 401)
    const rate = await checkRateLimit(request, 'v1-feedback-item-read', auth.rateLimitPerMin, 1, auth.project.id)
    if (!rate.allowed) return apiV1Error('Project request limit reached. Try again in a minute.', 429, { ...CORS_HEADERS, 'Retry-After': '60' })

    const feature = await assertFeatureAccess(auth.project.owner_user_id, 'apiAccess')
    if (!feature.allowed) return jsonError(feature.message, 403)

    const admin = await createAdminSupabase()
    const [{ data: feedback }, { data: notes }] = await Promise.all([
      admin.from('feedback').select(SAFE_V1_FEEDBACK_COLUMNS).eq('id', id).eq('project_id', auth.project.id).maybeSingle(),
      admin
        .from('feedback_notes')
        .select('id, content, is_public, created_at')
        .eq('feedback_id', id)
        .order('created_at', { ascending: true }),
    ])

    if (!feedback) return jsonError('Feedback not found', 404)
    return json({ data: feedback, notes: notes || [] })
  } catch (err) {
    console.error('v1 feedback detail GET error:', err)
    return jsonError('Internal server error', 500)
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    if (!UUID_RE.test(id)) return jsonError('Invalid feedback ID', 400)

    const auth = await authenticateApiKey(request, 'feedback:write')
    if (!auth) return jsonError('Invalid or missing API key', 401)
    const rate = await checkRateLimit(request, 'v1-feedback-item-write', auth.rateLimitPerMin, 1, auth.project.id)
    if (!rate.allowed) return apiV1Error('Project request limit reached. Try again in a minute.', 429, { ...CORS_HEADERS, 'Retry-After': '60' })

    const feature = await assertFeatureAccess(auth.project.owner_user_id, 'apiAccess')
    if (!feature.allowed) return jsonError(feature.message, 403)

    const bodyResult = await readJsonBody<{
      status?: FeedbackStatus
      priority?: FeedbackPriority
      tags?: unknown[]
      is_archived?: boolean
      is_public?: boolean
      note?: string
      is_public_reply?: boolean
    }>(request)
    if (!bodyResult.ok) return bodyResult.response
    const body = bodyResult.data
    const now = new Date().toISOString()
    const updates: Record<string, unknown> = { updated_at: now }

    if (body.status !== undefined) {
      if (!VALID_STATUSES.includes(body.status)) return jsonError('Invalid status', 400)
      updates.status = body.status
      updates.resolved_at = body.status === 'closed' ? now : null
    }
    if (body.priority !== undefined) {
      if (!VALID_PRIORITIES.includes(body.priority)) return jsonError('Invalid priority', 400)
      updates.priority = body.priority
    }
    if (body.tags !== undefined) {
      if (!Array.isArray(body.tags)) return jsonError('tags must be an array', 400)
      const normalizedTags = Array.from(
        new Set(
          body.tags
            .map((t) => String(t).trim().toLowerCase())
            .filter((t) => /^[a-z0-9][a-z0-9-]{0,31}$/.test(t)),
        ),
      ).slice(0, 10)
      updates.tags = normalizedTags
    }
    if (body.is_archived !== undefined) {
      if (typeof body.is_archived !== 'boolean') return jsonError('is_archived must be a boolean', 400)
      updates.is_archived = body.is_archived
    }
    if (body.is_public !== undefined) {
      if (typeof body.is_public !== 'boolean') return jsonError('is_public must be a boolean', 400)
      if (!auth.scopes.includes('board:write')) return jsonError('Missing board:write scope', 403)
      updates.is_public = body.is_public
    }

    const noteText = typeof body.note === 'string' ? body.note.trim().slice(0, 2000) : ''
    if (noteText && body.is_public_reply === true && !auth.scopes.includes('board:write')) {
      return jsonError('Missing board:write scope for public reply', 403)
    }
    if (Object.keys(updates).length === 1 && !noteText) {
      return jsonError('No valid fields to update', 400)
    }

    const admin = await createAdminSupabase()
    const { data, error } = await admin
      .from('feedback')
      .update(updates)
      .eq('id', id)
      .eq('project_id', auth.project.id)
      .select(SAFE_V1_FEEDBACK_COLUMNS)
      .maybeSingle()

    if (error || !data) return jsonError('Feedback not found', 404)

    if (noteText) {
      await admin.from('feedback_notes').insert({
        feedback_id: id,
        user_id: auth.project.owner_user_id,
        content: noteText,
        is_public: body.is_public_reply === true,
      })
    }

    return json({ data })
  } catch (err) {
    console.error('v1 feedback detail PATCH error:', err)
    return jsonError('Internal server error', 500)
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    if (!UUID_RE.test(id)) return jsonError('Invalid feedback ID', 400)

    const auth = await authenticateApiKey(request, 'feedback:write')
    if (!auth) return jsonError('Invalid or missing API key', 401)
    const rate = await checkRateLimit(request, 'v1-feedback-item-delete', auth.rateLimitPerMin, 1, auth.project.id)
    if (!rate.allowed) return apiV1Error('Project request limit reached. Try again in a minute.', 429, { ...CORS_HEADERS, 'Retry-After': '60' })

    const feature = await assertFeatureAccess(auth.project.owner_user_id, 'apiAccess')
    if (!feature.allowed) return jsonError(feature.message, 403)

    const admin = await createAdminSupabase()
    const { data, error } = await admin
      .from('feedback')
      .update({ is_archived: true, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('project_id', auth.project.id)
      .select('id, is_archived, updated_at')
      .maybeSingle()

    if (error || !data) return jsonError('Feedback not found', 404)
    return json({ archived: true, data })
  } catch (err) {
    console.error('v1 feedback detail DELETE error:', err)
    return jsonError('Internal server error', 500)
  }
}
