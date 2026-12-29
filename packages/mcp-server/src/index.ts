#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import {
  submitFeedbackParams,
  listFeedbackParams,
  updateFeedbackStatusParams,
  searchFeedbackParams,
  setupPacketParams,
  submitTestFeedbackParams,
  verifyWidgetInstallParams,
} from './tools.js'

function readCliOption(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`)
  if (index === -1) return undefined
  const value = process.argv[index + 1]
  return value && !value.startsWith('--') ? value : undefined
}

const API_KEY = readCliOption('api-key') ?? process.env.FEEDBACKS_API_KEY
const API_URL = (readCliOption('api-url') ?? process.env.FEEDBACKS_API_URL ?? 'https://app.feedbacks.dev').replace(/\/$/, '')

if (!API_KEY) {
  console.error('FEEDBACKS_API_KEY environment variable or --api-key is required')
  process.exit(1)
}

async function apiRequest(path: string, options: RequestInit = {}): Promise<unknown> {
  const url = `${API_URL}/api/v1${path}`
  const res = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(15_000),
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': API_KEY!,
      ...options.headers,
    },
  })

  const rawText = await res.text()
  let data: Record<string, unknown> = {}
  try {
    data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {}
  } catch {
    if (!res.ok) throw new Error(`API error (${res.status}): ${rawText.slice(0, 200) || res.statusText}`)
    return { raw: rawText }
  }
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `API error: ${res.status}`)
  }
  return data
}

async function remoteMcpCall(
  toolName: string,
  args: Record<string, unknown> = {},
): Promise<{ content: Array<{ type: 'text'; text: string }>; isError?: boolean }> {
  const res = await fetch(`${API_URL}/api/mcp`, {
    method: 'POST',
    signal: AbortSignal.timeout(20_000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${API_KEY!}`,
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: { name: toolName, arguments: args },
    }),
  })
  const rawText = await res.text()
  let payload: {
    result?: { content?: Array<{ text?: string }>; isError?: boolean }
    error?: { message?: string }
  } = {}
  try {
    payload = rawText ? (JSON.parse(rawText) as typeof payload) : {}
  } catch {
    return {
      isError: true,
      content: [{ type: 'text' as const, text: JSON.stringify({ error: `Remote MCP error (${res.status}): ${rawText.slice(0, 200) || res.statusText}` }) }],
    }
  }
  if (!res.ok || payload.error) {
    return {
      isError: true,
      content: [{ type: 'text' as const, text: JSON.stringify({ error: payload.error?.message ?? `Remote MCP error: ${res.status}` }) }],
    }
  }
  return {
    isError: Boolean(payload.result?.isError),
    content: [{ type: 'text' as const, text: payload.result?.content?.[0]?.text ?? JSON.stringify(payload.result ?? {}, null, 2) }],
  }
}

const server = new McpServer({
  name: 'feedbacks.dev',
  version: '2.2.0',
})

async function safeRestCall(fn: () => Promise<unknown>) {
  try {
    const result = await fn()
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  } catch (error) {
    return {
      isError: true,
      content: [{ type: 'text' as const, text: error instanceof Error ? error.message : 'Request failed' }],
    }
  }
}

let cachedProjectId: string | null = null

async function getProjectId(): Promise<string> {
  if (cachedProjectId) return cachedProjectId
  const projectRes = (await apiRequest('/projects')) as { data: { id: string }[] }
  const projectId = projectRes.data?.[0]?.id
  if (!projectId) throw new Error('No project found for this API key')
  cachedProjectId = projectId
  return projectId
}

server.tool('list_projects', 'List projects available to this API key', {}, async () =>
  safeRestCall(() => apiRequest('/projects')),
)

server.tool(
  'get_project_setup_packet',
  'Get exact widget install snippets, endpoints, and verification steps for the project',
  setupPacketParams.shape,
  async (params) => {
    if (!params.project_id) {
      return remoteMcpCall('get_project_setup_packet', {})
    }
    return safeRestCall(() => apiRequest(`/projects/${params.project_id}/setup-packet`))
  },
)

