import { after, NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { authenticateApiKey } from '@/lib/api-auth'
import { assertCanReceiveFeedback, assertFeatureAccess, getHistoryCutoff } from '@/lib/billing'
import { notifyProjectOwnerOfNewFeedback } from '@/lib/notifications'
import { checkRateLimit } from '@/lib/rate-limit'
import { enqueueWebhookJobs, processWebhookJobs } from '@/lib/webhook-delivery'
import { normalizeFeedbackMetadata } from '@/lib/feedback-submissions'
import type { FeedbackType, FeedbackPriority, FeedbackStatus, StructuredFeedbackData } from '@/lib/types'
import { readJsonBody } from '@/lib/api-request'
import { apiV1Error } from '@/lib/api-v1-response'
import { sanitizeCustomerIdentify, sanitizeTelemetryPayload } from '@/lib/signals-engine'
import {
  decodeFeedbackCursor,
  feedbackCursorFilter,
  nextFeedbackCursor,
} from '@/lib/cursor-pagination'
import { insertFeedbackWithAtomicQuota } from '@/lib/atomic-quota-writes'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-API-Key, Authorization, Idempotency-Key',
  'Access-Control-Expose-Headers': 'Idempotency-Replayed, Retry-After',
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
const VALID_PRIORITIES: FeedbackPriority[] = ['low', 'medium', 'high', 'critical']

type CreateFeedbackBody = {
  message?: string
  type?: string
  priority?: string
  email?: string
  url?: string
  rating?: number
  tags?: unknown[]
  agent_name?: string
  agent_session_id?: string
  user_agent?: string
  structured_data?: StructuredFeedbackData | null
  metadata?: unknown
  customer?: unknown
  telemetry?: unknown
  mobile?: unknown
  customFields?: unknown
}
const VALID_STATUSES: FeedbackStatus[] = ['new', 'reviewed', 'planned', 'in_progress', 'closed']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function json(data: unknown, status = 200, additionalHeaders: Record<string, string> = {}) {
  return NextResponse.json(data, { status, headers: { ...CORS_HEADERS, ...additionalHeaders } })
}

function jsonError(message: string, status: number) {
  return apiV1Error(message, status, CORS_HEADERS)
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => [key, canonicalize(item)]),
  )
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

