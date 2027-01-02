import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { authenticateApiKey } from '@/lib/api-auth'
import { assertFeatureAccess, getHistoryCutoff } from '@/lib/billing'
import type { FeedbackType, FeedbackStatus, FeedbackPriority } from '@/lib/types'
import { readJsonBody } from '@/lib/api-request'
import { apiV1Error } from '@/lib/api-v1-response'
import {
  decodeFeedbackCursor,
  feedbackCursorFilter,
  nextFeedbackCursor,
} from '@/lib/cursor-pagination'

import { checkRateLimit } from '@/lib/rate-limit'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-API-Key, Authorization',
}

function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`)
}

function parsePositiveInt(value: string | null, fallback: number): number {
  if (!value) return fallback
  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

const VALID_TYPES: FeedbackType[] = ['bug', 'idea', 'praise', 'question']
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
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const auth = await authenticateApiKey(request, 'feedback:read')
    if (!auth) return jsonError('Invalid or missing API key', 401)
    if (auth.project.id !== id) return jsonError('Forbidden', 403)
    const rate = await checkRateLimit(request, 'v1-project-feedback-read', auth.rateLimitPerMin, 1, auth.project.id)
    if (!rate.allowed) return apiV1Error('Project request limit reached. Try again in a minute.', 429, { ...CORS_HEADERS, 'Retry-After': '60' })

    const feature = await assertFeatureAccess(auth.project.owner_user_id, 'apiAccess')
    if (!feature.allowed) return jsonError(feature.message, 403)

    const { searchParams } = new URL(request.url)
    const legacyPageValue = searchParams.get('page')
    const page = parsePositiveInt(legacyPageValue, 1)
    const limit = Math.min(100, parsePositiveInt(searchParams.get('limit'), 20))
    const offset = (page - 1) * limit
    const cursorValue = searchParams.get('cursor')
    const cursor = decodeFeedbackCursor(cursorValue)
    if (cursorValue && !cursor) return jsonError('Invalid pagination cursor', 400)

    const status = searchParams.get('status') as FeedbackStatus | null
    const type = searchParams.get('type') as FeedbackType | null
    const agentName = searchParams.get('agent_name')
    const search = searchParams.get('search')?.slice(0, 200) ?? null
    const includeArchived = searchParams.get('include_archived') === 'true'

    const admin = await createAdminSupabase()
    const historyCutoff = getHistoryCutoff(feature.summary)
    let query = admin
      .from('feedback')
      .select(SAFE_V1_FEEDBACK_COLUMNS, { count: 'exact' })
      .eq('project_id', id)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })

    if (!includeArchived) query = query.eq('is_archived', false)
    if (status && VALID_STATUSES.includes(status)) query = query.eq('status', status)
    if (type && VALID_TYPES.includes(type)) query = query.eq('type', type)
    if (agentName) query = query.eq('agent_name', agentName)
    if (search) query = query.ilike('message', `%${escapeIlike(search)}%`)
    if (historyCutoff) query = query.gte('created_at', historyCutoff)
    if (cursor) query = query.or(feedbackCursorFilter(cursor))

    const result = cursor || !legacyPageValue
      ? await query.limit(limit + 1)
      : await query.range(offset, offset + limit - 1)
    const { data, count, error } = result

    if (error) return jsonError('Failed to fetch feedback', 500)

    const rows = data ?? []
    const hasMore = cursor || !legacyPageValue ? rows.length > limit : page * limit < (count ?? 0)
    const pageRows = rows.slice(0, limit)
    return json({
      data: pageRows,
      count: count ?? 0,
      page,
      totalPages: Math.ceil((count ?? 0) / limit),
      pageSize: limit,
      nextCursor: nextFeedbackCursor(pageRows, hasMore),
      hasMore,
      pagination: legacyPageValue ? 'offset-deprecated' : 'cursor',
    })
  } catch (err) {
    console.error('v1 project feedback GET error:', err)
    return jsonError('Internal server error', 500)
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const auth = await authenticateApiKey(request, 'feedback:write')
    if (!auth) return jsonError('Invalid or missing API key', 401)
    if (auth.project.id !== id) return jsonError('Forbidden', 403)
    const rate = await checkRateLimit(request, 'v1-project-feedback-write', auth.rateLimitPerMin, 1, auth.project.id)
    if (!rate.allowed) return apiV1Error('Project request limit reached. Try again in a minute.', 429, { ...CORS_HEADERS, 'Retry-After': '60' })

    const feature = await assertFeatureAccess(auth.project.owner_user_id, 'apiAccess')
    if (!feature.allowed) return jsonError(feature.message, 403)

    if (auth.project.plan_frozen_at) return jsonError('This project is frozen while your workspace exceeds the Free project limit.', 403)

    const { searchParams } = new URL(request.url)
    const feedbackId = searchParams.get('feedback_id')
    if (!feedbackId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(feedbackId)) {
      return jsonError('Valid feedback_id query param is required', 400)
    }

    const bodyResult = await readJsonBody<{
      status?: FeedbackStatus
      priority?: FeedbackPriority
      tags?: unknown[]
    }>(request, { headers: CORS_HEADERS })
    if (!bodyResult.ok) return bodyResult.response
    const body = bodyResult.data
    const updates: Record<string, unknown> = {}

    if (body.status) {
      if (!VALID_STATUSES.includes(body.status)) return jsonError('Invalid status', 400)
      updates.status = body.status
      updates.resolved_at = body.status === 'closed' ? new Date().toISOString() : null
    }
    if (body.priority) {
      if (!VALID_PRIORITIES.includes(body.priority)) return jsonError('Invalid priority', 400)
      updates.priority = body.priority
    }
    if (body.tags && Array.isArray(body.tags)) {
      updates.tags = Array.from(
        new Set(
          body.tags
            .map((t) => String(t).trim().toLowerCase().slice(0, 32))
            .filter((t) => /^[a-z0-9][a-z0-9-]{0,31}$/.test(t)),
        ),
      ).slice(0, 10)
    }

    if (Object.keys(updates).length === 0) return jsonError('No valid fields to update', 400)
    updates.updated_at = new Date().toISOString()

    const admin = await createAdminSupabase()
    const { data, error } = await admin
      .from('feedback')
      .update(updates)
      .eq('id', feedbackId)
      .eq('project_id', id)
      .select(SAFE_V1_FEEDBACK_COLUMNS)
      .single()

    if (error || !data) return jsonError('Feedback not found', 404)

    return json({ data })
  } catch (err) {
    console.error('v1 project feedback PATCH error:', err)
    return jsonError('Internal server error', 500)
  }
}
