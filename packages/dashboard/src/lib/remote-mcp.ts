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
  type SavedWidgetConfig,
  type WidgetCustomField,
} from '@feedbacks/shared'
import type { Feedback, FeedbackPriority, FeedbackSignal, FeedbackStatus, FeedbackType } from '@/lib/types'
import { publicEnv } from '@/lib/public-env'
import { assertCanReceiveFeedback } from '@/lib/billing'
import { insertFeedbackWithAtomicQuota } from '@/lib/atomic-quota-writes'
import { notifyProjectOwnerOfNewFeedback } from '@/lib/notifications'
import {
  MCP_PROMPTS,
  MCP_PROTOCOL_VERSION,
  MCP_RESOURCES,
  MCP_SERVER_INFO,
  MCP_TOOLS,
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
  getAuthorizedTools,
  getMcpPromptContent,
  hasAnyScope,
  type McpToolDefinition,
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
        const items = await fetchProjectFeedback(projectId, 200)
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
            total_open_feedback: items.filter((f) => f.status !== 'closed').length,
            total_feedback: items.length,
            unread_count: items.filter((f) => !f.read_at).length,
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
        }
        break
      }

      case 'check_known_issues': {
        const query = String(rawArgs.query || '').trim()
        const limit = Math.max(1, Math.min(20, Number(rawArgs.limit) || 5))
        if (!query) throw new Error('query is required')

        const items = await fetchProjectFeedback(projectId, 250)
        const scored = items
          .map((item) => ({
            item,
            score: computeTextSimilarity(query, `${item.message} ${(item.tags || []).join(' ')}`),
          }))
          .filter((entry) => entry.score >= 0.12)
          .sort((a, b) => b.score - a.score || (b.item.vote_count || 0) - (a.item.vote_count || 0))
          .slice(0, limit)

        // Fetch public team notes for matched items so the chatbot can share official workarounds/answers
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

        const type = (['bug', 'idea', 'praise', 'question'].includes(String(rawArgs.type)) ? rawArgs.type : 'idea') as FeedbackType
        const priority = (['low', 'medium', 'high', 'critical'].includes(String(rawArgs.priority)) ? rawArgs.priority : null) as FeedbackPriority | null
        const customer = sanitizeCustomerIdentify(rawArgs.customer)
        const email = customer?.email || (typeof rawArgs.email === 'string' ? rawArgs.email.trim().toLowerCase() : null)
        const upvoteIfDuplicate = rawArgs.upvote_if_duplicate !== false

        // Optional deduplication check against open items
        if (upvoteIfDuplicate) {
          const existing = await fetchProjectFeedback(projectId, 200)
          const best = existing
            .filter((item) => item.status !== 'closed')
            .map((item) => ({ item, score: computeTextSimilarity(message, item.message) }))
            .sort((a, b) => b.score - a.score)[0]

          if (best && best.score >= 0.48) {
            const nextVotes = (best.item.vote_count || 0) + 1
            const nextMrr = (best.item.customer_mrr_cents || 0) + (customer?.mrrCents || 0)
            await admin
              .from('feedback')
              .update({
                vote_count: nextVotes,
                ...(nextMrr > (best.item.customer_mrr_cents || 0) ? { customer_mrr_cents: nextMrr } : {}),
                updated_at: new Date().toISOString(),
              })
              .eq('id', best.item.id)

            result = {
              action: 'upvoted_existing',
              duplicate_similarity: best.score,
              feedback_id: best.item.id,
              existing_message: best.item.message,
              status: best.item.status,
              vote_count: nextVotes,
              mrr_attached: formatMrr(customer?.mrrCents || 0),
            }
            break
          }
        }

        const entitlement = await assertCanReceiveFeedback(ctx.project.owner_user_id)
        if (!entitlement.allowed) throw new Error(entitlement.message)

        const tags = Array.isArray(rawArgs.tags)
          ? rawArgs.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 10)
          : []

        const insertResult = await insertFeedbackWithAtomicQuota({
          admin,
          bypassQuota: false,
          recordFirstFeedback: true,
          feedback: {
            project_id: projectId,
            message: message.slice(0, 5000),
            email,
            url: typeof rawArgs.url === 'string' ? rawArgs.url.trim() : null,
            user_agent: `feedbacks-remote-mcp/${MCP_SERVER_INFO.version}`,
            type,
            priority,
            status: 'new',
            tags,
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
            agent_name: typeof rawArgs.agent_name === 'string' ? rawArgs.agent_name.trim() : ctx.keyName,
            is_public: false,
          },
        })

        if (insertResult.status !== 'created' && insertResult.status !== 'replayed') {
          throw new Error(
            insertResult.status === 'quota_reached'
              ? 'Monthly feedback quota reached for this workspace.'
              : `Could not store feedback (${insertResult.status}).`,
          )
        }

        const createdFeedbackId = insertResult.feedbackId

        // Best-effort attach additive MRR/customer columns if migration 067 is present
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

        const { data: createdRow } = await admin
          .from('feedback')
          .select('*')
          .eq('id', createdFeedbackId)
          .maybeSingle()

        if (createdRow) {
          void notifyProjectOwnerOfNewFeedback(ctx.project, createdRow as Feedback)
        }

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
        let query = admin
          .from('feedback')
          .select('id, message, type, status, priority, rating, email, url, tags, vote_count, agent_name, read_at, created_at, customer_mrr_cents, customer_plan, customer_company, telemetry')
          .eq('project_id', projectId)
          .eq('is_archived', false)
          .order('created_at', { ascending: false })
          .limit(limit)

        if (rawArgs.status) query = query.eq('status', String(rawArgs.status))
        if (rawArgs.type) query = query.eq('type', String(rawArgs.type))
        if (rawArgs.priority) query = query.eq('priority', String(rawArgs.priority))
        if (rawArgs.search) query = query.ilike('message', `%${String(rawArgs.search).trim()}%`)

        const res = await query
        let rows = (res.data || []) as Array<Record<string, unknown>>
        if (res.error) {
          // Fallback without migration 067 columns
          let fbQuery = admin
            .from('feedback')
            .select('id, message, type, status, priority, rating, email, url, tags, vote_count, agent_name, read_at, created_at')
            .eq('project_id', projectId)
            .eq('is_archived', false)
            .order('created_at', { ascending: false })
            .limit(limit)
          if (rawArgs.status) fbQuery = fbQuery.eq('status', String(rawArgs.status))
          if (rawArgs.type) fbQuery = fbQuery.eq('type', String(rawArgs.type))
          if (rawArgs.priority) fbQuery = fbQuery.eq('priority', String(rawArgs.priority))
          if (rawArgs.search) fbQuery = fbQuery.ilike('message', `%${String(rawArgs.search).trim()}%`)
          const fbRes = await fbQuery
          rows = (fbRes.data || []) as Array<Record<string, unknown>>
        }

        const minMrrUsd = Number(rawArgs.min_mrr_usd) || 0
        if (minMrrUsd > 0) {
          rows = rows.filter((r) => Number(r.customer_mrr_cents || 0) >= minMrrUsd * 100)
        }

        result = { count: rows.length, items: rows }
        break
      }

      case 'get_feedback_detail': {
        const feedbackId = String(rawArgs.feedback_id || '').trim()
        if (!feedbackId) throw new Error('feedback_id is required')

        const [{ data: item }, { data: notes }] = await Promise.all([
          admin.from('feedback').select('*').eq('id', feedbackId).eq('project_id', projectId).maybeSingle(),
          admin.from('feedback_notes').select('id, content, is_public, created_at').eq('feedback_id', feedbackId).order('created_at', { ascending: true }),
        ])
        if (!item) throw new Error('Feedback item not found in this project')
        result = { feedback: item, notes: notes || [] }
        break
      }

      case 'search_feedback': {
        const q = String(rawArgs.query || '').trim()
        if (!q) throw new Error('query is required')
        const limit = Math.max(1, Math.min(50, Number(rawArgs.limit) || 15))
        let query = admin
          .from('feedback')
          .select('id, message, type, status, priority, vote_count, tags, email, created_at')
          .eq('project_id', projectId)
          .eq('is_archived', false)
          .ilike('message', `%${q}%`)
          .order('created_at', { ascending: false })
          .limit(limit)
        if (rawArgs.type) query = query.eq('type', String(rawArgs.type))
        if (rawArgs.status) query = query.eq('status', String(rawArgs.status))
        const { data } = await query
        result = { query: q, count: (data || []).length, items: data || [] }
        break
      }

      case 'triage_feedback': {
        const feedbackId = String(rawArgs.feedback_id || '').trim()
        if (!feedbackId) throw new Error('feedback_id is required')

        const updates: Record<string, unknown> = { updated_at: new Date().toISOString() }
        if (rawArgs.status && ['new', 'reviewed', 'planned', 'in_progress', 'closed'].includes(String(rawArgs.status))) {
          updates.status = rawArgs.status as FeedbackStatus
          if (rawArgs.status === 'closed') updates.resolved_at = new Date().toISOString()
        }
        if (rawArgs.priority && ['low', 'medium', 'high', 'critical'].includes(String(rawArgs.priority))) {
          updates.priority = rawArgs.priority as FeedbackPriority
        }
        if (Array.isArray(rawArgs.tags)) {
          updates.tags = rawArgs.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 10)
        }

        const { data: updated, error } = await admin
          .from('feedback')
          .update(updates)
          .eq('id', feedbackId)
          .eq('project_id', projectId)
          .select('id, status, priority, tags, updated_at')
          .maybeSingle()

        if (error || !updated) throw new Error('Feedback item not found or update failed')

        if (typeof rawArgs.note === 'string' && rawArgs.note.trim()) {
          await admin.from('feedback_notes').insert({
            feedback_id: feedbackId,
            user_id: ctx.project.owner_user_id,
            content: rawArgs.note.trim().slice(0, 2000),
            is_public: rawArgs.is_public_reply === true,
          })
        }

        result = { updated }
        break
      }

      case 'list_top_signals': {
        const limit = Math.max(1, Math.min(30, Number(rawArgs.limit) || 10))
        // Check persisted feedback_signals first; fall back to live deterministic clustering
        const { data: persisted } = await admin
          .from('feedback_signals')
          .select('*')
          .eq('project_id', projectId)
          .order('impact_score', { ascending: false })
          .limit(limit)

        if (persisted && persisted.length > 0) {
          let filtered = persisted as FeedbackSignal[]
          if (rawArgs.category) filtered = filtered.filter((s) => s.category === rawArgs.category)
          if (rawArgs.status) filtered = filtered.filter((s) => s.status === rawArgs.status)
          result = { source: 'persisted_signals', count: filtered.length, signals: filtered }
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

      case 'get_agent_fix_packet': {
        const feedbackId = typeof rawArgs.feedback_id === 'string' ? rawArgs.feedback_id.trim() : ''
        const signalId = typeof rawArgs.signal_id === 'string' ? rawArgs.signal_id.trim() : ''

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
          // Default to highest-priority unresolved bug/item
          const all = await fetchProjectFeedback(projectId, 100)
          const topBug = all.find((f) => f.status !== 'closed' && f.type === 'bug') || all.find((f) => f.status !== 'closed')
          if (topBug) items = [topBug]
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
        const [{ data: board }, { data: items }] = await Promise.all([
          admin
            .from('public_board_settings')
            .select('slug, title, description, enabled')
            .eq('project_id', projectId)
            .maybeSingle(),
          admin
            .from('feedback')
            .select('id, message, type, status, vote_count, created_at')
            .eq('project_id', projectId)
            .eq('is_public', true)
            .eq('is_archived', false)
            .order('vote_count', { ascending: false })
            .limit(150),
        ])

        let list = (items || []) as Array<{ id: string; message: string; type: string | null; status: string; vote_count: number; created_at: string }>
        if (rawArgs.status) list = list.filter((i) => i.status === rawArgs.status)
        if (rawArgs.type) list = list.filter((i) => i.type === rawArgs.type)

        const ranked = q
          ? list
              .map((item) => ({ ...item, similarity: computeTextSimilarity(q, item.message) }))
              .filter((item) => item.similarity >= 0.1)
              .sort((a, b) => b.similarity - a.similarity || (b.vote_count || 0) - (a.vote_count || 0))
              .slice(0, limit)
          : list.slice(0, limit).map((item) => ({ ...item, similarity: 1 }))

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
        const feedbackId = typeof rawArgs.feedback_id === 'string' ? rawArgs.feedback_id.trim() : ''
        const email = typeof rawArgs.email === 'string' ? rawArgs.email.trim().toLowerCase() : ''
        const limit = Math.max(1, Math.min(20, Number(rawArgs.limit) || 5))
        if (!feedbackId && !email) throw new Error('Provide either feedback_id or email')

        let rows: Array<Record<string, unknown>> = []
        if (feedbackId) {
          const { data } = await admin
            .from('feedback')
            .select('id, message, type, status, priority, vote_count, signal_id, resolved_at, created_at, updated_at')
            .eq('id', feedbackId)
            .eq('project_id', projectId)
            .maybeSingle()
          if (data) rows = [data as Record<string, unknown>]
        } else {
          const { data } = await admin
            .from('feedback')
            .select('id, message, type, status, priority, vote_count, signal_id, resolved_at, created_at, updated_at')
            .eq('project_id', projectId)
            .ilike('email', email)
            .eq('is_archived', false)
            .order('created_at', { ascending: false })
            .limit(limit)
          rows = (data || []) as Array<Record<string, unknown>>
        }

        const ids = rows.map((r) => String(r.id))
        const { data: publicNotes } = ids.length > 0
          ? await admin
              .from('feedback_notes')
              .select('feedback_id, content, created_at')
              .in('feedback_id', ids)
              .eq('is_public', true)
              .order('created_at', { ascending: false })
          : { data: [] }

        const repliesById = new Map<string, Array<{ content: string; created_at: string }>>()
        for (const n of (publicNotes || []) as Array<{ feedback_id: string; content: string; created_at: string }>) {
          const list = repliesById.get(n.feedback_id) || []
          list.push({ content: n.content, created_at: n.created_at })
          repliesById.set(n.feedback_id, list)
        }

        result = {
          found: rows.length > 0,
          count: rows.length,
          items: rows.map((r) => ({
            ...r,
            official_replies: repliesById.get(String(r.id)) || [],
          })),
        }
        break
      }

      case 'merge_into_signal': {
        const rawIds = Array.isArray(rawArgs.feedback_ids)
          ? rawArgs.feedback_ids.map((v) => String(v).trim()).filter(Boolean)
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
        let signalId = typeof rawArgs.signal_id === 'string' ? rawArgs.signal_id.trim() : ''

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
          const category = (['bug', 'idea', 'praise', 'question'].includes(String(rawArgs.category))
            ? rawArgs.category
            : targetFeedback[0].type || 'idea') as FeedbackType
          const priority = (['low', 'medium', 'high', 'critical'].includes(String(rawArgs.priority))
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
            .select('id, title, published_at')
            .eq('project_id', projectId)
            .eq('status', 'published')
            .eq('is_visible', true)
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

        const items = await fetchProjectFeedback(projectId, 250)
        const priorityWeight: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 }

        const bugs = items
          .filter((f) => f.status !== 'closed' && f.type === 'bug')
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
          .filter((b) => (!requireTelemetry || b.has_telemetry) && b.mrr_cents >= minMrrUsd * 100)
          .sort((a, b) => b.actionability_score - a.actionability_score)
          .slice(0, limit)

        result = { count: bugs.length, bugs }
        break
      }

      case 'get_public_roadmap': {
        const limit = Math.max(1, Math.min(50, Number(rawArgs.limit) || 20))
        const [{ data: board }, { data: items }] = await Promise.all([
          admin
            .from('public_board_settings')
            .select('slug, title, description, enabled')
            .eq('project_id', projectId)
            .maybeSingle(),
          admin
            .from('feedback')
            .select('id, message, type, status, vote_count, created_at')
            .eq('project_id', projectId)
            .eq('is_public', true)
            .eq('is_archived', false)
            .order('vote_count', { ascending: false })
            .limit(limit),
        ])

        let list = (items || []) as Array<{ id: string; message: string; type: string; status: string; vote_count: number; created_at: string }>
        if (rawArgs.status) list = list.filter((i) => i.status === rawArgs.status)

        result = {
          board_enabled: Boolean(board?.enabled),
          board_url: board?.slug ? `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/p/${board.slug}` : null,
          count: list.length,
          roadmap_items: list,
        }
        break
      }

      case 'get_recent_releases': {
        const limit = Math.max(1, Math.min(20, Number(rawArgs.limit) || 10))
        const { data: updates } = await admin
          .from('product_updates')
          .select('id, title, body, published_at, ctas')
          .eq('project_id', projectId)
          .eq('status', 'published')
          .eq('is_visible', true)
          .order('published_at', { ascending: false })
          .limit(limit)

        result = { count: (updates || []).length, releases: updates || [] }
        break
      }

      case 'draft_release_note': {
        const title = String(rawArgs.title || '').trim()
        const body = String(rawArgs.body || '').trim()
        if (!title || !body) throw new Error('title and body are required')

        const now = new Date().toISOString()
        const ctas = rawArgs.cta_label && rawArgs.cta_url
          ? [{ label: String(rawArgs.cta_label).slice(0, 60), url: String(rawArgs.cta_url) }]
          : []

        const { data: draft, error } = await admin
          .from('product_updates')
          .insert({
            project_id: projectId,
            title: title.slice(0, 140),
            body: body.slice(0, 4000),
            status: 'draft',
            is_visible: true,
            ctas,
            created_at: now,
            updated_at: now,
          })
          .select('id, title, status, created_at')
          .single()

        if (error || !draft) throw new Error('Failed to create release note draft')
        result = { draft, next_step: 'Review and publish from the Updates tab or call publish_release_note.' }
        break
      }

      case 'publish_release_note': {
        const updateId = typeof rawArgs.update_id === 'string' ? rawArgs.update_id.trim() : ''
        const now = new Date().toISOString()

        if (updateId) {
          const { data: published, error } = await admin
            .from('product_updates')
            .update({
              status: 'published',
              published_at: now,
              is_visible: true,
              updated_at: now,
            })
            .eq('id', updateId)
            .eq('project_id', projectId)
            .select('id, title, status, published_at, is_visible')
            .maybeSingle()

          if (error || !published) throw new Error('Release note draft not found or could not be published')
          result = { published: true, release_note: published }
        } else {
          const title = String(rawArgs.title || '').trim()
          const body = String(rawArgs.body || '').trim()
          if (!title || !body) throw new Error('Provide either update_id or both title and body')
          const ctas = rawArgs.cta_label && rawArgs.cta_url
            ? [{ label: String(rawArgs.cta_label).slice(0, 60), url: String(rawArgs.cta_url) }]
            : []

          const { data: published, error } = await admin
            .from('product_updates')
            .insert({
              project_id: projectId,
              title: title.slice(0, 140),
              body: body.slice(0, 4000),
              status: 'published',
              published_at: now,
              is_visible: true,
              ctas,
              created_at: now,
              updated_at: now,
            })
            .select('id, title, status, published_at, is_visible')
            .single()

          if (error || !published) throw new Error('Failed to publish release note')
          result = { published: true, release_note: published }
        }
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
        const snippets = generateInstallSnippets({ projectKey: publishableKey, appOrigin })
        result = {
          project_id: projectId,
          project_name: ctx.project.name,
          publishable_key: publishableKey,
          widget_script_url: `${appOrigin}/widget/latest.js`,
          remote_mcp_url: `${appOrigin}/api/mcp`,
          mobile_rest_endpoint: `${appOrigin}/api/feedback`,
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
        const template = typeof rawArgs.template_id === 'string' ? getFormTemplate(rawArgs.template_id) : undefined
        const currentConfig = (ctx.project.settings?.widget_config || {}) as SavedWidgetConfig
        const patch: SavedWidgetConfig = {
          ...currentConfig,
          ...(template ? template.config : {}),
          ...(typeof rawArgs.style_preset === 'string' ? { stylePreset: rawArgs.style_preset as SavedWidgetConfig['stylePreset'] } : {}),
          ...(typeof rawArgs.button_style === 'string' ? { buttonStyle: rawArgs.button_style as SavedWidgetConfig['buttonStyle'] } : {}),
          ...(typeof rawArgs.header_art === 'string' ? { headerArt: rawArgs.header_art as SavedWidgetConfig['headerArt'] } : {}),
          ...(typeof rawArgs.header_art_url === 'string' ? { headerArtUrl: rawArgs.header_art_url } : {}),
          ...(typeof rawArgs.primary_color === 'string' ? { primaryColor: rawArgs.primary_color } : {}),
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
        const feedbackId = typeof rawArgs.feedback_id === 'string' ? rawArgs.feedback_id.trim() : ''
        const signalId = typeof rawArgs.signal_id === 'string' ? rawArgs.signal_id.trim() : ''
        const releaseSummary = String(rawArgs.release_summary || '').trim()
        if (!releaseSummary) throw new Error('release_summary is required')
        if (!feedbackId && !signalId) throw new Error('Provide either feedback_id or signal_id')

        const loopResult = await closeFeedbackLoop({
          admin,
          project: ctx.project,
          signalId: signalId || null,
          feedbackIds: feedbackId ? [feedbackId] : undefined,
          releaseSummary,
          draftReleaseNote: rawArgs.draft_release_note !== false,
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
