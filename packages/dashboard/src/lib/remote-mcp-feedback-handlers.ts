import {
  clusterFeedbackDeterministic,
  computeTextSimilarity,
  formatMrr,
  sanitizeCustomerIdentify,
} from '@/lib/signals-engine'
import { getProjectPublishableKey } from '@/lib/project-api-keys'
import { toSafeWebhookConfig, getClosedLoopSecretStatuses } from '@/lib/integration-secrets'
import { normalizeWebhookConfig } from '@/lib/webhook-config'
import { decodeFeedbackCursor, feedbackCursorFilter, nextFeedbackCursor } from '@/lib/cursor-pagination'
import { assertCanReceiveFeedback } from '@/lib/billing'
import { insertFeedbackWithAtomicQuota } from '@/lib/atomic-quota-writes'
import { syncEndUserRecord } from '@/lib/mrr-enrichment'
import { notifyProjectOwnerOfNewFeedback } from '@/lib/notifications'
import { enqueueWebhookJobs, processWebhookJobs } from '@/lib/webhook-delivery'
import { publicEnv } from '@/lib/public-env'
import { createHash } from 'node:crypto'
import type { Feedback, FeedbackPriority, FeedbackStatus, FeedbackType } from '@/lib/types'
import { MCP_SERVER_INFO } from './remote-mcp-spec'
import {
  PUBLIC_UPDATE_SETTINGS_COLUMNS,
  SAFE_MCP_FEEDBACK_COLUMNS,
  VALID_FEEDBACK_STATUSES,
  VALID_FEEDBACK_TYPES,
  VALID_PRIORITIES,
  assertUuid,
  escapeIlike,
  fetchProjectFeedback,
  sanitizeHttpUrl,
  scheduleBackground,
  type McpToolExecutionContext,
} from './remote-mcp-helpers'

export const FEEDBACK_MCP_TOOLS = new Set([
  'get_project_overview',
  'get_project_config',
  'check_known_issues',
  'submit_or_upvote_feedback',
  'list_feedback',
  'get_feedback_detail',
  'search_feedback',
  'triage_feedback',
  'archive_feedback',
  'publish_to_board',
])