server.tool(
  'verify_widget_install',
  'Check whether a page appears to include the feedbacks.dev widget and whether the project has received feedback',
  verifyWidgetInstallParams.shape,
  async (params) => {
    const projectId = params.project_id || (await getProjectId())
    const [packet, stats] = await Promise.all([
      apiRequest(`/projects/${projectId}/setup-packet`) as Promise<{
        project: { publicKey: string }
        widget: { scriptUrl: string; endpoint: string; expectedResult: string }
        verification: { url: string }
      }>,
      apiRequest(`/projects/${projectId}`) as Promise<{
        stats?: { totalFeedback?: number; newFeedback?: number }
      }>,
    ])

    let pageCheck: Record<string, unknown> | null = null
    if (params.page_url) {
      try {
        const response = await fetch(params.page_url, { signal: AbortSignal.timeout(10_000) })
        const html = await response.text()
        pageCheck = {
          url: params.page_url,
          reachable: response.ok,
          status: response.status,
          containsWidgetScript:
            html.includes(packet.widget.scriptUrl) ||
            html.includes('/widget/latest.js') ||
            html.includes('/widget/v2.js'),
          containsProjectKey: html.includes(packet.project.publicKey),
          containsFeedbackEndpoint: html.includes(packet.widget.endpoint),
        }
      } catch (error) {
        pageCheck = {
          url: params.page_url,
          reachable: false,
          error: error instanceof Error ? error.message : 'Failed to fetch page',
        }
      }
    }

    return {
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(
            {
              projectId,
              expectedWidgetResult: packet.widget.expectedResult,
              hostedVerificationUrl: packet.verification.url,
              inbox: {
                totalFeedback: stats.stats?.totalFeedback ?? 0,
                newFeedback: stats.stats?.newFeedback ?? 0,
                hasReceivedFeedback: (stats.stats?.totalFeedback ?? 0) > 0,
              },
              pageCheck,
            },
            null,
            2,
          ),
        },
      ],
    }
  },
)

server.tool(
  'submit_test_feedback',
  'Submit a test feedback item to verify the project inbox receives agent/API submissions',
  submitTestFeedbackParams.shape,
  async (params) => {
    const result = await apiRequest('/feedback', {
      method: 'POST',
      body: JSON.stringify({
        message: params.message,
        type: 'question',
        priority: 'low',
        url: params.url,
        agent_name: 'feedbacks-mcp',
        structured_data: { verification: true, source: 'submit_test_feedback' },
      }),
    })
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  },
)

server.tool(
  'submit_feedback',
  'Submit a bug report, feature request, or other feedback',
  submitFeedbackParams.shape,
  async (params) => {
    const result = await apiRequest('/feedback', {
      method: 'POST',
      body: JSON.stringify(params),
    })
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  },
)

server.tool('list_feedback', 'List recent feedback for the project', listFeedbackParams.shape, async (params) => {
  const qs = new URLSearchParams()
  if (params.status) qs.set('status', params.status)
  if (params.type) qs.set('type', params.type)
  if (params.search) qs.set('search', params.search)
  qs.set('limit', String(params.limit))
  qs.set('page', String(params.page))

  const result = await apiRequest(`/feedback?${qs.toString()}`)
  return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
})

