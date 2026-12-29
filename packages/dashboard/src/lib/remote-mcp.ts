import { createHash } from 'node:crypto'
import { after } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import type { AuthenticatedApiKeyContext } from '@/lib/api-auth'
import {
  buildAgentFixPacket,
  clusterFeedbackDeterministic,
  computeImpactScore,
  computeTextSimilarity,
  extractKeywords,
  formatMrr,
  sanitizeCustomerIdentify,
} from '@/lib/signals-engine'
import { closeFeedbackLoop } from '@/lib/closed-loop'
import { getProjectPublishableKey } from '@/lib/project-api-keys'
import {
  FORM_TEMPLATES,
  WIDGET_BUTTON_STYLES,
  WIDGET_HEADER_ART_OPTIONS,
  WIDGET_STYLE_PRESETS,
  generateInstallSnippets,
  getFormTemplate,
  mergeOwnerEditableWidgetConfig,
  sanitizeProductUpdateCta,
  type SavedWidgetConfig,
  type WidgetCustomField,
} from '@feedbacks/shared'
import type { Feedback, FeedbackPriority, FeedbackSignal, FeedbackStatus, FeedbackType } from '@/lib/types'
import { publicEnv } from '@/lib/public-env'
import { assertCanReceiveFeedback, getUserEntitlementsOnly } from '@/lib/billing'
import { insertFeedbackWithAtomicQuota } from '@/lib/atomic-quota-writes'
import { notifyProjectOwnerOfNewFeedback } from '@/lib/notifications'
import { enqueueWebhookJobs, processWebhookJobs } from '@/lib/webhook-delivery'
import { toSafeWebhookConfig, getClosedLoopSecretStatuses } from '@/lib/integration-secrets'
import { normalizeWebhookConfig } from '@/lib/webhook-config'
import { decodeFeedbackCursor, feedbackCursorFilter, nextFeedbackCursor } from '@/lib/cursor-pagination'
import {
  MCP_PROMPTS,
  MCP_PROTOCOL_VERSION,
  MCP_RESOURCES,
  MCP_SERVER_INFO,
  MCP_TOOLS,
  SUPPORTED_MCP_PROTOCOL_VERSIONS,
  getAuthorizedPrompts,
  getAuthorizedResources,
  getAuthorizedTools,
  getMcpPromptContent,
  hasAnyScope,
  type McpToolDefinition,
} from './remote-mcp-spec'