export async function executeFeedbackMcpTool(
  toolName: string,
  { admin, ctx, projectId, rawArgs }: McpToolExecutionContext,
): Promise<unknown> {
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
          admin.from('feedback').select('id', { count: 'exact', head: true }).eq('project_id', projectId).eq('is_archived', false),
          admin.from('feedback').select('id', { count: 'exact', head: true }).eq('project_id', projectId).eq('is_archived', false).neq('status', 'closed'),
          admin.from('feedback').select('id', { count: 'exact', head: true }).eq('project_id', projectId).eq('is_archived', false).is('read_at', null),
          admin
            .from('product_updates')
            .select('id, title, summary, published_at')
            .eq('project_id', projectId)
            .eq('status', 'published')
            .eq('is_enabled', true)
            .lte('published_at', new Date().toISOString())
            .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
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
            .select(PUBLIC_UPDATE_SETTINGS_COLUMNS)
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

            if (!voteErr) {
              const importedVotesRaw = Number(
                best.item.metadata && typeof best.item.metadata === 'object' && !Array.isArray(best.item.metadata)
                  ? (best.item.metadata as Record<string, unknown>).imported_votes ?? 0
                  : 0,
              )
              const importedVotes = Number.isFinite(importedVotesRaw) && importedVotesRaw > 0 ? Math.trunc(importedVotesRaw) : 0
              const nextMrr = (best.item.customer_mrr_cents || 0) + (customer?.mrrCents || 0)
              const patchUpdates: Record<string, unknown> = {}
              if (nextMrr > (best.item.customer_mrr_cents || 0)) {
                patchUpdates.customer_mrr_cents = nextMrr
              }
              if (importedVotes > 0) {
                const { count: liveVoteCount } = await admin
                  .from('votes')
                  .select('id', { count: 'exact', head: true })
                  .eq('feedback_id', best.item.id)
                patchUpdates.vote_count = importedVotes + (liveVoteCount || 0)
              }
              if (Object.keys(patchUpdates).length > 0) {
                patchUpdates.updated_at = new Date().toISOString()
                await admin
                  .from('feedback')
                  .update(patchUpdates)
                  .eq('id', best.item.id)
              }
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
          ? Array.from(new Set(rawArgs.tags.map((t) => String(t).trim().slice(0, 32)).filter(Boolean))).slice(0, 10)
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

        if (customer || email) {
          const synced = await syncEndUserRecord(admin, {
            projectId,
            externalId: customer?.externalId || null,
            email,
            name: customer?.name || null,
            company: customer?.company || null,
            plan: customer?.plan || null,
            mrrCents: customer?.mrrCents || 0,
            mrrExplicit: Boolean(customer && customer.mrrCents > 0),
            verified: false,
          })
          await admin
            .from('feedback')
            .update({
              ...(synced.endUserId ? { end_user_id: synced.endUserId } : {}),
              customer_mrr_cents: synced.effectiveMrrCents,
              ...(customer ? { customer_plan: customer.plan, customer_company: customer.company } : {}),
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
        const compactRows = pageRows.map((row) => {
          const { telemetry, ...rest } = row as Record<string, unknown> & {
            telemetry?: { consoleErrors?: unknown[]; failedRequests?: unknown[] } | null
          }
          const consoleErrors = Array.isArray(telemetry?.consoleErrors) ? telemetry!.consoleErrors!.length : 0
          const failedRequests = Array.isArray(telemetry?.failedRequests) ? telemetry!.failedRequests!.length : 0
          return {
            ...rest,
            has_telemetry: Boolean(telemetry && (consoleErrors > 0 || failedRequests > 0)),
            telemetry_error_count: consoleErrors + failedRequests,
          }
        })
        result = {
          count: compactRows.length,
          has_more: hasMore,
          next_cursor: nextFeedbackCursor(pageRows as Array<{ id: string; created_at: string }>, hasMore),
          items: compactRows,
        }
        break
      }

      case 'get_feedback_detail': {
        const feedbackId = assertUuid(String(rawArgs.feedback_id || ''), 'feedback_id')

        const [{ data: item }, { data: notes }] = await Promise.all([
          admin.from('feedback').select(SAFE_MCP_FEEDBACK_COLUMNS).eq('id', feedbackId).eq('project_id', projectId).maybeSingle(),
          admin.from('feedback_notes').select('id, content, is_public, created_at').eq('feedback_id', feedbackId).order('created_at', { ascending: true }),
        ])
        if (!item) throw new Error('Feedback item not found in this project')

        const cleanItem = { ...(item as Record<string, unknown>) }
        if (cleanItem.telemetry && cleanItem.metadata && typeof cleanItem.metadata === 'object' && !Array.isArray(cleanItem.metadata)) {
          const metaCopy = { ...(cleanItem.metadata as Record<string, unknown>) }
          delete metaCopy.telemetry
          cleanItem.metadata = metaCopy
        }

        let linkedSignal: Record<string, unknown> | null = null
        if ((item as unknown as Feedback).signal_id) {
          const { data: sig } = await admin
            .from('feedback_signals')
            .select('id, title, status, priority, impact_score, external_issue_provider, external_issue_id, external_issue_url')
            .eq('id', (item as unknown as Feedback).signal_id!)
            .eq('project_id', projectId)
            .maybeSingle()
          linkedSignal = sig
        }

        result = { feedback: cleanItem, notes: notes || [], signal: linkedSignal }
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
          updates.tags = Array.from(
            new Set(
              rawArgs.tags
                .map((t) => String(t).trim().toLowerCase())
                .filter((t) => /^[a-z0-9][a-z0-9-]{0,31}$/.test(t)),
            ),
          ).slice(0, 10)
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

    default:
      throw new Error(`Unhandled feedback MCP tool: ${toolName}`)
  }
  return result
}
