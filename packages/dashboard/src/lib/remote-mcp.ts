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
import { getProjectPublishableKey } from '@/lib/project-api-keys'
import { generateInstallSnippets } from '@feedbacks/shared'
import type { Feedback, FeedbackPriority, FeedbackSignal, FeedbackStatus, FeedbackType, ProjectApiScope } from '@/lib/types'
import { publicEnv } from '@/lib/public-env'
import { assertCanReceiveFeedback } from '@/lib/billing'
import { insertFeedbackWithAtomicQuota } from '@/lib/atomic-quota-writes'
import { notifyProjectOwnerOfNewFeedback } from '@/lib/notifications'

export const MCP_PROTOCOL_VERSION = '2025-03-26'
export const MCP_SERVER_INFO = {
  name: 'feedbacks.dev',
  version: '2.1.0',
}

export interface McpToolDefinition {
  name: string
  description: string
  requiredScopes: ProjectApiScope[] // ANY of these scopes authorizes the tool
  inputSchema: Record<string, unknown>
}

export const MCP_TOOLS: readonly McpToolDefinition[] = [
  {
    name: 'get_project_overview',
    description: 'Get project overview, total/unread feedback counts, average rating, top MRR signals, and recent release notes.',
    requiredScopes: ['project:read', 'feedback:read', 'analytics:read'],
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'check_known_issues',
    description: 'Chatbot-first lookup: given a user question or bug description, find matching open bugs, planned/in-progress features, workarounds, and public team replies before escalating.',
    requiredScopes: ['feedback:read', 'board:read', 'signals:read'],
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'The user problem, bug symptom, or feature question' },
        limit: { type: 'number', minimum: 1, maximum: 20, default: 5 },
      },
      required: ['query'],
    },
  },
  {
    name: 'submit_or_upvote_feedback',
    description: 'Submit new user feedback or automatically deduplicate & upvote an existing matching request, attaching customer plan/MRR and agent context.',
    requiredScopes: ['feedback:write'],
    inputSchema: {
      type: 'object',
      properties: {
        message: { type: 'string', description: 'Feedback description or bug report' },
        type: { type: 'string', enum: ['bug', 'idea', 'praise', 'question'], default: 'idea' },
        priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
        email: { type: 'string', description: 'End user email' },
        url: { type: 'string', description: 'Page URL where the feedback occurred' },
        agent_name: { type: 'string', description: 'Calling chatbot or agent identifier' },
        customer: {
          type: 'object',
          description: 'Optional customer identity for MRR-weighted prioritization',
          properties: {
            userId: { type: 'string' },
            email: { type: 'string' },
            name: { type: 'string' },
            company: { type: 'string' },
            plan: { type: 'string' },
            mrr: { type: 'number', description: 'Monthly recurring revenue in USD' },
          },
        },
        upvote_if_duplicate: {
          type: 'boolean',
          default: true,
          description: 'If a strong open duplicate exists, attach context and increment votes instead of creating a duplicate',
        },
        tags: { type: 'array', items: { type: 'string' } },
      },
      required: ['message'],
    },
  },
  {
    name: 'list_feedback',
    description: 'List project feedback with filters for status, type, priority, minimum customer MRR, and keyword search.',
    requiredScopes: ['feedback:read'],
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['new', 'reviewed', 'planned', 'in_progress', 'closed'] },
        type: { type: 'string', enum: ['bug', 'idea', 'praise', 'question'] },
        priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
        min_mrr_usd: { type: 'number', minimum: 0 },
        search: { type: 'string' },
        limit: { type: 'number', minimum: 1, maximum: 50, default: 20 },
      },
    },
  },
  {
    name: 'get_feedback_detail',
    description: 'Fetch complete feedback details including captured browser telemetry (console errors, failed API requests, breadcrumbs), customer MRR/plan, and team notes.',
    requiredScopes: ['feedback:read'],
    inputSchema: {
      type: 'object',
      properties: {
        feedback_id: { type: 'string', description: 'UUID of the feedback item' },
      },
      required: ['feedback_id'],
    },
  },
  {
    name: 'search_feedback',
    description: 'Search feedback messages, customer companies, and tags by keyword.',
    requiredScopes: ['feedback:read'],
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keyword or phrase to search' },
        type: { type: 'string', enum: ['bug', 'idea', 'praise', 'question'] },
        status: { type: 'string', enum: ['new', 'reviewed', 'planned', 'in_progress', 'closed'] },
        limit: { type: 'number', minimum: 1, maximum: 50, default: 15 },
      },
      required: ['query'],
    },
  },
  {
    name: 'triage_feedback',
    description: 'Update status, priority, tags, or add an internal note / public team reply to a feedback item.',
    requiredScopes: ['feedback:write'],
    inputSchema: {
      type: 'object',
      properties: {
        feedback_id: { type: 'string' },
        status: { type: 'string', enum: ['new', 'reviewed', 'planned', 'in_progress', 'closed'] },
        priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
        tags: { type: 'array', items: { type: 'string' } },
        note: { type: 'string', description: 'Optional note or public reply to attach' },
        is_public_reply: { type: 'boolean', default: false },
      },
      required: ['feedback_id'],
    },
  },
  {
    name: 'list_top_signals',
    description: 'Return clustered product signals (themes & grouped issues) ranked by revenue-weighted Impact Score and MRR.',
    requiredScopes: ['signals:read', 'feedback:read'],
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string', enum: ['bug', 'idea', 'praise', 'question'] },
        status: { type: 'string', enum: ['open', 'planned', 'in_progress', 'shipped', 'closed'] },
        limit: { type: 'number', minimum: 1, maximum: 30, default: 10 },
      },
    },
  },
  {
    name: 'get_agent_fix_packet',
    description: 'Generate an executable engineering fix spec (Markdown + structured JSON) for a feedback ID or signal ID, combining user quotes, MRR weight, console errors, failed API requests, and reproduction steps for Claude Code / Cursor / Codex.',
    requiredScopes: ['agent:specs', 'feedback:read'],
    inputSchema: {
      type: 'object',
      properties: {
        feedback_id: { type: 'string', description: 'Specific feedback UUID' },
        signal_id: { type: 'string', description: 'Signal cluster UUID (aggregates all linked feedback items)' },
      },
    },
  },
  {
    name: 'get_public_roadmap',
    description: 'Read the project public voting board (planned, in-progress, and shipped requests sorted by votes).',
    requiredScopes: ['board:read', 'feedback:read'],
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['new', 'reviewed', 'planned', 'in_progress', 'closed'] },
        limit: { type: 'number', minimum: 1, maximum: 50, default: 20 },
      },
    },
  },
  {
    name: 'get_recent_releases',
    description: 'Get recently published product updates / What’s New release notes so chatbots can inform users what already shipped.',
    requiredScopes: ['updates:read', 'project:read', 'board:read'],
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number', minimum: 1, maximum: 20, default: 10 },
      },
    },
  },
  {
    name: 'draft_release_note',
    description: 'Create a draft What’s New release note for the project (optionally grounded in shipped feedback/signal IDs).',
    requiredScopes: ['updates:write'],
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Release note headline' },
        body: { type: 'string', description: 'Concise release note summary' },
        cta_label: { type: 'string' },
        cta_url: { type: 'string' },
      },
      required: ['title', 'body'],
    },
  },
  {
    name: 'get_analytics_summary',
    description: 'Get feedback velocity (7d/30d), type/status breakdown, average rating, total MRR impacted, and unresolved critical bugs.',
    requiredScopes: ['analytics:read', 'project:read', 'feedback:read'],
    inputSchema: {
      type: 'object',
      properties: {
        days: { type: 'number', minimum: 1, maximum: 90, default: 30 },
      },
    },
  },
  {
    name: 'get_project_setup_packet',
    description: 'Fetch exact widget embed snippet, Feedbacks.identify() MRR snippet, and hosted verification URL for this project.',
    requiredScopes: ['setup:read', 'project:read'],
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'mark_shipped_and_notify',
    description: 'Close the feedback loop: mark a feedback item or signal cluster as shipped/closed, record resolved_at, and add an official public team reply.',
    requiredScopes: ['feedback:write'],
    inputSchema: {
      type: 'object',
      properties: {
        feedback_id: { type: 'string' },
        signal_id: { type: 'string' },
        release_summary: { type: 'string', description: 'Public closing message explaining what shipped' },
      },
      required: ['release_summary'],
    },
  },
] as const