server.tool(
  'update_feedback_status',
  'Update the status, priority, or tags of a feedback item',
  updateFeedbackStatusParams.shape,
  async (params) => {
    const projectId = await getProjectId()
    const qs = new URLSearchParams({ feedback_id: params.feedback_id })
    const body: Record<string, unknown> = { status: params.status }
    if (params.priority) body.priority = params.priority
    if (params.tags) body.tags = params.tags

    const result = await apiRequest(`/projects/${projectId}/feedback?${qs.toString()}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    })
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  },
)

server.tool('get_project_stats', 'Get project overview with feedback statistics', {}, async () => {
  const projectId = await getProjectId()
  const result = await apiRequest(`/projects/${projectId}`)
  return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
})

server.tool(
  'search_feedback',
  'Search feedback by keyword with optional filters',
  searchFeedbackParams.shape,
  async (params) => {
    const qs = new URLSearchParams({ search: params.query, limit: String(params.limit) })
    if (params.type) qs.set('type', params.type)
    if (params.status) qs.set('status', params.status)

    const result = await apiRequest(`/feedback?${qs.toString()}`)
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  },
)

// v2.2 Remote-MCP-backed high-leverage tools (100% synced with /api/mcp)
server.tool(
  'get_project_overview',
  'Get project overview, exact total/unread feedback counts, average rating, top MRR signals, and recent releases',
  {},
  async () => remoteMcpCall('get_project_overview', {}),
)

server.tool(
  'get_project_config',
  'Inspect current remote widget configuration, public board status, and redacted webhook/closed-loop integration status',
  {},
  async () => remoteMcpCall('get_project_config', {}),
)

server.tool(
  'check_known_issues',
  'Check whether a user issue or feature request matches an already-tracked item and return its status and official team replies',
  { query: z.string().min(2), limit: z.number().min(1).max(20).default(5) },
  async (params) => remoteMcpCall('check_known_issues', params),
)

server.tool(
  'search_public_roadmap',
  'Search the public voting board and roadmap by keyword, status, or category',
  {
    query: z.string().optional(),
    status: z.enum(['new', 'reviewed', 'planned', 'in_progress', 'closed']).optional(),
    type: z.enum(['bug', 'idea', 'praise', 'question']).optional(),
    limit: z.number().min(1).max(50).default(15),
  },
  async (params) => remoteMcpCall('search_public_roadmap', params),
)

server.tool(
  'get_public_roadmap',
  'Read the project public voting board sorted by votes',
  {
    status: z.enum(['new', 'reviewed', 'planned', 'in_progress', 'closed']).optional(),
    limit: z.number().min(1).max(50).default(20),
  },
  async (params) => remoteMcpCall('get_public_roadmap', params),
)

server.tool(
  'submit_or_upvote_feedback',
  'Submit new user feedback or automatically deduplicate and upvote an existing matching request with customer MRR',
  {
    message: z.string().min(2),
    type: z.enum(['bug', 'idea', 'praise', 'question']).default('idea'),
    priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
    rating: z.number().min(1).max(5).optional(),
    email: z.string().optional(),
    url: z.string().optional(),
    agent_name: z.string().optional(),
    upvote_if_duplicate: z.boolean().default(true),
    tags: z.array(z.string()).optional(),
    customer: z
      .object({
        userId: z.string().optional(),
        email: z.string().optional(),
        name: z.string().optional(),
        company: z.string().optional(),
        plan: z.string().optional(),
        mrr: z.number().optional(),
      })
      .optional(),
  },
  async (params) => remoteMcpCall('submit_or_upvote_feedback', params),
)

server.tool(
  'get_feedback_status',
  'Look up live triage status, votes, linked signal status, and official team replies by feedback_id or end-user email',
  {
    feedback_id: z.string().optional(),
    email: z.string().optional(),
    limit: z.number().min(1).max(20).default(5),
  },
  async (params) => remoteMcpCall('get_feedback_status', params),
)

server.tool(
  'get_feedback_detail',
  'Fetch complete feedback details including browser telemetry, customer MRR/plan, linked signal, and team notes',
  { feedback_id: z.string().min(1) },
  async (params) => remoteMcpCall('get_feedback_detail', params),
)

server.tool(
  'triage_feedback',
  'Update status, priority, tags, or add an internal note or public team reply to a feedback item',
  {
    feedback_id: z.string().min(1),
    status: z.enum(['new', 'reviewed', 'planned', 'in_progress', 'closed']).optional(),
    priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
    tags: z.array(z.string()).optional(),
    note: z.string().optional(),
    is_public_reply: z.boolean().default(false),
  },
  async (params) => remoteMcpCall('triage_feedback', params),
)

server.tool(
  'archive_feedback',
  'Archive or restore a feedback item, or mark it read/unread',
  {
    feedback_id: z.string().min(1),
    is_archived: z.boolean().optional(),
    mark_read: z.boolean().optional(),
  },
  async (params) => remoteMcpCall('archive_feedback', params),
)

server.tool(
  'publish_to_board',
  'Publish or unpublish a feedback item on the project public voting board',
  {
    feedback_id: z.string().min(1),
    is_public: z.boolean().default(true),
  },
  async (params) => remoteMcpCall('publish_to_board', params),
)

server.tool(
  'list_top_signals',
  'List clustered customer signals ranked by MRR and vote impact score',
  {
    category: z.enum(['bug', 'idea', 'praise', 'question']).optional(),
    status: z.enum(['open', 'planned', 'in_progress', 'shipped', 'closed']).optional(),
    limit: z.number().min(1).max(30).default(10),
  },
  async (params) => remoteMcpCall('list_top_signals', params),
)

server.tool(
  'merge_into_signal',
  'Merge one or more feedback items into an existing or new signal cluster and recompute MRR impact',
  {
    feedback_ids: z.array(z.string()).min(1),
    signal_id: z.string().optional(),
    title: z.string().optional(),
    category: z.enum(['bug', 'idea', 'praise', 'question']).optional(),
    priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  },
  async (params) => remoteMcpCall('merge_into_signal', params),
)

server.tool(
  'update_signal',
  'Update signal status, priority, title, summary, or link a GitHub/Linear external issue',
  {
    signal_id: z.string().min(1),
    status: z.enum(['open', 'planned', 'in_progress', 'shipped', 'closed']).optional(),
    priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
    title: z.string().optional(),
    summary: z.string().optional(),
    external_issue_provider: z.enum(['github', 'linear']).optional(),
    external_issue_id: z.string().optional(),
    external_issue_url: z.string().optional(),
  },
  async (params) => remoteMcpCall('update_signal', params),
)

server.tool(
  'get_weekly_digest',
  'Generate an executive weekly digest of submission velocity, top MRR signals, critical bugs, and recent releases',
  { days: z.number().min(1).max(30).default(7) },
  async (params) => remoteMcpCall('get_weekly_digest', params),
)

server.tool(
  'list_actionable_bugs',
  'List open bugs ranked by MRR impact, severity, and attached browser telemetry',
  {
    require_telemetry: z.boolean().default(false),
    min_mrr_usd: z.number().min(0).optional(),
    limit: z.number().min(1).max(30).default(10),
  },
  async (params) => remoteMcpCall('list_actionable_bugs', params),
)

server.tool(
  'get_agent_fix_packet',
  'Generate an executable engineering fix spec (Markdown + JSON) with user quotes, MRR weight, console errors, and failed API calls',
  { feedback_id: z.string().optional(), signal_id: z.string().optional() },
  async (params) => remoteMcpCall('get_agent_fix_packet', params),
)

server.tool(
  'get_recent_releases',
  'Get recently published What’s New release notes',
  { limit: z.number().min(1).max(20).default(10) },
  async (params) => remoteMcpCall('get_recent_releases', params),
)

server.tool(
  'list_release_notes',
  'List draft, published, and archived release notes with visibility status',
  {
    status: z.enum(['draft', 'published', 'archived']).optional(),
    limit: z.number().min(1).max(30).default(15),
  },
  async (params) => remoteMcpCall('list_release_notes', params),
)

server.tool(
  'draft_release_note',
  'Create a draft What’s New release note',
  {
    title: z.string().min(2),
    body: z.string().min(4),
    highlights: z.array(z.string()).max(5).optional(),
    cta_label: z.string().optional(),
    cta_url: z.string().optional(),
  },
  async (params) => remoteMcpCall('draft_release_note', params),
)

server.tool(
  'publish_release_note',
  'Publish an existing draft release note by update_id or create and immediately publish a new one',
  {
    update_id: z.string().optional(),
    title: z.string().optional(),
    body: z.string().optional(),
    highlights: z.array(z.string()).max(5).optional(),
    cta_label: z.string().optional(),
    cta_url: z.string().optional(),
  },
  async (params) => remoteMcpCall('publish_release_note', params),
)

server.tool(
  'get_analytics_summary',
  'Get feedback velocity, type/status breakdown, average rating, and total MRR represented',
  { days: z.number().min(1).max(90).default(30) },
  async (params) => remoteMcpCall('get_analytics_summary', params),
)

server.tool(
  'mark_shipped_and_notify',
  'Mark a feedback item or signal cluster as shipped, draft a release note, and trigger safe subscriber notifications',
  {
    feedback_id: z.string().optional(),
    signal_id: z.string().optional(),
    release_summary: z.string().min(4),
    draft_release_note: z.boolean().default(true),
  },
  async (params) => remoteMcpCall('mark_shipped_and_notify', params),
)

server.tool(
  'list_form_templates',
  'List curated feedback form templates, visual style presets, header artwork options, and custom field schemas',
  {},
  async () => remoteMcpCall('list_form_templates', {}),
)

server.tool(
  'configure_feedback_form',
  'Remotely apply a curated form template, visual style preset, header artwork, custom copy, colors, and custom fields',
  {
    template_id: z.string().optional(),
    style_preset: z.enum(['sharp', 'rounded', 'minimal', 'dark']).optional(),
    button_style: z.enum(['pill', 'rounded', 'sharp', 'outline', 'soft', 'edge-tab', 'icon']).optional(),
    header_art: z.enum(['none', 'terminal', 'bug-radar', 'spark', 'roadmap', 'custom']).optional(),
    header_art_url: z.string().optional(),
    primary_color: z.string().optional(),
    button_text: z.string().optional(),
    form_title: z.string().optional(),
    form_subtitle: z.string().optional(),
    message_placeholder: z.string().optional(),
    enable_screenshot: z.boolean().optional(),
    enable_rating: z.boolean().optional(),
    enable_type: z.boolean().optional(),
    require_email: z.boolean().optional(),
    custom_fields: z.array(z.object({
      id: z.string().optional(),
      label: z.string(),
      type: z.enum(['text', 'select', 'checkbox']),
      placeholder: z.string().optional(),
      options: z.array(z.string()).optional(),
      required: z.boolean().optional(),
    })).max(3).optional(),
  },
  async (params) => remoteMcpCall('configure_feedback_form', params),
)

async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
}

main().catch((err) => {
  console.error('MCP server error:', err)
  process.exit(1)
})
