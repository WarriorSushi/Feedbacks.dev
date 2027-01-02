import {
  clusterFeedbackDeterministic,
  computeImpactScore,
  computeTextSimilarity,
  extractKeywords,
  formatMrr,
  buildAgentFixPacket,
  sanitizeTelemetryPayload,
} from '@/lib/signals-engine'
import { publicEnv } from '@/lib/public-env'
import type { Feedback, FeedbackPriority, FeedbackSignal, FeedbackStatus, FeedbackType } from '@/lib/types'
import {
  FEEDBACK_FIX_PACKET_COLUMNS,
  FEEDBACK_SIGNAL_COLUMNS,
  VALID_FEEDBACK_STATUSES,
  VALID_FEEDBACK_TYPES,
  VALID_PRIORITIES,
  VALID_SIGNAL_STATUSES,
  assertUuid,
  escapeIlike,
  fetchProjectFeedback,
  sanitizeHttpUrl,
  type McpToolExecutionContext,
} from './remote-mcp-helpers'

export const SIGNALS_MCP_TOOLS = new Set([
  'list_top_signals',
  'update_signal',
  'get_agent_fix_packet',
  'search_public_roadmap',
  'get_feedback_status',
  'merge_into_signal',
  'get_weekly_digest',
  'list_actionable_bugs',
  'get_public_roadmap',
])