export const MCP_RESOURCES = [
  {
    uri: 'feedbacks://project/overview',
    name: 'Project Overview & Metrics',
    description: 'Live summary of project feedback counts, MRR impact, and recent activity',
    mimeType: 'application/json',
  },
  {
    uri: 'feedbacks://signals/top',
    name: 'Top Revenue-Weighted Signals',
    description: 'Top clustered customer requests and bugs ranked by MRR and vote impact',
    mimeType: 'application/json',
  },
  {
    uri: 'feedbacks://roadmap/public',
    name: 'Public Feature Roadmap',
    description: 'Current public voting board items sorted by votes',
    mimeType: 'application/json',
  },
  {
    uri: 'feedbacks://releases/recent',
    name: 'Recent Product Releases',
    description: 'Published What’s New changelog items',
    mimeType: 'application/json',
  },
] as const

export const MCP_PROMPTS = [
  {
    name: 'triage_inbox',
    description: 'Review new incoming feedback, highlight high-MRR issues, and suggest priorities and tags.',
    arguments: [{ name: 'focus', description: 'Optional area like bugs, billing, or onboarding', required: false }],
  },
  {
    name: 'weekly_product_brief',
    description: 'Generate an executive weekly product brief grounded in MRR-weighted signals and shipped updates.',
    arguments: [],
  },
  {
    name: 'fix_top_bug',
    description: 'Fetch the highest-impact unresolved bug with captured telemetry and draft an implementation plan.',
    arguments: [],
  },
] as const