export async function POST(request: NextRequest) {
  try {
    const { allowed } = await checkRateLimit(request, 'v1-feedback', 30, 1)
    if (!allowed) return apiV1Error('Too many requests. Try again in a minute.', 429, { ...CORS_HEADERS, 'Retry-After': '60' })

    const auth = await authenticateApiKey(request, 'feedback:write')
    if (!auth) return jsonError('Invalid or missing API key', 401)
    const scopedRate = await checkRateLimit(request, 'v1-feedback-project', auth.rateLimitPerMin, 1, auth.project.id)
    if (!scopedRate.allowed) return apiV1Error('Project request limit reached. Try again in a minute.', 429, { ...CORS_HEADERS, 'Retry-After': '60' })

    const bodyResult = await readJsonBody<CreateFeedbackBody>(request)
    if (!bodyResult.ok) return bodyResult.response
    const body = bodyResult.data
    const { project } = auth
    const feature = await assertFeatureAccess(project.owner_user_id, 'apiAccess')
    if (!feature.allowed) return jsonError(feature.message, 403)

    const entitlement = await assertCanReceiveFeedback(project.owner_user_id)
    if (!entitlement.allowed) {
      return jsonError(entitlement.message, 403)
    }

    // Validate message
    const message = body.message?.trim()
    if (!message || message.length < 2) return jsonError('Message must be at least 2 characters', 400)
    if (message.length > 5000) return jsonError('Message must be 5000 characters or less', 400)

    // Validate optional fields
    const type = body.type?.trim() as FeedbackType | undefined || null
    if (type && !VALID_TYPES.includes(type)) return jsonError('Invalid feedback type', 400)

    const priority = body.priority?.trim() as FeedbackPriority | undefined || null
    if (priority && !VALID_PRIORITIES.includes(priority)) return jsonError('Invalid priority', 400)

    const email = body.email?.trim() || null
    if (email && !EMAIL_RE.test(email)) return jsonError('Invalid email format', 400)

    const url = body.url?.trim() || null
    if (url) {
      try {
        const parsed = new URL(url)
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          return jsonError('URL must use http or https protocol', 400)
        }
      } catch {
        return jsonError('Invalid URL', 400)
      }
    }

    const rating = body.rating ?? null
    if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
      return jsonError('Rating must be an integer from 1 to 5', 400)
    }

    const tags: string[] = Array.isArray(body.tags)
      ? Array.from(
        new Set<string>(
          body.tags
            .map((tag: unknown) => String(tag).trim().slice(0, 32))
            .filter((tag: string) => tag.length > 0),
        ),
      ).slice(0, 10)
      : []
    const agentName = body.agent_name?.trim() || null
    const agentSessionId = body.agent_session_id?.trim() || null
    const userAgent = body.user_agent || request.headers.get('user-agent') || ''

    // Validate structured_data size (max 10KB)
    const structuredData: StructuredFeedbackData | null = body.structured_data ?? null
    if (structuredData && JSON.stringify(structuredData).length > 10_240) {
      return jsonError('structured_data too large (max 10KB)', 400)
    }

    // Validate metadata size (max 4KB)
    const metadata = normalizeFeedbackMetadata(body.metadata)
    if (metadata && JSON.stringify(metadata).length > 4_096) {
      return jsonError('metadata too large (max 4KB)', 400)
    }

    const customer = sanitizeCustomerIdentify(body.customer)
    const telemetry = sanitizeTelemetryPayload(body.telemetry)
    const customFields: Record<string, string | boolean> | null = (() => {
      if (!body.customFields || typeof body.customFields !== 'object' || Array.isArray(body.customFields)) return null
      const out: Record<string, string | boolean> = {}
      let count = 0
      for (const [k, v] of Object.entries(body.customFields as Record<string, unknown>)) {
        if (count >= 5) break
        const key = k.replace(/[^a-z0-9_-]/gi, '').slice(0, 32)
        if (!key) continue
        if (typeof v === 'boolean') { out[key] = v; count += 1 }
        else if (typeof v === 'string' && v.trim()) { out[key] = v.trim().slice(0, 200); count += 1 }
      }
      return count > 0 ? out : null
    })()
    const mobileContext: Record<string, string> | null = (() => {
      if (!body.mobile || typeof body.mobile !== 'object' || Array.isArray(body.mobile)) return null
      const m = body.mobile as Record<string, unknown>
      const out: Record<string, string> = {}
      const platform = typeof m.platform === 'string' ? m.platform.trim().toLowerCase() : ''
      if (platform === 'ios' || platform === 'android') out.platform = platform
      for (const field of ['device', 'os_version', 'app_version', 'build_number', 'locale', 'screen'] as const) {
        const val = typeof m[field] === 'string' ? m[field].trim().slice(0, 80) : ''
        if (val) out[field] = val
      }
      return Object.keys(out).length > 0 ? out : null
    })()

    const admin = await createAdminSupabase()
    const idempotencyKey = request.headers.get('idempotency-key')?.trim() || null
    let idempotencyKeyHash: string | null = null
    const requestHash = await sha256(JSON.stringify(canonicalize(body)))
    if (idempotencyKey) {
      if (!/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)) {
        return jsonError('Idempotency-Key must be 8–128 URL-safe characters', 400)
      }
      idempotencyKeyHash = await sha256(idempotencyKey)
      const nowIso = new Date().toISOString()
      const staleLockIso = new Date(Date.now() - 2 * 60 * 1000).toISOString()
      await Promise.all([
        admin
          .from('api_idempotency_keys')
          .delete()
          .eq('project_id', project.id)
          .eq('route', 'POST /api/v1/feedback')
          .lt('expires_at', nowIso),
        admin
          .from('api_idempotency_keys')
          .delete()
          .eq('project_id', project.id)
          .eq('route', 'POST /api/v1/feedback')
          .eq('status', 'processing')
          .lt('created_at', staleLockIso),
      ])
      const { error: claimError } = await admin.from('api_idempotency_keys').insert({
        project_id: project.id,
        route: 'POST /api/v1/feedback',
        key_hash: idempotencyKeyHash,
        request_hash: requestHash,
        status: 'processing',
      })
      if (claimError) {
        if (claimError.code !== '23505') {
          return jsonError('The idempotent request could not be reserved. Try again.', 503)
        }
        const { data: existing } = await admin
          .from('api_idempotency_keys')
          .select('request_hash,status,response_status,response_body')
          .eq('project_id', project.id)
          .eq('route', 'POST /api/v1/feedback')
          .eq('key_hash', idempotencyKeyHash)
          .maybeSingle()
        if (!existing) return jsonError('The prior request state could not be loaded. Try again.', 503)
        if (existing.request_hash !== requestHash) {
          return jsonError('This Idempotency-Key was already used with a different request body', 409)
        }
        if (existing.status === 'completed' && existing.response_status && existing.response_body) {
          return json(existing.response_body, existing.response_status, { 'Idempotency-Replayed': 'true' })
        }
        return apiV1Error(
          'A request with this Idempotency-Key is still processing',
          409,
          { ...CORS_HEADERS, 'Retry-After': '2' },
        )
      }
    }
    const feedbackId = crypto.randomUUID()
    const now = new Date().toISOString()

    const effectiveEmail = email || customer?.email || null

    const feedbackRow = {
      id: feedbackId,
      project_id: project.id,
      message,
      email: effectiveEmail,
      url,
      user_agent: userAgent,
      type,
      rating,
      priority,
      status: 'new' as const,
      tags,
      vote_count: 0,
      screenshot_url: null,
      attachments: null,
      metadata: {
        ...metadata,
        source: 'api',
        ...(telemetry ? { telemetry } : {}),
        ...(customFields ? { custom_fields: customFields } : {}),
        ...(mobileContext ? { channel: 'mobile', mobile: mobileContext } : {}),
        ...(customer
          ? {
              customer_plan: customer.plan,
              customer_company: customer.company,
              customer_mrr_usd: Math.round(customer.mrrCents / 100),
            }
          : {}),
      },
      is_public: false,
      is_archived: false,
      read_at: null,
      agent_name: agentName,
      agent_session_id: agentSessionId,
      structured_data: structuredData,
      created_at: now,
      updated_at: now,
    }

    let write
    try {
      write = await insertFeedbackWithAtomicQuota({
        admin,
        feedback: feedbackRow,
        bypassQuota: false,
      })
    } catch (insertErr) {
      console.error('Feedback insert error:', insertErr)
      if (idempotencyKeyHash) {
        await admin
          .from('api_idempotency_keys')
          .delete()
          .eq('project_id', project.id)
          .eq('route', 'POST /api/v1/feedback')
          .eq('key_hash', idempotencyKeyHash)
      }
      return jsonError('Failed to save feedback', 500)
    }
    if (write.status !== 'created') {
      if (idempotencyKeyHash) {
        await admin
          .from('api_idempotency_keys')
          .delete()
          .eq('project_id', project.id)
          .eq('route', 'POST /api/v1/feedback')
          .eq('key_hash', idempotencyKeyHash)
      }
      if (write.status === 'quota_reached') {
        return jsonError('This project has reached its monthly feedback limit. Upgrade to Pro to continue collecting feedback.', 403)
      }
      if (write.status === 'project_frozen') {
        return jsonError('This project is frozen because the workspace is over its current plan limit.', 403)
      }
      if (write.status === 'project_not_found') return jsonError('Invalid or missing API key', 401)
      return jsonError('Failed to save feedback', 500)
    }

    // Best-effort persist additive migration 067 telemetry & customer MRR fields
    if (telemetry || customer) {
      let endUserId: string | null = null
      if (customer && (customer.externalId || customer.email)) {
        try {
          let existingEndUser: { id: string } | null = null
          if (customer.externalId) {
            const { data } = await admin
              .from('end_users')
              .select('id')
              .eq('project_id', project.id)
              .eq('external_id', customer.externalId)
              .maybeSingle()
            existingEndUser = data
          }
          if (!existingEndUser && customer.email) {
            const { data } = await admin
              .from('end_users')
              .select('id')
              .eq('project_id', project.id)
              .eq('email', customer.email)
              .maybeSingle()
            existingEndUser = data
          }
          if (existingEndUser?.id) {
            endUserId = existingEndUser.id
            const rawCustomerObj =
              body.customer && typeof body.customer === 'object' && !Array.isArray(body.customer)
                ? (body.customer as Record<string, unknown>)
                : null
            const mrrExplicitlyProvided = Boolean(
              rawCustomerObj && (typeof rawCustomerObj.mrr === 'number' || typeof rawCustomerObj.mrr === 'string'),
            )
            await admin
              .from('end_users')
              .update({
                ...(customer.externalId ? { external_id: customer.externalId } : {}),
                email: customer.email || undefined,
                name: customer.name || undefined,
                company: customer.company || undefined,
                plan: customer.plan || undefined,
                ...(mrrExplicitlyProvided ? { mrr_cents: customer.mrrCents } : {}),
                last_seen_at: now,
              })
              .eq('id', existingEndUser.id)
          } else {
            const { data: insertedEndUser } = await admin
              .from('end_users')
              .insert({
                project_id: project.id,
                external_id: customer.externalId,
                email: customer.email,
                name: customer.name,
                company: customer.company,
                plan: customer.plan,
                mrr_cents: customer.mrrCents,
                traits: customer.traits,
                first_seen_at: now,
                last_seen_at: now,
              })
              .select('id')
              .maybeSingle()
            endUserId = insertedEndUser?.id || null
          }
        } catch {
          // Non-fatal
        }
      }

      try {
        await admin
          .from('feedback')
          .update({
            ...(telemetry ? { telemetry } : {}),
            ...(customer
              ? {
                  ...(endUserId ? { end_user_id: endUserId } : {}),
                  customer_mrr_cents: customer.mrrCents,
                  customer_plan: customer.plan,
                  customer_company: customer.company,
                }
              : {}),
          })
          .eq('id', feedbackId)
      } catch {
        // Non-fatal before migration 067
      }
    }

    // Queue and deliver webhooks inside after() so Vercel serverless completes them reliably.
    if (project.webhooks) {
      after(async () => {
        try {
          const jobIds = await enqueueWebhookJobs(
            project.webhooks!,
            feedbackRow,
            { id: project.id, name: project.name },
            'feedback.new',
            entitlement.summary.entitlements.webhookEndpointLimit,
          )
          if (jobIds.length > 0) {
            await processWebhookJobs({ jobIds, limit: jobIds.length })
          }
        } catch {
          // Delivery failures are logged in webhook_deliveries
        }
      })
    }

    after(() => notifyProjectOwnerOfNewFeedback(
      { id: project.id, name: project.name, owner_user_id: project.owner_user_id },
      {
        message: feedbackRow.message,
        type: feedbackRow.type,
        email: feedbackRow.email,
        url: feedbackRow.url,
        rating: feedbackRow.rating,
        created_at: feedbackRow.created_at,
      },
    ))

    const responseBody = { success: true, id: feedbackId }
    if (idempotencyKeyHash) {
      await admin
        .from('api_idempotency_keys')
        .update({ status: 'completed', response_status: 201, response_body: responseBody })
        .eq('project_id', project.id)
        .eq('route', 'POST /api/v1/feedback')
        .eq('key_hash', idempotencyKeyHash)
    }
    return json(responseBody, 201, { 'Idempotency-Replayed': 'false' })
  } catch (err) {
    console.error('v1 feedback POST error:', err)
    return jsonError('Internal server error', 500)
  }
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateApiKey(request, 'feedback:read')
    if (!auth) return jsonError('Invalid or missing API key', 401)
    const scopedRate = await checkRateLimit(request, 'v1-feedback-read', auth.rateLimitPerMin, 1, auth.project.id)
    if (!scopedRate.allowed) return apiV1Error('Project request limit reached. Try again in a minute.', 429, { ...CORS_HEADERS, 'Retry-After': '60' })

    const { project } = auth
    const feature = await assertFeatureAccess(project.owner_user_id, 'apiAccess')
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
      .select(
        'id, project_id, message, email, url, user_agent, type, rating, priority, status, tags, screenshot_url, attachments, metadata, is_archived, is_public, vote_count, agent_name, agent_session_id, structured_data, telemetry, customer_mrr_cents, customer_plan, customer_company, signal_id, resolved_at, read_at, created_at, updated_at',
        { count: 'exact' },
      )
      .eq('project_id', project.id)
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

    if (error) {
      console.error('v1 feedback GET error:', error)
      return jsonError('Failed to fetch feedback', 500)
    }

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
    console.error('v1 feedback GET error:', err)
    return jsonError('Internal server error', 500)
  }
}