export async function executeSignalsMcpTool(
  toolName: string,
  { admin, ctx, projectId, rawArgs }: McpToolExecutionContext,
): Promise<unknown> {
  let result: unknown
  switch (toolName) {
      case 'list_top_signals': {
        const limit = Math.max(1, Math.min(30, Number(rawArgs.limit) || 10))
        const validSignalStatuses = ['open', 'planned', 'in_progress', 'shipped', 'closed']
        let persistedQuery = admin
          .from('feedback_signals')
          .select(FEEDBACK_SIGNAL_COLUMNS)
          .eq('project_id', projectId)
          .order('impact_score', { ascending: false })
        if (rawArgs.category !== undefined) {
          const c = String(rawArgs.category)
          if (!VALID_FEEDBACK_TYPES.includes(c as FeedbackType)) {
            throw new Error(`Invalid category "${c}". Expected one of: ${VALID_FEEDBACK_TYPES.join(', ')}`)
          }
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
        const rawSignalId = String(rawArgs.signal_id || '').trim()
        if (rawSignalId.startsWith('live-')) {
          throw new Error('Live cluster IDs are not yet persisted. Call merge_into_signal with feedback_ids first to create a persisted signal UUID.')
        }
        const signalId = assertUuid(rawSignalId, 'signal_id')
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
          if (rawArgs.title.trim().length < 2) {
            throw new Error('title must be at least 2 characters')
          }
          updates.title = rawArgs.title.trim().slice(0, 140)
        }
        if (typeof rawArgs.summary === 'string' && rawArgs.summary.trim()) {
          updates.summary = rawArgs.summary.trim().slice(0, 400)
        }
        if (rawArgs.external_issue_provider !== undefined) {
          const prov = rawArgs.external_issue_provider === null ? null : String(rawArgs.external_issue_provider)
          if (prov !== null && prov !== 'github' && prov !== 'linear' && prov !== 'jira') {
            throw new Error('external_issue_provider must be "github", "linear", or "jira"')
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
          .select(FEEDBACK_SIGNAL_COLUMNS)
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
            admin.from('feedback_signals').select(FEEDBACK_SIGNAL_COLUMNS).eq('id', signalId).eq('project_id', projectId).maybeSingle(),
            admin.from('feedback').select(FEEDBACK_FIX_PACKET_COLUMNS).eq('signal_id', signalId).eq('project_id', projectId).limit(20),
          ])
          signal = (sigRow as unknown as FeedbackSignal | null) || null
          items = (linked || []) as unknown as Feedback[]
        } else if (feedbackId) {
          const { data: item } = await admin
            .from('feedback')
            .select(FEEDBACK_FIX_PACKET_COLUMNS)
            .eq('id', feedbackId)
            .eq('project_id', projectId)
            .maybeSingle()
          if (item) items = [item as unknown as Feedback]
        } else {
          // Default to highest-impact unresolved bug ranked by MRR + priority + telemetry
          const { data: openBugs } = await admin
            .from('feedback')
            .select(FEEDBACK_FIX_PACKET_COLUMNS)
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

        if (items.length === 0 && !signal) throw new Error('No matching feedback or signal found to generate a fix packet')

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
            .select('slug, title, description, enabled, visibility')
            .eq('project_id', projectId)
            .maybeSingle(),
          itemsQuery.limit(150),
        ])

        const boardPublic = Boolean(board?.enabled) && board?.visibility !== 'private'
        if (!boardPublic && !ctx.scopes.includes('feedback:read') && !ctx.scopes.includes('project:read')) {
          result = {
            query: q || null,
            board_enabled: false,
            board_url: null,
            count: 0,
            roadmap_items: [],
          }
          break
        }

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
          .select('id, message, type, priority, vote_count, customer_mrr_cents')
          .eq('project_id', projectId)
          .in('id', rawIds)
        const targetFeedback = (matchedFeedback || []) as unknown as Feedback[]
        if (targetFeedback.length === 0) throw new Error('No matching feedback items found in this project')

        const now = new Date().toISOString()
        let signalId = typeof rawArgs.signal_id === 'string' && rawArgs.signal_id.trim()
          ? assertUuid(rawArgs.signal_id, 'signal_id')
          : ''

        if (signalId) {
          const { data: existingSig } = await admin
            .from('feedback_signals')
            .select('id')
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
          .select('id, priority, vote_count, customer_mrr_cents')
          .eq('project_id', projectId)
          .eq('signal_id', signalId)
          .eq('is_archived', false)

        const linkedItems = (allLinked || []) as unknown as Feedback[]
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
          .select(FEEDBACK_SIGNAL_COLUMNS)
          .single()

        result = {
          merged_count: targetFeedback.length,
          signal: updatedSignal,
        }
        break
      }

      case 'get_weekly_digest': {
        const days = Math.max(1, Math.min(30, Number(rawArgs.days) || 7))
        const nowIso = new Date().toISOString()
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
            .lte('published_at', nowIso)
            .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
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
          .select('id, signal_id, message, priority, status, url, customer_mrr_cents, vote_count, telemetry, metadata, structured_data, created_at')
          .eq('project_id', projectId)
          .eq('is_archived', false)
          .eq('type', 'bug')
          .neq('status', 'closed')
          .order('created_at', { ascending: false })
        if (minMrrUsd > 0) bugQuery = bugQuery.gte('customer_mrr_cents', Math.round(minMrrUsd * 100))

        const { data: bugRows } = await bugQuery.limit(200)
        const priorityWeight: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 }

        const bugs = ((bugRows || []) as unknown as Feedback[])
          .map((f) => {
            const metaTelemetry = f.metadata && typeof f.metadata === 'object'
              ? (f.metadata as Record<string, unknown>).telemetry
              : undefined
            const tel = f.telemetry || sanitizeTelemetryPayload(metaTelemetry)
            const consoleErrors = tel?.consoleErrors?.length || 0
            const failedRequests = tel?.failedRequests?.length || 0
            const topConsoleError = tel?.consoleErrors?.[0]
              ? `[${tel.consoleErrors[0].level}] ${tel.consoleErrors[0].message.slice(0, 140)}`
              : null
            const topFailedRequest = tel?.failedRequests?.[0]
              ? `${tel.failedRequests[0].method} ${tel.failedRequests[0].path} -> ${tel.failedRequests[0].status}`
              : null
            const hasTelemetry = consoleErrors > 0 || failedRequests > 0 || Boolean(f.structured_data?.stack_trace)
            const actionabilityScore =
              (priorityWeight[f.priority || 'medium'] || 1) * 20 +
              Math.min(40, (consoleErrors + failedRequests) * 8) +
              Math.log10((f.customer_mrr_cents || 0) / 100 + 1) * 25 +
              (f.vote_count || 0) * 3
            return {
              id: f.id,
              signal_id: f.signal_id || null,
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
              top_console_error: topConsoleError,
              top_failed_request: topFailedRequest,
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
            .select('slug, title, description, enabled, visibility')
            .eq('project_id', projectId)
            .maybeSingle(),
          itemsQuery.limit(limit),
        ])

        const boardPublic = Boolean(board?.enabled) && board?.visibility !== 'private'
        if (!boardPublic && !ctx.scopes.includes('feedback:read') && !ctx.scopes.includes('project:read')) {
          result = {
            board_enabled: false,
            board_url: null,
            count: 0,
            roadmap_items: [],
          }
          break
        }

        const list = (items || []) as Array<{ id: string; message: string; type: string | null; status: string; vote_count: number | null; created_at: string }>
        result = {
          board_enabled: Boolean(board?.enabled),
          board_url: board?.slug ? `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/p/${board.slug}` : null,
          count: list.length,
          roadmap_items: list.map((item) => ({ ...item, vote_count: item.vote_count ?? 0 })),
        }
        break
      }

    default:
      throw new Error(`Unhandled signals MCP tool: ${toolName}`)
  }
  return result
}