function hasAnyScope(granted: ProjectApiScope[], required: readonly ProjectApiScope[]): boolean {
  return required.some((scope) => granted.includes(scope))
}

export function getAuthorizedTools(grantedScopes: ProjectApiScope[]) {
  return MCP_TOOLS.filter((tool) => hasAnyScope(grantedScopes, tool.requiredScopes))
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
        result = { draft, next_step: 'Review and publish from the Updates tab in feedbacks.dev.' }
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
          snippets,
          identify_example: `window.Feedbacks?.identify({ userId: user.id, email: user.email, company: org.name, plan: org.plan, mrr: org.mrrDollars });`,
        }
        break
      }

      case 'mark_shipped_and_notify': {
        const feedbackId = typeof rawArgs.feedback_id === 'string' ? rawArgs.feedback_id.trim() : ''
        const signalId = typeof rawArgs.signal_id === 'string' ? rawArgs.signal_id.trim() : ''
        const releaseSummary = String(rawArgs.release_summary || '').trim()
        if (!releaseSummary) throw new Error('release_summary is required')
        if (!feedbackId && !signalId) throw new Error('Provide either feedback_id or signal_id')

        const now = new Date().toISOString()
        const closedIds: string[] = []

        if (signalId) {
          await admin
            .from('feedback_signals')
            .update({ status: 'shipped', shipped_at: now, updated_at: now })
            .eq('id', signalId)
            .eq('project_id', projectId)

          const { data: linked } = await admin
            .from('feedback')
            .update({ status: 'closed', resolved_at: now, updated_at: now })
            .eq('signal_id', signalId)
            .eq('project_id', projectId)
            .select('id')
          for (const row of (linked || []) as Array<{ id: string }>) closedIds.push(row.id)
        } else if (feedbackId) {
          const { data: updated } = await admin
            .from('feedback')
            .update({ status: 'closed', resolved_at: now, updated_at: now })
            .eq('id', feedbackId)
            .eq('project_id', projectId)
            .select('id')
            .maybeSingle()
          if (updated?.id) closedIds.push(updated.id)
        }

        if (closedIds.length === 0) throw new Error('No matching feedback items found to mark shipped')

        // Post official public team reply on the primary item
        await admin.from('feedback_notes').insert({
          feedback_id: closedIds[0],
          user_id: ctx.project.owner_user_id,
          content: `Shipped: ${releaseSummary.slice(0, 1800)}`,
          is_public: true,
        })

        result = {
          shipped: true,
          closed_feedback_count: closedIds.length,
          closed_feedback_ids: closedIds,
          public_reply_posted: true,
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
  return {
    uri,
    mimeType: 'application/json',
    text: res.content[0]?.text || '{}',
  }
}

export function getMcpPromptContent(name: string, args: Record<string, string> = {}) {
  switch (name) {
    case 'triage_inbox':
      return {
        description: 'Triage new incoming feedback with MRR prioritization',
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Use list_feedback (status: "new") and list_top_signals to review incoming feedback${args.focus ? ` focused on "${args.focus}"` : ''}. Group duplicates, highlight any paying/high-MRR customers, and propose concrete priority & tag updates.`,
            },
          },
        ],
      }
    case 'weekly_product_brief':
      return {
        description: 'Executive weekly product brief',
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: 'Call get_analytics_summary (days: 7), list_top_signals, and get_recent_releases. Produce a crisp 1-page product brief: 1) Top 3 revenue-impacting user requests, 2) Critical unresolved bugs, 3) What shipped this week, 4) Recommended sprint focus.',
            },
          },
        ],
      }
    case 'fix_top_bug':
      return {
        description: 'Generate an implementation plan for the highest-impact bug',
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: 'Call list_top_signals (category: "bug") then get_agent_fix_packet on the highest-impact unresolved bug. Summarize root cause clues from the captured console errors & failed requests and lay out a step-by-step fix plan.',
            },
          },
        ],
      }
    default:
      throw new Error(`Unknown prompt: ${name}`)
  }
}

export { computeImpactScore }