export {
  MCP_PROMPTS,
  MCP_PROTOCOL_VERSION,
  MCP_RESOURCES,
  MCP_SERVER_INFO,
  MCP_TOOLS,
  SUPPORTED_MCP_PROTOCOL_VERSIONS,
  getAuthorizedPrompts,
  getAuthorizedResources,
  getAuthorizedTools,
  getMcpPromptContent,
  hasAnyScope,
  type McpToolDefinition,
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
const VALID_FEEDBACK_STATUSES: readonly FeedbackStatus[] = ['new', 'reviewed', 'planned', 'in_progress', 'closed']
const VALID_FEEDBACK_TYPES: readonly FeedbackType[] = ['bug', 'idea', 'praise', 'question']
const VALID_PRIORITIES: readonly FeedbackPriority[] = ['low', 'medium', 'high', 'critical']
const VALID_SIGNAL_STATUSES = ['open', 'planned', 'in_progress', 'shipped', 'closed'] as const
const VALID_RELEASE_STATUSES = ['draft', 'published', 'archived'] as const

function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`)
}

function assertUuid(value: string, fieldName: string): string {
  const trimmed = value.trim()
  if (!UUID_RE.test(trimmed)) {
    throw new Error(`${fieldName} must be a valid UUID`)
  }
  return trimmed
}

function sanitizeHttpUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim().slice(0, 500)
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    return parsed.toString()
  } catch {
    return null
  }
}

function scheduleBackground(task: () => Promise<unknown>) {
  try {
    after(async () => {
      try {
        await task()
      } catch {
        // Non-blocking background job
      }
    })
  } catch {
    // Outside a Next.js request context (e.g. unit tests)
    void task().catch(() => undefined)
  }
}

function buildSanitizedReleaseCtas(ctaLabel: unknown, ctaUrl: unknown): Array<{ label: string; url: string }> {
  const label = typeof ctaLabel === 'string' ? ctaLabel.trim().slice(0, 40) : ''
  const rawUrl = typeof ctaUrl === 'string' ? ctaUrl.trim() : ''
  if (!label || !rawUrl) return []
  const safeUrl = sanitizeProductUpdateCta(rawUrl)
  if (!safeUrl) {
    throw new Error('cta_url must be a valid https:// URL')
  }
  return [{ label, url: safeUrl }]
}

function sanitizeReleaseHighlights(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, 160))
    .filter(Boolean)
    .slice(0, 5)
}

async function logMcpToolCall(
  ctx: AuthenticatedApiKeyContext,
  toolName: string,
  status: 'ok' | 'error' | 'denied',
  durationMs: number,
  summary?: string,
) {
  try {
    const admin = await createAdminSupabase()
    await admin.from('mcp_tool_logs').insert({
      project_id: ctx.project.id,
      api_key_id: ctx.apiKeyId,
      key_name: ctx.keyName,
      tool_name: toolName,
      status,
      duration_ms: Math.max(0, Math.round(durationMs)),
      summary: summary ? summary.slice(0, 240) : null,
    })
  } catch {
    // Non-blocking audit log (handles pre-migration gracefully)
  }
}

async function fetchProjectFeedback(projectId: string, limit = 150): Promise<Feedback[]> {
  const admin = await createAdminSupabase()
  const { data } = await admin
    .from('feedback')
    .select('*')
    .eq('project_id', projectId)
    .eq('is_archived', false)
    .order('created_at', { ascending: false })
    .limit(limit)

  return (data || []) as Feedback[]
}

export async function executeMcpTool(
  ctx: AuthenticatedApiKeyContext,
  toolName: string,
  rawArgs: Record<string, unknown> = {},
): Promise<{ content: Array<{ type: 'text'; text: string }>; isError?: boolean }> {
  const startedAt = Date.now()
  const tool = MCP_TOOLS.find((t) => t.name === toolName)
  if (!tool) {
    await logMcpToolCall(ctx, toolName, 'error', Date.now() - startedAt, 'Unknown tool')
    return {
      isError: true,
      content: [{ type: 'text', text: JSON.stringify({ error: `Unknown MCP tool: ${toolName}` }) }],
    }
  }

  if (!hasAnyScope(ctx.scopes, tool.requiredScopes)) {
    await logMcpToolCall(ctx, toolName, 'denied', Date.now() - startedAt, `Missing scope (${tool.requiredScopes.join(' or ')})`)
    return {
      isError: true,
      content: [{
        type: 'text',
        text: JSON.stringify({
          error: `API key "${ctx.keyName}" lacks required scope. Needs one of: ${tool.requiredScopes.join(', ')}`,
        }),
      }],
    }
  }

  try {
    const admin = await createAdminSupabase()
    const projectId = ctx.project.id
    let result: unknown

    switch (toolName) {
      case 'get_project_overview': {
        const [
          items,
          { count: exactTotal },
          { count: exactOpen },
          { count: exactUnread },
          { data: recentReleases },
        ] = await Promise.all([
          fetchProjectFeedback(projectId, 200),
          admin.from('feedback').select('*', { count: 'exact', head: true }).eq('project_id', projectId).eq('is_archived', false),
          admin.from('feedback').select('*', { count: 'exact', head: true }).eq('project_id', projectId).eq('is_archived', false).neq('status', 'closed'),
          admin.from('feedback').select('*', { count: 'exact', head: true }).eq('project_id', projectId).eq('is_archived', false).is('read_at', null),
          admin
            .from('product_updates')
            .select('id, title, summary, published_at')
            .eq('project_id', projectId)
            .eq('status', 'published')
            .eq('is_enabled', true)
            .order('published_at', { ascending: false })
            .limit(5),
        ])

        const clusters = clusterFeedbackDeterministic(items).slice(0, 5)
        const totalMrrCents = items.reduce((s, f) => s + (f.customer_mrr_cents || 0), 0)
        const ratings = items.map((f) => f.rating).filter((r): r is number => typeof r === 'number')
        const avgRating = ratings.length > 0
          ? Number((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(2))
          : null

        result = {
          project: {
            id: ctx.project.id,
            name: ctx.project.name,
            domain: ctx.project.domain,
            publishable_key: getProjectPublishableKey(ctx.project.id),
          },
          summary: {
            total_open_feedback: exactOpen ?? items.filter((f) => f.status !== 'closed').length,
            total_feedback: exactTotal ?? items.length,
            unread_count: exactUnread ?? items.filter((f) => !f.read_at).length,
            avg_rating: avgRating,
            total_mrr_represented: formatMrr(totalMrrCents),
          },
          top_signals: clusters.map((c) => ({
            title: c.title,
            category: c.category,
            priority: c.priority,
            reports: c.feedbackCount,
            votes: c.voteCount,
            mrr: formatMrr(c.totalMrrCents),
            impact_score: c.impactScore,
          })),
          recent_releases: recentReleases || [],
        }
        break
      }

      case 'get_project_config': {
        const [{ data: board }, { data: updateSettings }, closedLoopStatus] = await Promise.all([
          admin
            .from('public_board_settings')
            .select('slug, title, enabled, visibility, allow_submissions')
            .eq('project_id', projectId)
            .maybeSingle(),
          admin
            .from('product_update_settings')
            .select('enabled, presentation_mode, position, launcher_label')
            .eq('project_id', projectId)
            .maybeSingle(),
          getClosedLoopSecretStatuses(admin, projectId).catch(() => ({
            github: { configured: false, lastFour: null },
            linear: { configured: false, lastFour: null },
          })),
        ])

        const safeWebhooks = toSafeWebhookConfig(normalizeWebhookConfig(ctx.project.webhooks))
        result = {
          project: {
            id: ctx.project.id,
            name: ctx.project.name,
            domain: ctx.project.domain,
            publishable_key: getProjectPublishableKey(ctx.project.id),
          },
          widget_config: ctx.project.settings?.widget_config || {},
          origin_restriction: ctx.project.settings?.widget_origin_restriction || { enabled: false, origins: [] },
          public_board: board
            ? {
                ...board,
                url: board.slug ? `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/p/${board.slug}` : null,
              }
            : { enabled: false },
          release_notes_settings: updateSettings || { enabled: false },
          webhooks: safeWebhooks,
          closed_loop_webhooks: closedLoopStatus,
        }
        break
      }

      case 'check_known_issues': {
        const query = String(rawArgs.query || '').trim()
        const limit = Math.max(1, Math.min(20, Number(rawArgs.limit) || 5))
        if (!query) throw new Error('query is required')

        const canReadPrivate = ctx.scopes.includes('feedback:read') || ctx.scopes.includes('signals:read')
        if (!canReadPrivate) {
          const { data: board } = await admin
            .from('public_board_settings')
            .select('enabled, visibility')
            .eq('project_id', projectId)
            .maybeSingle()
          if (!board?.enabled || board.visibility === 'private') {
            result = {
              query,
              known_issue_found: false,
              matches: [],
              chatbot_guidance: 'Public board is not enabled for board:read-only access.',
            }
            break
          }
        }

        const allItems = await fetchProjectFeedback(projectId, 250)
        const items = canReadPrivate ? allItems : allItems.filter((item) => item.is_public)
        const scored = items
          .map((item) => ({
            item,
            score: computeTextSimilarity(query, `${item.message} ${(item.tags || []).join(' ')}`),
          }))
          .filter((entry) => entry.score >= 0.12)
          .sort((a, b) => b.score - a.score || (b.item.vote_count || 0) - (a.item.vote_count || 0))
          .slice(0, limit)

        const matchedIds = scored.map((s) => s.item.id)
        const { data: notes } = matchedIds.length > 0
          ? await admin
              .from('feedback_notes')
              .select('feedback_id, content, created_at')
              .in('feedback_id', matchedIds)
              .eq('is_public', true)
              .order('created_at', { ascending: false })
          : { data: [] }

        const notesByFeedback = new Map<string, string[]>()
        for (const n of (notes || []) as Array<{ feedback_id: string; content: string }>) {
          const list = notesByFeedback.get(n.feedback_id) || []
          list.push(n.content)
          notesByFeedback.set(n.feedback_id, list)
        }

        result = {
          query,
          known_issue_found: scored.length > 0,
          matches: scored.map(({ item, score }) => ({
            id: item.id,
            similarity: score,
            message: item.message,
            type: item.type,
            status: item.status,
            priority: item.priority,
            votes: item.vote_count || 0,
            is_public: item.is_public,
            official_replies: notesByFeedback.get(item.id) || [],
            created_at: item.created_at,
          })),
          chatbot_guidance: scored.length > 0
            ? 'Matching tracked issue(s) found. Share the current status/official reply with the user, or call submit_or_upvote_feedback to attach this user to the existing request.'
            : 'No matching tracked issue found. Call submit_or_upvote_feedback to log this as a new item.',
        }
        break
      }

      case 'submit_or_upvote_feedback': {
        const message = String(rawArgs.message || '').trim()
        if (message.length < 2) throw new Error('message must be at least 2 characters')

        const rawType = rawArgs.type !== undefined ? String(rawArgs.type) : 'idea'
        if (!VALID_FEEDBACK_TYPES.includes(rawType as FeedbackType)) {
          throw new Error(`Invalid type "${rawType}". Expected one of: ${VALID_FEEDBACK_TYPES.join(', ')}`)
        }
        const type = rawType as FeedbackType

        let priority: FeedbackPriority | null = null
        if (rawArgs.priority !== undefined) {
          const rawPriority = String(rawArgs.priority)
          if (!VALID_PRIORITIES.includes(rawPriority as FeedbackPriority)) {
            throw new Error(`Invalid priority "${rawPriority}". Expected one of: ${VALID_PRIORITIES.join(', ')}`)
          }
          priority = rawPriority as FeedbackPriority
        }

        let rating: number | null = null
        if (rawArgs.rating !== undefined && rawArgs.rating !== null) {
          const parsedRating = Number(rawArgs.rating)
          if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
            throw new Error('rating must be an integer between 1 and 5')
          }
          rating = parsedRating
        }

        const customer = sanitizeCustomerIdentify(rawArgs.customer)
        const rawEmail = customer?.email || (typeof rawArgs.email === 'string' ? rawArgs.email.trim().toLowerCase() || null : null)
        if (rawEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
          throw new Error('Invalid email format')
        }
        const email = rawEmail
        const upvoteIfDuplicate = rawArgs.upvote_if_duplicate !== false

        if (upvoteIfDuplicate) {
          const existing = await fetchProjectFeedback(projectId, 200)
          const best = existing
            .filter((item) => item.status !== 'closed')
            .map((item) => ({ item, score: computeTextSimilarity(message, item.message) }))
            .sort((a, b) => b.score - a.score)[0]

          if (best && best.score >= 0.48) {
            const voterSeed = `${projectId}:${ctx.apiKeyId || 'playground'}:${email || customer?.externalId || message.slice(0, 64)}`
            const voterHash = createHash('sha256').update(voterSeed).digest('hex').slice(0, 32)
            const voterIdentifier = `mcp:${voterHash}`

            const { error: voteErr } = await admin.from('votes').insert({
              feedback_id: best.item.id,
              voter_identifier: voterIdentifier,
              vote_type: 'up',
            })
            if (voteErr && voteErr.code !== '23505') {
              throw new Error('Failed to record duplicate upvote')
            }

            const nextMrr = (best.item.customer_mrr_cents || 0) + (customer?.mrrCents || 0)
            if (nextMrr > (best.item.customer_mrr_cents || 0)) {
              await admin
                .from('feedback')
                .update({
                  customer_mrr_cents: nextMrr,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', best.item.id)
            }

            const { data: refreshed } = await admin
              .from('feedback')
              .select('vote_count')
              .eq('id', best.item.id)
              .maybeSingle()

            result = {
              action: 'upvoted_existing',
              duplicate_vote: voteErr?.code === '23505',
              duplicate_similarity: best.score,
              feedback_id: best.item.id,
              existing_message: best.item.message,
              status: best.item.status,
              vote_count: refreshed?.vote_count ?? (best.item.vote_count || 0) + (voteErr ? 0 : 1),
              mrr_attached: formatMrr(customer?.mrrCents || 0),
            }
            break
          }
        }

        const entitlement = await assertCanReceiveFeedback(ctx.project.owner_user_id)
        if (!entitlement.allowed) throw new Error(entitlement.message)

        const tags = Array.isArray(rawArgs.tags)
          ? Array.from(new Set(rawArgs.tags.map((t) => String(t).trim()).filter(Boolean))).slice(0, 10)
          : []

        const now = new Date().toISOString()
        const newFeedbackId = crypto.randomUUID()
        const feedbackRow = {
          id: newFeedbackId,
          project_id: projectId,
          message: message.slice(0, 5000),
          email,
          url: sanitizeHttpUrl(rawArgs.url),
          user_agent: `feedbacks-remote-mcp/${MCP_SERVER_INFO.version}`,
          type,
          rating,
          priority: priority || 'low',
          status: 'new' as const,
          tags,
          vote_count: 0,
          screenshot_url: null,
          attachments: null,
          metadata: {
            source: 'remote_mcp',
            mcp_key_name: ctx.keyName,
            ...(customer
              ? {
                  customer_plan: customer.plan,
                  customer_company: customer.company,
                  customer_mrr_usd: Math.round(customer.mrrCents / 100),
                }
              : {}),
          },
          agent_name: typeof rawArgs.agent_name === 'string' ? rawArgs.agent_name.trim().slice(0, 80) : ctx.keyName,
          is_public: false,
          is_archived: false,
          read_at: null,
          created_at: now,
          updated_at: now,
        }

        const insertResult = await insertFeedbackWithAtomicQuota({
          admin,
          bypassQuota: false,
          recordFirstFeedback: true,
          feedback: feedbackRow,
        })

        if (insertResult.status !== 'created' && insertResult.status !== 'replayed') {
          throw new Error(
            insertResult.status === 'quota_reached'
              ? 'Monthly feedback quota reached for this workspace.'
              : `Could not store feedback (${insertResult.status}).`,
          )
        }

        const createdFeedbackId = insertResult.feedbackId

        if (customer) {
          await admin
            .from('feedback')
            .update({
              customer_mrr_cents: customer.mrrCents,
              customer_plan: customer.plan,
              customer_company: customer.company,
            })
            .eq('id', createdFeedbackId)
        }

        if (ctx.project.webhooks) {
          scheduleBackground(async () => {
            const jobIds = await enqueueWebhookJobs(
              ctx.project.webhooks!,
              feedbackRow,
              { id: ctx.project.id, name: ctx.project.name },
              'feedback.new',
              entitlement.summary.entitlements.webhookEndpointLimit,
            )
            if (jobIds.length > 0) {
              await processWebhookJobs({ jobIds, limit: jobIds.length })
            }
          })
        }

        scheduleBackground(() =>
          notifyProjectOwnerOfNewFeedback(
            { id: ctx.project.id, name: ctx.project.name, owner_user_id: ctx.project.owner_user_id },
            {
              message: feedbackRow.message,
              type: feedbackRow.type,
              email: feedbackRow.email,
              url: feedbackRow.url,
              rating: feedbackRow.rating,
              created_at: feedbackRow.created_at,
            },
          ),
        )

        result = {
          action: 'created',
          feedback_id: createdFeedbackId,
          type,
          status: 'new',
          customer_mrr: formatMrr(customer?.mrrCents || 0),
        }
        break
      }

      case 'list_feedback': {
        const limit = Math.max(1, Math.min(50, Number(rawArgs.limit) || 20))
        const minMrrUsd = Number(rawArgs.min_mrr_usd) || 0
        const cursorValue = typeof rawArgs.cursor === 'string' ? rawArgs.cursor.trim() : null
        const cursor = decodeFeedbackCursor(cursorValue)
        if (cursorValue && !cursor) throw new Error('Invalid pagination cursor')

        if (rawArgs.status && !VALID_FEEDBACK_STATUSES.includes(String(rawArgs.status) as FeedbackStatus)) {
          throw new Error(`Invalid status "${String(rawArgs.status)}"`)
        }
        if (rawArgs.type && !VALID_FEEDBACK_TYPES.includes(String(rawArgs.type) as FeedbackType)) {
          throw new Error(`Invalid type "${String(rawArgs.type)}"`)
        }
        if (rawArgs.priority && !VALID_PRIORITIES.includes(String(rawArgs.priority) as FeedbackPriority)) {
          throw new Error(`Invalid priority "${String(rawArgs.priority)}"`)
        }

        const safeSearch = typeof rawArgs.search === 'string' && rawArgs.search.trim()
          ? escapeIlike(rawArgs.search.trim().slice(0, 120))
          : null

        let query = admin
          .from('feedback')
          .select('id, message, type, status, priority, rating, email, url, tags, vote_count, agent_name, read_at, created_at, customer_mrr_cents, customer_plan, customer_company, telemetry')
          .eq('project_id', projectId)
          .eq('is_archived', false)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })

        if (rawArgs.status) query = query.eq('status', String(rawArgs.status))
        if (rawArgs.type) query = query.eq('type', String(rawArgs.type))
        if (rawArgs.priority) query = query.eq('priority', String(rawArgs.priority))
        if (minMrrUsd > 0) query = query.gte('customer_mrr_cents', Math.round(minMrrUsd * 100))
        if (safeSearch) query = query.ilike('message', `%${safeSearch}%`)
        if (cursor) query = query.or(feedbackCursorFilter(cursor))

        const res = await query.limit(limit + 1)
        let rows = (res.data || []) as Array<Record<string, unknown>>
        if (res.error) {
          let fbQuery = admin
            .from('feedback')
            .select('id, message, type, status, priority, rating, email, url, tags, vote_count, agent_name, read_at, created_at')
            .eq('project_id', projectId)
            .eq('is_archived', false)
            .order('created_at', { ascending: false })
            .order('id', { ascending: false })
          if (rawArgs.status) fbQuery = fbQuery.eq('status', String(rawArgs.status))
          if (rawArgs.type) fbQuery = fbQuery.eq('type', String(rawArgs.type))
          if (rawArgs.priority) fbQuery = fbQuery.eq('priority', String(rawArgs.priority))
          if (safeSearch) fbQuery = fbQuery.ilike('message', `%${safeSearch}%`)
          if (cursor) fbQuery = fbQuery.or(feedbackCursorFilter(cursor))
          const fbRes = await fbQuery.limit(limit + 1)
          rows = (fbRes.data || []) as Array<Record<string, unknown>>
        }

        const hasMore = rows.length > limit
        const pageRows = rows.slice(0, limit)
        result = {
          count: pageRows.length,
          has_more: hasMore,
          next_cursor: nextFeedbackCursor(pageRows as Array<{ id: string; created_at: string }>, hasMore),
          items: pageRows,
        }
        break
      }

      case 'get_feedback_detail': {
        const feedbackId = assertUuid(String(rawArgs.feedback_id || ''), 'feedback_id')

        const [{ data: item }, { data: notes }] = await Promise.all([
          admin.from('feedback').select('*').eq('id', feedbackId).eq('project_id', projectId).maybeSingle(),
          admin.from('feedback_notes').select('id, content, is_public, created_at').eq('feedback_id', feedbackId).order('created_at', { ascending: true }),
        ])
        if (!item) throw new Error('Feedback item not found in this project')

        let linkedSignal: Record<string, unknown> | null = null
        if ((item as Feedback).signal_id) {
          const { data: sig } = await admin
            .from('feedback_signals')
            .select('id, title, status, priority, impact_score, external_issue_provider, external_issue_id, external_issue_url')
            .eq('id', (item as Feedback).signal_id!)
            .eq('project_id', projectId)
            .maybeSingle()
          linkedSignal = sig
        }

        result = { feedback: item, notes: notes || [], signal: linkedSignal }
        break
      }

      case 'search_feedback': {
        const q = String(rawArgs.query || '').trim()
        if (!q) throw new Error('query is required')
        const limit = Math.max(1, Math.min(50, Number(rawArgs.limit) || 15))
        const escaped = escapeIlike(q.slice(0, 120))
        const normalizedTag = q.toLowerCase().replace(/[^a-z0-9_-]/g, '')

        let msgQuery = admin
          .from('feedback')
          .select('id, message, type, status, priority, vote_count, tags, email, customer_company, created_at')
          .eq('project_id', projectId)
          .eq('is_archived', false)
          .ilike('message', `%${escaped}%`)
          .order('created_at', { ascending: false })
          .limit(limit)

        let companyQuery = admin
          .from('feedback')
          .select('id, message, type, status, priority, vote_count, tags, email, customer_company, created_at')
          .eq('project_id', projectId)
          .eq('is_archived', false)
          .ilike('customer_company', `%${escaped}%`)
          .order('created_at', { ascending: false })
          .limit(limit)

        let tagQuery = normalizedTag
          ? admin
              .from('feedback')
              .select('id, message, type, status, priority, vote_count, tags, email, customer_company, created_at')
              .eq('project_id', projectId)
              .eq('is_archived', false)
              .contains('tags', [normalizedTag])
              .order('created_at', { ascending: false })
              .limit(limit)
          : null

        if (rawArgs.type !== undefined) {
          const t = String(rawArgs.type)
          if (!VALID_FEEDBACK_TYPES.includes(t as FeedbackType)) {
            throw new Error(`Invalid type "${t}". Expected one of: ${VALID_FEEDBACK_TYPES.join(', ')}`)
          }
          msgQuery = msgQuery.eq('type', t)
          companyQuery = companyQuery.eq('type', t)
          if (tagQuery) tagQuery = tagQuery.eq('type', t)
        }
        if (rawArgs.status !== undefined) {
          const s = String(rawArgs.status)
          if (!VALID_FEEDBACK_STATUSES.includes(s as FeedbackStatus)) {
            throw new Error(`Invalid status "${s}". Expected one of: ${VALID_FEEDBACK_STATUSES.join(', ')}`)
          }
          msgQuery = msgQuery.eq('status', s)
          companyQuery = companyQuery.eq('status', s)
          if (tagQuery) tagQuery = tagQuery.eq('status', s)
        }

        const [msgRes, compRes, tagRes] = await Promise.all([
          msgQuery,
          companyQuery,
          tagQuery ? tagQuery : Promise.resolve({ data: [] }),
        ])

        const merged = new Map<string, Record<string, unknown>>()
        for (const row of [
          ...((msgRes.data || []) as Array<Record<string, unknown>>),
          ...((compRes.data || []) as Array<Record<string, unknown>>),
          ...((tagRes.data || []) as Array<Record<string, unknown>>),
        ]) {
          if (!merged.has(String(row.id))) merged.set(String(row.id), row)
        }
        const items = Array.from(merged.values())
          .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
          .slice(0, limit)

        result = { query: q, count: items.length, items }
        break
      }

      case 'triage_feedback': {
        const feedbackId = assertUuid(String(rawArgs.feedback_id || ''), 'feedback_id')
        const now = new Date().toISOString()
        const updates: Record<string, unknown> = { updated_at: now }

        if (rawArgs.status !== undefined) {
          const s = String(rawArgs.status)
          if (!VALID_FEEDBACK_STATUSES.includes(s as FeedbackStatus)) {
            throw new Error(`Invalid status "${s}". Expected one of: ${VALID_FEEDBACK_STATUSES.join(', ')}`)
          }
          updates.status = s as FeedbackStatus
          updates.resolved_at = s === 'closed' ? now : null
        }
        if (rawArgs.priority !== undefined) {
          const p = String(rawArgs.priority)
          if (!VALID_PRIORITIES.includes(p as FeedbackPriority)) {
            throw new Error(`Invalid priority "${p}". Expected one of: ${VALID_PRIORITIES.join(', ')}`)
          }
          updates.priority = p as FeedbackPriority
        }
        if (rawArgs.tags !== undefined) {
          if (!Array.isArray(rawArgs.tags)) throw new Error('tags must be an array of strings')
          updates.tags = Array.from(new Set(rawArgs.tags.map((t) => String(t).trim()).filter(Boolean))).slice(0, 10)
        }

        const noteText = typeof rawArgs.note === 'string' ? rawArgs.note.trim().slice(0, 2000) : ''
        const isPublicReply = rawArgs.is_public_reply === true
        if (noteText && isPublicReply && !ctx.scopes.includes('board:write') && !ctx.scopes.includes('project:write')) {
          throw new Error('Missing scope: board:write is required to post public team replies')
        }
        if (Object.keys(updates).length === 1 && !noteText) {
          throw new Error('Provide at least one field to update (status, priority, tags, or note)')
        }

        const { data: updated, error } = await admin
          .from('feedback')
          .update(updates)
          .eq('id', feedbackId)
          .eq('project_id', projectId)
          .select('id, status, priority, tags, resolved_at, updated_at')
          .maybeSingle()

        if (error || !updated) throw new Error('Feedback item not found or update failed')

        let noteAdded = false
        if (noteText) {
          const { error: noteErr } = await admin.from('feedback_notes').insert({
            feedback_id: feedbackId,
            user_id: ctx.project.owner_user_id,
            content: noteText,
            is_public: isPublicReply,
          })
          if (noteErr) throw new Error('Updated feedback, but failed to attach note')
          noteAdded = true
        }

        result = { updated, note_added: noteAdded }
        break
      }

      case 'archive_feedback': {
        const feedbackId = assertUuid(String(rawArgs.feedback_id || ''), 'feedback_id')
        const now = new Date().toISOString()
        const updates: Record<string, unknown> = { updated_at: now }

        if (typeof rawArgs.is_archived === 'boolean') {
          updates.is_archived = rawArgs.is_archived
        }
        if (typeof rawArgs.mark_read === 'boolean') {
          updates.read_at = rawArgs.mark_read ? now : null
        }
        if (Object.keys(updates).length === 1) {
          throw new Error('Provide is_archived and/or mark_read as booleans')
        }

        const { data: updated, error } = await admin
          .from('feedback')
          .update(updates)
          .eq('id', feedbackId)
          .eq('project_id', projectId)
          .select('id, is_archived, read_at, updated_at')
          .maybeSingle()

        if (error || !updated) throw new Error('Feedback item not found or update failed')
        result = { updated }
        break
      }

      case 'publish_to_board': {
        const feedbackId = assertUuid(String(rawArgs.feedback_id || ''), 'feedback_id')
        const isPublic = rawArgs.is_public !== false
        const now = new Date().toISOString()

        const [{ data: updated, error }, { data: board }] = await Promise.all([
          admin
            .from('feedback')
            .update({ is_public: isPublic, updated_at: now })
            .eq('id', feedbackId)
            .eq('project_id', projectId)
            .select('id, message, status, is_public, vote_count, updated_at')
            .maybeSingle(),
          admin
            .from('public_board_settings')
            .select('slug, enabled')
            .eq('project_id', projectId)
            .maybeSingle(),
        ])

        if (error || !updated) throw new Error('Feedback item not found in this project')
        result = {
          updated,
          board_enabled: Boolean(board?.enabled),
          board_url: board?.slug ? `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/p/${board.slug}` : null,
        }
        break
      }

      case 'list_top_signals': {
        const limit = Math.max(1, Math.min(30, Number(rawArgs.limit) || 10))
        const validCategories = ['bug', 'feature', 'ux', 'performance', 'integration', 'pricing', 'other']
        const validSignalStatuses = ['open', 'planned', 'in_progress', 'shipped', 'closed']
        let persistedQuery = admin
          .from('feedback_signals')
          .select('*')
          .eq('project_id', projectId)
          .order('impact_score', { ascending: false })
        if (rawArgs.category !== undefined) {
          const c = String(rawArgs.category)
          if (!validCategories.includes(c)) throw new Error(`Invalid category "${c}"`)
          persistedQuery = persistedQuery.eq('category', c)
        }
        if (rawArgs.status !== undefined) {
          const s = String(rawArgs.status)
          if (!validSignalStatuses.includes(s)) throw new Error(`Invalid status "${s}"`)
          persistedQuery = persistedQuery.eq('status', s)
        }

        const { data: persisted } = await persistedQuery.limit(limit)

        if (persisted && persisted.length > 0) {
          result = { source: 'persisted_signals', count: persisted.length, signals: persisted }
        } else {
          const items = await fetchProjectFeedback(projectId, 250)
          let clusters = clusterFeedbackDeterministic(items)
          if (rawArgs.category) clusters = clusters.filter((c) => c.category === rawArgs.category)
          result = {
            source: 'live_clusters',
            count: Math.min(limit, clusters.length),
            signals: clusters.slice(0, limit).map((c) => ({
              title: c.title,
              summary: c.summary,
              category: c.category,
              priority: c.priority,
              feedback_count: c.feedbackCount,
              vote_count: c.voteCount,
              total_mrr_usd: Math.round(c.totalMrrCents / 100),
              impact_score: c.impactScore,
              keywords: c.keywords,
              sample_feedback_ids: c.itemIds.slice(0, 5),
            })),
          }
        }
        break
      }

      case 'update_signal': {
        const signalId = assertUuid(String(rawArgs.signal_id || ''), 'signal_id')
        const now = new Date().toISOString()
        const updates: Record<string, unknown> = { updated_at: now }

        if (rawArgs.status !== undefined) {
          const s = String(rawArgs.status)
          if (!(VALID_SIGNAL_STATUSES as readonly string[]).includes(s)) {
            throw new Error(`Invalid signal status "${s}"`)
          }
          updates.status = s
          updates.shipped_at = s === 'shipped' ? now : null
        }
        if (rawArgs.priority !== undefined) {
          const p = String(rawArgs.priority)
          if (!VALID_PRIORITIES.includes(p as FeedbackPriority)) {
            throw new Error(`Invalid priority "${p}"`)
          }
          updates.priority = p
        }
        if (typeof rawArgs.title === 'string' && rawArgs.title.trim()) {
          updates.title = rawArgs.title.trim().slice(0, 140)
        }
        if (typeof rawArgs.summary === 'string' && rawArgs.summary.trim()) {
          updates.summary = rawArgs.summary.trim().slice(0, 400)
        }
        if (rawArgs.external_issue_provider !== undefined) {
          const prov = rawArgs.external_issue_provider === null ? null : String(rawArgs.external_issue_provider)
          if (prov !== null && prov !== 'github' && prov !== 'linear') {
            throw new Error('external_issue_provider must be "github" or "linear"')
          }
          updates.external_issue_provider = prov
        }
        if (rawArgs.external_issue_id !== undefined) {
          updates.external_issue_id = rawArgs.external_issue_id === null
            ? null
            : String(rawArgs.external_issue_id).trim().slice(0, 160) || null
        }
        if (rawArgs.external_issue_url !== undefined) {
          if (rawArgs.external_issue_url === null || rawArgs.external_issue_url === '') {
            updates.external_issue_url = null
          } else {
            const safeUrl = sanitizeHttpUrl(rawArgs.external_issue_url)
            if (!safeUrl) throw new Error('external_issue_url must be a valid http(s) URL')
            updates.external_issue_url = safeUrl
          }
        }

        if (Object.keys(updates).length === 1) {
          throw new Error('Provide at least one field to update on the signal')
        }

        const { data: updated, error } = await admin
          .from('feedback_signals')
          .update(updates)
          .eq('id', signalId)
          .eq('project_id', projectId)
          .select('*')
          .maybeSingle()

        if (error || !updated) throw new Error('Signal not found in this project')
        result = { updated }
        break
      }

      case 'get_agent_fix_packet': {
        const feedbackId = typeof rawArgs.feedback_id === 'string' && rawArgs.feedback_id.trim()
          ? assertUuid(rawArgs.feedback_id, 'feedback_id')
          : ''
        const signalId = typeof rawArgs.signal_id === 'string' && rawArgs.signal_id.trim()
          ? assertUuid(rawArgs.signal_id, 'signal_id')
          : ''

        let signal: FeedbackSignal | null = null
        let items: Feedback[] = []

        if (signalId) {
          const [{ data: sigRow }, { data: linked }] = await Promise.all([
            admin.from('feedback_signals').select('*').eq('id', signalId).eq('project_id', projectId).maybeSingle(),
            admin.from('feedback').select('*').eq('signal_id', signalId).eq('project_id', projectId).limit(20),
          ])
          signal = (sigRow as FeedbackSignal | null) || null
          items = (linked || []) as Feedback[]
        } else if (feedbackId) {
          const { data: item } = await admin
            .from('feedback')
            .select('*')
            .eq('id', feedbackId)
            .eq('project_id', projectId)
            .maybeSingle()
          if (item) items = [item as Feedback]
        } else {
          // Default to highest-impact unresolved bug ranked by MRR + priority + telemetry
          const { data: openBugs } = await admin
            .from('feedback')
            .select('*')
            .eq('project_id', projectId)
            .eq('is_archived', false)
            .neq('status', 'closed')
            .eq('type', 'bug')
            .order('created_at', { ascending: false })
            .limit(100)

          const priorityWeight: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 }
          const rankedBugs = ((openBugs || []) as Feedback[]).sort((a, b) => {
            const score = (f: Feedback) =>
              (priorityWeight[f.priority || 'medium'] || 1) * 20 +
              ((f.telemetry?.consoleErrors?.length || 0) + (f.telemetry?.failedRequests?.length || 0)) * 8 +
              Math.log10((f.customer_mrr_cents || 0) / 100 + 1) * 25 +
              (f.vote_count || 0) * 3
            return score(b) - score(a)
          })

          if (rankedBugs[0]) {
            items = [rankedBugs[0]]
          } else {
            const all = await fetchProjectFeedback(projectId, 50)
            const firstOpen = all.find((f) => f.status !== 'closed')
            if (firstOpen) items = [firstOpen]
          }
        }

        if (items.length === 0) throw new Error('No matching feedback or signal found to generate a fix packet')

        result = buildAgentFixPacket({
          projectName: ctx.project.name,
          signal,
          items,
        })
        break
      }

      case 'search_public_roadmap': {
        const q = String(rawArgs.query || '').trim()
        const limit = Math.max(1, Math.min(50, Number(rawArgs.limit) || 15))
        let itemsQuery = admin
          .from('feedback')
          .select('id, message, type, status, vote_count, created_at')
          .eq('project_id', projectId)
          .eq('is_public', true)
          .eq('is_archived', false)
          .order('vote_count', { ascending: false, nullsFirst: false })
        if (rawArgs.status !== undefined) {
          const s = String(rawArgs.status)
          if (!VALID_FEEDBACK_STATUSES.includes(s as FeedbackStatus)) {
            throw new Error(`Invalid status "${s}". Expected one of: ${VALID_FEEDBACK_STATUSES.join(', ')}`)
          }
          itemsQuery = itemsQuery.eq('status', s)
        }
        if (rawArgs.type !== undefined) {
          const t = String(rawArgs.type)
          if (!VALID_FEEDBACK_TYPES.includes(t as FeedbackType)) {
            throw new Error(`Invalid type "${t}". Expected one of: ${VALID_FEEDBACK_TYPES.join(', ')}`)
          }
          itemsQuery = itemsQuery.eq('type', t)
        }

        const [{ data: board }, { data: items }] = await Promise.all([
          admin
            .from('public_board_settings')
            .select('slug, title, description, enabled')
            .eq('project_id', projectId)
            .maybeSingle(),
          itemsQuery.limit(150),
        ])

        const list = (items || []) as Array<{ id: string; message: string; type: string | null; status: string; vote_count: number | null; created_at: string }>
        const ranked = q
          ? list
              .map((item) => ({ ...item, vote_count: item.vote_count ?? 0, similarity: computeTextSimilarity(q, item.message) }))
              .filter((item) => item.similarity >= 0.1)
              .sort((a, b) => b.similarity - a.similarity || b.vote_count - a.vote_count)
              .slice(0, limit)
          : list.slice(0, limit).map((item) => ({ ...item, vote_count: item.vote_count ?? 0, similarity: 1 }))

        result = {
          query: q || null,
          board_enabled: Boolean(board?.enabled),
          board_url: board?.slug ? `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/p/${board.slug}` : null,
          count: ranked.length,
          roadmap_items: ranked,
        }
        break
      }

      case 'get_feedback_status': {
        const feedbackId = typeof rawArgs.feedback_id === 'string' && rawArgs.feedback_id.trim()
          ? assertUuid(rawArgs.feedback_id, 'feedback_id')
          : ''
        const email = typeof rawArgs.email === 'string' ? rawArgs.email.trim().toLowerCase() : ''
        const limit = Math.max(1, Math.min(20, Number(rawArgs.limit) || 5))
        if (!feedbackId && !email) throw new Error('Provide either feedback_id or email')

        const canReadPrivateFeedback = ctx.scopes.includes('feedback:read')
        let rows: Array<Record<string, unknown>> = []
        if (feedbackId) {
          let q = admin
            .from('feedback')
            .select('id, message, type, status, priority, vote_count, signal_id, resolved_at, created_at, updated_at')
            .eq('id', feedbackId)
            .eq('project_id', projectId)
          if (!canReadPrivateFeedback) q = q.eq('is_public', true)
          const { data } = await q.maybeSingle()
          if (data) rows = [data as Record<string, unknown>]
        } else {
          let q = admin
            .from('feedback')
            .select('id, message, type, status, priority, vote_count, signal_id, resolved_at, created_at, updated_at')
            .eq('project_id', projectId)
            .ilike('email', escapeIlike(email))
            .eq('is_archived', false)
          if (!canReadPrivateFeedback) q = q.eq('is_public', true)
          const { data } = await q.order('created_at', { ascending: false }).limit(limit)
          rows = (data || []) as Array<Record<string, unknown>>
        }

        const ids = rows.map((r) => String(r.id))
        const signalIds = Array.from(new Set(rows.map((r) => r.signal_id).filter((id): id is string => typeof id === 'string')))

        const [{ data: publicNotes }, { data: linkedSignals }] = await Promise.all([
          ids.length > 0
            ? admin
                .from('feedback_notes')
                .select('feedback_id, content, created_at')
                .in('feedback_id', ids)
                .eq('is_public', true)
                .order('created_at', { ascending: false })
            : Promise.resolve({ data: [] }),
          signalIds.length > 0
            ? admin
                .from('feedback_signals')
                .select('id, title, status, shipped_at')
                .in('id', signalIds)
                .eq('project_id', projectId)
            : Promise.resolve({ data: [] }),
        ])

        const repliesById = new Map<string, Array<{ content: string; created_at: string }>>()
        for (const n of (publicNotes || []) as Array<{ feedback_id: string; content: string; created_at: string }>) {
          const list = repliesById.get(n.feedback_id) || []
          list.push({ content: n.content, created_at: n.created_at })
          repliesById.set(n.feedback_id, list)
        }

        const signalById = new Map<string, { id: string; title: string; status: string; shipped_at: string | null }>()
        for (const s of (linkedSignals || []) as Array<{ id: string; title: string; status: string; shipped_at: string | null }>) {
          signalById.set(s.id, s)
        }

        result = {
          found: rows.length > 0,
          count: rows.length,
          items: rows.map((r) => ({
            ...r,
            signal_status: typeof r.signal_id === 'string' ? signalById.get(r.signal_id)?.status ?? null : null,
            signal_title: typeof r.signal_id === 'string' ? signalById.get(r.signal_id)?.title ?? null : null,
            official_replies: repliesById.get(String(r.id)) || [],
          })),
        }
        break
      }

      case 'merge_into_signal': {
        const rawIds = Array.isArray(rawArgs.feedback_ids)
          ? rawArgs.feedback_ids.map((v) => assertUuid(String(v), 'feedback_ids[]'))
          : []
        if (rawIds.length === 0) throw new Error('feedback_ids must contain at least one feedback UUID')

        const { data: matchedFeedback } = await admin
          .from('feedback')
          .select('*')
          .eq('project_id', projectId)
          .in('id', rawIds)
        const targetFeedback = (matchedFeedback || []) as Feedback[]
        if (targetFeedback.length === 0) throw new Error('No matching feedback items found in this project')

        const now = new Date().toISOString()
        let signalId = typeof rawArgs.signal_id === 'string' && rawArgs.signal_id.trim()
          ? assertUuid(rawArgs.signal_id, 'signal_id')
          : ''

        if (signalId) {
          const { data: existingSig } = await admin
            .from('feedback_signals')
            .select('*')
            .eq('id', signalId)
            .eq('project_id', projectId)
            .maybeSingle()
          if (!existingSig) throw new Error('Target signal not found in this project')
        } else {
          const title = String(rawArgs.title || targetFeedback[0].message).trim().slice(0, 140)
          const category = (VALID_FEEDBACK_TYPES.includes(String(rawArgs.category) as FeedbackType)
            ? rawArgs.category
            : targetFeedback[0].type || 'idea') as FeedbackType
          const priority = (VALID_PRIORITIES.includes(String(rawArgs.priority) as FeedbackPriority)
            ? rawArgs.priority
            : targetFeedback[0].priority || 'medium') as FeedbackPriority

          const { data: created, error } = await admin
            .from('feedback_signals')
            .insert({
              project_id: projectId,
              title,
              summary: `${targetFeedback.length} merged report(s).`,
              category,
              status: 'open',
              priority,
              keywords: extractKeywords(targetFeedback.map((f) => f.message).join(' '), 8),
              created_at: now,
              updated_at: now,
            })
            .select('id')
            .single()
          if (error || !created) throw new Error('Failed to create signal cluster')
          signalId = created.id
        }

        await admin
          .from('feedback')
          .update({ signal_id: signalId, updated_at: now })
          .in('id', targetFeedback.map((f) => f.id))
          .eq('project_id', projectId)

        const { data: allLinked } = await admin
          .from('feedback')
          .select('*')
          .eq('project_id', projectId)
          .eq('signal_id', signalId)
          .eq('is_archived', false)

        const linkedItems = (allLinked || []) as Feedback[]
        const totalVotes = linkedItems.reduce((s, f) => s + (f.vote_count || 0), 0)
        const totalMrrCents = linkedItems.reduce((s, f) => s + (f.customer_mrr_cents || 0), 0)
        const priorityRank: FeedbackPriority[] = ['low', 'medium', 'high', 'critical']
        const maxPriority = linkedItems.reduce<FeedbackPriority>((best, f) => {
          const cand = (f.priority || 'medium') as FeedbackPriority
          return priorityRank.indexOf(cand) > priorityRank.indexOf(best) ? cand : best
        }, 'medium')

        const impactScore = computeImpactScore({
          feedbackCount: linkedItems.length,
          voteCount: totalVotes,
          totalMrrCents,
          priority: maxPriority,
          lastActivityIso: now,
        })

        const { data: updatedSignal } = await admin
          .from('feedback_signals')
          .update({
            feedback_count: linkedItems.length,
            vote_count: totalVotes,
            total_mrr_cents: totalMrrCents,
            priority: maxPriority,
            impact_score: impactScore,
            updated_at: now,
          })
          .eq('id', signalId)
          .eq('project_id', projectId)
          .select('*')
          .single()

        result = {
          merged_count: targetFeedback.length,
          signal: updatedSignal,
        }
        break
      }

      case 'get_weekly_digest': {
        const days = Math.max(1, Math.min(30, Number(rawArgs.days) || 7))
        const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
        const [items, releasesRes] = await Promise.all([
          fetchProjectFeedback(projectId, 300),
          admin
            .from('product_updates')
            .select('id, title, summary, published_at')
            .eq('project_id', projectId)
            .eq('status', 'published')
            .eq('is_enabled', true)
            .gte('published_at', cutoff)
            .order('published_at', { ascending: false })
            .limit(10),
        ])

        const recent = items.filter((f) => f.created_at >= cutoff)
        const topSignals = clusterFeedbackDeterministic(items).slice(0, 5)
        const criticalBugs = items
          .filter((f) => f.status !== 'closed' && f.type === 'bug' && (f.priority === 'critical' || f.priority === 'high'))
          .slice(0, 5)
        const highMrrRecent = [...recent]
          .filter((f) => (f.customer_mrr_cents || 0) > 0)
          .sort((a, b) => (b.customer_mrr_cents || 0) - (a.customer_mrr_cents || 0))
          .slice(0, 5)

        result = {
          window_days: days,
          new_submissions: recent.length,
          total_mrr_this_window: formatMrr(recent.reduce((s, f) => s + (f.customer_mrr_cents || 0), 0)),
          top_signals: topSignals.map((s) => ({
            title: s.title,
            category: s.category,
            reports: s.feedbackCount,
            votes: s.voteCount,
            mrr: formatMrr(s.totalMrrCents),
            impact_score: s.impactScore,
          })),
          unresolved_critical_bugs: criticalBugs.map((b) => ({
            id: b.id,
            message: b.message.slice(0, 140),
            priority: b.priority,
            mrr: formatMrr(b.customer_mrr_cents),
          })),
          high_mrr_recent_feedback: highMrrRecent.map((f) => ({
            id: f.id,
            company: f.customer_company,
            plan: f.customer_plan,
            mrr: formatMrr(f.customer_mrr_cents),
            message: f.message.slice(0, 140),
          })),
          shipped_releases: releasesRes.data || [],
        }
        break
      }

      case 'list_actionable_bugs': {
        const limit = Math.max(1, Math.min(30, Number(rawArgs.limit) || 10))
        const requireTelemetry = rawArgs.require_telemetry === true
        const minMrrUsd = Number(rawArgs.min_mrr_usd) || 0

        let bugQuery = admin
          .from('feedback')
          .select('*')
          .eq('project_id', projectId)
          .eq('is_archived', false)
          .eq('type', 'bug')
          .neq('status', 'closed')
          .order('created_at', { ascending: false })
        if (minMrrUsd > 0) bugQuery = bugQuery.gte('customer_mrr_cents', Math.round(minMrrUsd * 100))

        const { data: bugRows } = await bugQuery.limit(200)
        const priorityWeight: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 }

        const bugs = ((bugRows || []) as Feedback[])
          .map((f) => {
            const consoleErrors = f.telemetry?.consoleErrors?.length || 0
            const failedRequests = f.telemetry?.failedRequests?.length || 0
            const hasTelemetry = consoleErrors > 0 || failedRequests > 0 || Boolean(f.structured_data?.stack_trace)
            const actionabilityScore =
              (priorityWeight[f.priority || 'medium'] || 1) * 20 +
              Math.min(40, (consoleErrors + failedRequests) * 8) +
              Math.log10((f.customer_mrr_cents || 0) / 100 + 1) * 25 +
              (f.vote_count || 0) * 3
            return {
              id: f.id,
              message: f.message,
              priority: f.priority,
              status: f.status,
              url: f.url,
              mrr: formatMrr(f.customer_mrr_cents),
              mrr_cents: f.customer_mrr_cents || 0,
              votes: f.vote_count || 0,
              has_telemetry: hasTelemetry,
              console_error_count: consoleErrors,
              failed_request_count: failedRequests,
              actionability_score: Number(actionabilityScore.toFixed(2)),
              created_at: f.created_at,
            }
          })
          .filter((b) => !requireTelemetry || b.has_telemetry)
          .sort((a, b) => b.actionability_score - a.actionability_score)
          .slice(0, limit)

        result = { count: bugs.length, bugs }
        break
      }

      case 'get_public_roadmap': {
        const limit = Math.max(1, Math.min(50, Number(rawArgs.limit) || 20))
        let itemsQuery = admin
          .from('feedback')
          .select('id, message, type, status, vote_count, created_at')
          .eq('project_id', projectId)
          .eq('is_public', true)
          .eq('is_archived', false)
          .order('vote_count', { ascending: false, nullsFirst: false })
        if (rawArgs.status !== undefined) {
          const s = String(rawArgs.status)
          if (!VALID_FEEDBACK_STATUSES.includes(s as FeedbackStatus)) {
            throw new Error(`Invalid status "${s}". Expected one of: ${VALID_FEEDBACK_STATUSES.join(', ')}`)
          }
          itemsQuery = itemsQuery.eq('status', s)
        }

        const [{ data: board }, { data: items }] = await Promise.all([
          admin
            .from('public_board_settings')
            .select('slug, title, description, enabled')
            .eq('project_id', projectId)
            .maybeSingle(),
          itemsQuery.limit(limit),
        ])

        const list = (items || []) as Array<{ id: string; message: string; type: string | null; status: string; vote_count: number | null; created_at: string }>
        result = {
          board_enabled: Boolean(board?.enabled),
          board_url: board?.slug ? `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/p/${board.slug}` : null,
          count: list.length,
          roadmap_items: list.map((item) => ({ ...item, vote_count: item.vote_count ?? 0 })),
        }
        break
      }

      case 'get_recent_releases': {
        const limit = Math.max(1, Math.min(20, Number(rawArgs.limit) || 10))
        const { data: updates } = await admin
          .from('product_updates')
          .select('id, title, summary, highlights, version_label, published_at, ctas')
          .eq('project_id', projectId)
          .eq('status', 'published')
          .eq('is_enabled', true)
          .order('published_at', { ascending: false })
          .limit(limit)

        result = { count: (updates || []).length, releases: updates || [] }
        break
      }

      case 'list_release_notes': {
        const limit = Math.max(1, Math.min(30, Number(rawArgs.limit) || 15))
        let query = admin
          .from('product_updates')
          .select('id, title, summary, highlights, status, is_enabled, version_label, published_at, created_at, updated_at')
          .eq('project_id', projectId)
          .order('updated_at', { ascending: false })

        if (rawArgs.status) {
          const s = String(rawArgs.status)
          if (!(VALID_RELEASE_STATUSES as readonly string[]).includes(s)) {
            throw new Error(`Invalid release note status "${s}"`)
          }
          query = query.eq('status', s)
        }

        const { data: updates } = await query.limit(limit)
        result = { count: (updates || []).length, release_notes: updates || [] }
        break
      }

      case 'draft_release_note': {
        const title = String(rawArgs.title || '').trim()
        const body = String(rawArgs.body || '').trim()
        if (!title || !body) throw new Error('title and body are required')

        const now = new Date().toISOString()
        const ctas = buildSanitizedReleaseCtas(rawArgs.cta_label, rawArgs.cta_url)
        const highlights = sanitizeReleaseHighlights(rawArgs.highlights)

        const { data: draft, error } = await admin
          .from('product_updates')
          .insert({
            project_id: projectId,
            title: title.slice(0, 120),
            summary: body.slice(0, 280),
            highlights,
            status: 'draft',
            is_enabled: true,
            ctas,
            created_by: ctx.project.owner_user_id,
            created_at: now,
            updated_at: now,
          })
          .select('id, title, summary, status, is_enabled, created_at')
          .single()

        if (error || !draft) throw new Error('Failed to create release note draft')
        result = { draft, next_step: 'Review and publish from the Changelog tab or call publish_release_note.' }
        break
      }

      case 'publish_release_note': {
        const updateId = typeof rawArgs.update_id === 'string' && rawArgs.update_id.trim()
          ? assertUuid(rawArgs.update_id, 'update_id')
          : ''
        const now = new Date().toISOString()
        const { entitlements } = await getUserEntitlementsOnly(ctx.project.owner_user_id)
        const activeLimit = entitlements.productUpdateActiveLimit
        let targetUpdateId = updateId

        if (!targetUpdateId) {
          const title = String(rawArgs.title || '').trim()
          const body = String(rawArgs.body || '').trim()
          if (!title || !body) throw new Error('Provide either update_id or both title and body')
          const ctas = buildSanitizedReleaseCtas(rawArgs.cta_label, rawArgs.cta_url)
          const highlights = sanitizeReleaseHighlights(rawArgs.highlights)

          const { data: draft, error: draftErr } = await admin
            .from('product_updates')
            .insert({
              project_id: projectId,
              title: title.slice(0, 120),
              summary: body.slice(0, 280),
              highlights,
              status: 'draft',
              is_enabled: true,
              ctas,
              cta_label: ctas[0]?.label || null,
              cta_url: ctas[0]?.url || null,
              created_by: ctx.project.owner_user_id,
              created_at: now,
              updated_at: now,
            })
            .select('id')
            .single()

          if (draftErr || !draft) throw new Error('Failed to create release note draft')
          targetUpdateId = draft.id
        } else {
          const { data: existingNote } = await admin
            .from('product_updates')
            .select('id, status')
            .eq('id', targetUpdateId)
            .eq('project_id', projectId)
            .maybeSingle()
          if (!existingNote) throw new Error('Release note draft not found')
          if (existingNote.status === 'archived') {
            throw new Error('Archived release notes cannot be published directly. Restore it to draft first.')
          }
        }

        // Use advisory-locked RPC so concurrent MCP calls cannot exceed Free active-update limits.
        const { data: rpcPublished, error: rpcErr } = await admin.rpc('publish_product_update', {
          p_project_id: projectId,
          p_update_id: targetUpdateId,
          p_published_at: now,
          p_active_limit: activeLimit,
        })
        if (rpcErr) {
          if (rpcErr.message?.includes('limit')) {
            throw new Error(
              `Your current plan allows up to ${activeLimit} active published release notes. Archive or hide an older note or upgrade to Pro.`,
            )
          }
          throw new Error('Release note could not be published')
        }
        const publishedRow = Array.isArray(rpcPublished) ? rpcPublished[0] : rpcPublished
        if (!publishedRow) throw new Error('Release note could not be published')
        result = { published: true, release_note: publishedRow }
        break
      }

      case 'get_analytics_summary': {
        const days = Math.max(1, Math.min(90, Number(rawArgs.days) || 30))
        const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
        const items = await fetchProjectFeedback(projectId, 400)
        const windowed = items.filter((f) => f.created_at >= cutoff)

        const byType: Record<string, number> = {}
        const byStatus: Record<string, number> = {}
        let totalMrrCents = 0
        let criticalOpen = 0
        const ratings: number[] = []

        for (const f of windowed) {
          byType[f.type || 'other'] = (byType[f.type || 'other'] || 0) + 1
          byStatus[f.status || 'new'] = (byStatus[f.status || 'new'] || 0) + 1
          totalMrrCents += f.customer_mrr_cents || 0
          if (f.status !== 'closed' && (f.priority === 'critical' || f.priority === 'high')) criticalOpen++
          if (typeof f.rating === 'number') ratings.push(f.rating)
        }

        const avgRating = ratings.length > 0
          ? Number((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(2))
          : null

        result = {
          window_days: days,
          total_submissions: windowed.length,
          open_high_priority: criticalOpen,
          average_rating: avgRating,
          mrr_represented_usd: Math.round(totalMrrCents / 100),
          by_type: byType,
          by_status: byStatus,
          top_keywords: extractKeywords(windowed.map((f) => f.message).join(' '), 12),
        }
        break
      }

      case 'get_project_setup_packet': {
        const publishableKey = getProjectPublishableKey(projectId)
        const appOrigin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
        const snippets = generateInstallSnippets({
          projectKey: publishableKey,
          savedConfig: ctx.project.settings?.widget_config,
          appOrigin,
        })
        result = {
          project_id: projectId,
          project_name: ctx.project.name,
          publishable_key: publishableKey,
          widget_script_url: `${appOrigin}/widget/latest.js`,
          remote_mcp_url: `${appOrigin}/api/mcp`,
          mobile_rest_endpoint: `${appOrigin}/api/feedback`,
          verification_url: `${appOrigin}/projects/${projectId}/verify`,
          snippets,
          identify_example: `window.Feedbacks?.identify({ userId: user.id, email: user.email, company: org.name, plan: org.plan, mrr: org.mrrDollars });`,
          mobile_example: {
            endpoint: `${appOrigin}/api/feedback`,
            method: 'POST',
            body: {
              apiKey: publishableKey,
              message: 'Checkout button unresponsive on iPhone',
              type: 'bug',
              mobile: { platform: 'ios', device: 'iPhone 16 Pro', os_version: '18.2', app_version: '2.4.0', build_number: '412' },
              customer: { userId: 'usr_123', email: 'user@company.com', plan: 'pro', mrr: 99 },
            },
          },
        }
        break
      }

      case 'list_form_templates': {
        result = {
          templates: FORM_TEMPLATES.map((t) => ({
            id: t.id,
            name: t.name,
            category: t.category,
            tagline: t.tagline,
            best_for: t.bestFor,
            style_preset: t.config.stylePreset,
            button_style: t.config.buttonStyle,
            header_art: t.config.headerArt,
            primary_color: t.config.primaryColor,
            custom_fields: t.config.customFields || [],
          })),
          style_presets: WIDGET_STYLE_PRESETS,
          button_styles: WIDGET_BUTTON_STYLES,
          header_art_options: WIDGET_HEADER_ART_OPTIONS,
        }
        break
      }

      case 'configure_feedback_form': {
        let template = undefined
        if (typeof rawArgs.template_id === 'string' && rawArgs.template_id.trim()) {
          template = getFormTemplate(rawArgs.template_id.trim())
          if (!template) {
            throw new Error(`Unknown template_id "${rawArgs.template_id}". Call list_form_templates to see valid IDs.`)
          }
        }
        if (typeof rawArgs.primary_color === 'string' && !HEX_COLOR_RE.test(rawArgs.primary_color.trim())) {
          throw new Error('primary_color must be a hex color like #F386A1 or #346BCB')
        }

        if (typeof rawArgs.style_preset === 'string' && !WIDGET_STYLE_PRESETS.some((p) => p.id === rawArgs.style_preset)) {
          throw new Error(`Invalid style_preset "${rawArgs.style_preset}".`)
        }
        if (typeof rawArgs.button_style === 'string' && !WIDGET_BUTTON_STYLES.some((b) => b.id === rawArgs.button_style)) {
          throw new Error(`Invalid button_style "${rawArgs.button_style}".`)
        }
        if (typeof rawArgs.header_art === 'string' && !WIDGET_HEADER_ART_OPTIONS.some((h) => h.id === rawArgs.header_art)) {
          throw new Error(`Invalid header_art "${rawArgs.header_art}".`)
        }

        const currentConfig = (ctx.project.settings?.widget_config || {}) as SavedWidgetConfig
        const patch: SavedWidgetConfig = {
          ...currentConfig,
          ...(template ? { ...template.config, customFields: template.config.customFields } : {}),
          ...(typeof rawArgs.style_preset === 'string' ? { stylePreset: rawArgs.style_preset as SavedWidgetConfig['stylePreset'] } : {}),
          ...(typeof rawArgs.button_style === 'string' ? { buttonStyle: rawArgs.button_style as SavedWidgetConfig['buttonStyle'] } : {}),
          ...(typeof rawArgs.header_art === 'string' ? { headerArt: rawArgs.header_art as SavedWidgetConfig['headerArt'] } : {}),
          ...(typeof rawArgs.header_art_url === 'string' ? { headerArtUrl: rawArgs.header_art_url } : {}),
          ...(typeof rawArgs.primary_color === 'string' ? { primaryColor: rawArgs.primary_color.trim() } : {}),
          ...(typeof rawArgs.button_text === 'string' ? { buttonText: rawArgs.button_text } : {}),
          ...(typeof rawArgs.form_title === 'string' ? { formTitle: rawArgs.form_title } : {}),
          ...(typeof rawArgs.form_subtitle === 'string' ? { formSubtitle: rawArgs.form_subtitle } : {}),
          ...(typeof rawArgs.message_placeholder === 'string' ? { messagePlaceholder: rawArgs.message_placeholder } : {}),
          ...(typeof rawArgs.enable_screenshot === 'boolean' ? { enableScreenshot: rawArgs.enable_screenshot } : {}),
          ...(typeof rawArgs.enable_rating === 'boolean' ? { enableRating: rawArgs.enable_rating } : {}),
          ...(typeof rawArgs.enable_type === 'boolean' ? { enableType: rawArgs.enable_type } : {}),
          ...(typeof rawArgs.require_email === 'boolean' ? { requireEmail: rawArgs.require_email } : {}),
          ...(Array.isArray(rawArgs.custom_fields) ? { customFields: rawArgs.custom_fields as WidgetCustomField[] } : {}),
        }

        const mergedConfig = mergeOwnerEditableWidgetConfig(currentConfig, patch)
        const nextSettings = { ...(ctx.project.settings || {}), widget_config: mergedConfig }
        const { error: updateErr } = await admin
          .from('projects')
          .update({ settings: nextSettings, updated_at: new Date().toISOString() })
          .eq('id', projectId)
        if (updateErr) throw new Error('Failed to save feedback form configuration')

        const publishableKey = getProjectPublishableKey(projectId)
        const appOrigin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
        result = {
          updated: true,
          template_applied: template?.id || null,
          widget_config: mergedConfig,
          snippets: generateInstallSnippets({ projectKey: publishableKey, savedConfig: mergedConfig, appOrigin }),
        }
        break
      }

      case 'mark_shipped_and_notify': {
        const feedbackId = typeof rawArgs.feedback_id === 'string' && rawArgs.feedback_id.trim()
          ? assertUuid(rawArgs.feedback_id, 'feedback_id')
          : ''
        const signalId = typeof rawArgs.signal_id === 'string' && rawArgs.signal_id.trim()
          ? assertUuid(rawArgs.signal_id, 'signal_id')
          : ''
        const releaseSummary = String(rawArgs.release_summary || '').trim()
        if (!releaseSummary) throw new Error('release_summary is required')
        if (!feedbackId && !signalId) throw new Error('Provide either feedback_id or signal_id')

        const wantDraftReleaseNote = rawArgs.draft_release_note !== false
        if (!ctx.scopes.includes('signals:write')) {
          throw new Error('Missing scope: signals:write is required to mark items shipped.')
        }
        if (wantDraftReleaseNote && !ctx.scopes.includes('updates:write')) {
          throw new Error('Missing scope: updates:write is required when draft_release_note is true.')
        }

        const loopResult = await closeFeedbackLoop({
          admin,
          project: ctx.project,
          signalId: signalId || null,
          feedbackIds: feedbackId ? [feedbackId] : undefined,
          releaseSummary,
          draftReleaseNote: wantDraftReleaseNote,
          actorUserId: ctx.project.owner_user_id,
        })

        if (loopResult.closedFeedbackIds.length === 0) {
          throw new Error('No matching feedback items found to mark shipped')
        }

        result = {
          shipped: true,
          closed_feedback_count: loopResult.closedFeedbackIds.length,
          closed_feedback_ids: loopResult.closedFeedbackIds,
          public_reply_posted: loopResult.publicReplyPosted,
          drafted_release_note_id: loopResult.draftedReleaseNoteId,
          notifications_sent: loopResult.boardNotificationsSent + loopResult.requesterNotificationsSent,
          notifications_gated_by_plan: loopResult.notificationsGatedByPlan,
        }
        break
      }

      default:
        throw new Error(`Unhandled tool: ${toolName}`)
    }

    const durationMs = Date.now() - startedAt
    await logMcpToolCall(ctx, toolName, 'ok', durationMs, `Completed in ${durationMs}ms`)

    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Tool execution failed'
    await logMcpToolCall(ctx, toolName, 'error', Date.now() - startedAt, message)
    return {
      isError: true,
      content: [{ type: 'text', text: JSON.stringify({ error: message }) }],
    }
  }
}

export async function readMcpResource(
  ctx: AuthenticatedApiKeyContext,
  uri: string,
): Promise<{ uri: string; mimeType: string; text: string }> {
  const toolMap: Record<string, string> = {
    'feedbacks://project/overview': 'get_project_overview',
    'feedbacks://signals/top': 'list_top_signals',
    'feedbacks://roadmap/public': 'get_public_roadmap',
    'feedbacks://releases/recent': 'get_recent_releases',
  }
  const mappedTool = toolMap[uri]
  if (!mappedTool) {
    throw new Error(`Unknown resource URI: ${uri}`)
  }
  const res = await executeMcpTool(ctx, mappedTool, {})
  if (res.isError) {
    let message = `Access denied or failed to read resource: ${uri}`
    try {
      const parsed = JSON.parse(res.content[0]?.text || '{}') as { error?: string }
      if (parsed.error) message = parsed.error
    } catch { /* use default */ }
    throw new Error(message)
  }
  return {
    uri,
    mimeType: 'application/json',
    text: res.content[0]?.text || '{}',
  }
}

export { computeImpactScore }
