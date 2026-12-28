import type { ProjectApiScope } from '@feedbacks/shared'

export const MCP_PROTOCOL_VERSION = '2025-03-26'
export const MCP_SERVER_INFO = {
  name: 'feedbacks.dev',
  version: '2.2.0',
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
    name: 'search_public_roadmap',
    description: 'Search the public voting board and roadmap by keyword, status, or category, ranked by relevance and vote count.',
    requiredScopes: ['board:read', 'feedback:read'],
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional keyword or phrase to match against public roadmap items' },
        status: { type: 'string', enum: ['new', 'reviewed', 'planned', 'in_progress', 'closed'] },
        type: { type: 'string', enum: ['bug', 'idea', 'praise', 'question'] },
        limit: { type: 'number', minimum: 1, maximum: 50, default: 15 },
      },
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
    name: 'get_feedback_status',
    description: 'Look up the live triage status, votes, linked signal status, and official public team replies for a specific feedback ID or end-user email.',
    requiredScopes: ['feedback:read', 'board:read'],
    inputSchema: {
      type: 'object',
      properties: {
        feedback_id: { type: 'string', description: 'Specific feedback UUID' },
        email: { type: 'string', description: 'Optional end-user email to check their recent submissions' },
        limit: { type: 'number', minimum: 1, maximum: 20, default: 5 },
      },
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
    name: 'merge_into_signal',
    description: 'Merge one or more feedback items into an existing signal cluster or create a new signal cluster and recompute revenue-weighted impact.',
    requiredScopes: ['signals:write'],
    inputSchema: {
      type: 'object',
      properties: {
        feedback_ids: {
          type: 'array',
          items: { type: 'string' },
          minItems: 1,
          description: 'Feedback UUIDs to attach to the signal cluster',
        },
        signal_id: { type: 'string', description: 'Existing signal UUID (omit to create a new signal)' },
        title: { type: 'string', description: 'Title for a new signal when signal_id is omitted' },
        category: { type: 'string', enum: ['bug', 'idea', 'praise', 'question'] },
        priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
      },
      required: ['feedback_ids'],
    },
  },
  {
    name: 'get_weekly_digest',
    description: 'Generate an executive 7-day digest: submission velocity, top MRR-weighted signals, unresolved critical bugs, and recently shipped updates.',
    requiredScopes: ['analytics:read', 'signals:read', 'project:read'],
    inputSchema: {
      type: 'object',
      properties: {
        days: { type: 'number', minimum: 1, maximum: 30, default: 7 },
      },
    },
  },
  {
    name: 'list_actionable_bugs',
    description: 'List open bugs ranked by MRR impact, severity, and whether captured browser telemetry (console errors, failed API requests) is attached.',
    requiredScopes: ['agent:specs', 'feedback:read', 'signals:read'],
    inputSchema: {
      type: 'object',
      properties: {
        require_telemetry: { type: 'boolean', default: false },
        min_mrr_usd: { type: 'number', minimum: 0 },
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
    name: 'publish_release_note',
    description: 'Publish an existing draft What’s New release note by update_id, or create and immediately publish a new release note.',
    requiredScopes: ['updates:write'],
    inputSchema: {
      type: 'object',
      properties: {
        update_id: { type: 'string', description: 'Existing draft product_updates UUID to publish' },
        title: { type: 'string', description: 'Release note headline (required if update_id is omitted)' },
        body: { type: 'string', description: 'Concise release note summary (required if update_id is omitted)' },
        cta_label: { type: 'string' },
        cta_url: { type: 'string' },
      },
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
    description: 'Close the feedback loop: mark a feedback item or signal cluster as shipped/closed, record resolved_at, post an official public team reply, optionally draft a release note, and trigger safe subscriber notifications.',
    requiredScopes: ['feedback:write'],
    inputSchema: {
      type: 'object',
      properties: {
        feedback_id: { type: 'string' },
        signal_id: { type: 'string' },
        release_summary: { type: 'string', description: 'Public closing message explaining what shipped' },
        draft_release_note: { type: 'boolean', default: true },
      },
      required: ['release_summary'],
    },
  },
  {
    name: 'list_form_templates',
    description: 'List all 12 curated feedback form templates, visual style presets (sharp, rounded, minimal, dark), trigger button styles (pill, rounded, sharp, outline, soft, edge-tab, icon), header artwork options, and custom field schemas.',
    requiredScopes: ['project:read', 'setup:read'],
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'configure_feedback_form',
    description: 'Remotely apply a form template, visual style preset, trigger button style, header artwork, custom copy, colors, and up to 3 custom fields to this project without replacing the installed widget script.',
    requiredScopes: ['project:write', 'setup:read'],
    inputSchema: {
      type: 'object',
      properties: {
        template_id: { type: 'string', description: 'Optional curated template ID from list_form_templates' },
        style_preset: { type: 'string', enum: ['sharp', 'rounded', 'minimal', 'dark'] },
        button_style: { type: 'string', enum: ['pill', 'rounded', 'sharp', 'outline', 'soft', 'edge-tab', 'icon'] },
        header_art: { type: 'string', enum: ['none', 'terminal', 'bug-radar', 'spark', 'roadmap', 'custom'] },
        header_art_url: { type: 'string', description: 'HTTPS image URL when header_art is custom' },
        primary_color: { type: 'string', description: 'Hex color like #F386A1 or #346BCB' },
        button_text: { type: 'string' },
        form_title: { type: 'string' },
        form_subtitle: { type: 'string' },
        message_placeholder: { type: 'string' },
        enable_screenshot: { type: 'boolean' },
        enable_rating: { type: 'boolean' },
        enable_type: { type: 'boolean' },
        require_email: { type: 'boolean' },
        custom_fields: {
          type: 'array',
          maxItems: 3,
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              label: { type: 'string' },
              type: { type: 'string', enum: ['text', 'select', 'checkbox'] },
              placeholder: { type: 'string' },
              options: { type: 'array', items: { type: 'string' } },
              required: { type: 'boolean' },
            },
            required: ['label', 'type'],
          },
        },
      },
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

export function hasAnyScope(
  granted: readonly ProjectApiScope[],
  required: readonly ProjectApiScope[],
): boolean {
  return required.some((scope) => granted.includes(scope))
}

export function getAuthorizedTools(grantedScopes: readonly ProjectApiScope[]) {
  return MCP_TOOLS.filter((tool) => hasAnyScope(grantedScopes, tool.requiredScopes))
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
              text: 'Call get_weekly_digest (days: 7), list_top_signals, and get_recent_releases. Produce a crisp 1-page product brief: 1) Top 3 revenue-impacting user requests, 2) Critical unresolved bugs, 3) What shipped this week, 4) Recommended sprint focus.',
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
              text: 'Call list_actionable_bugs then get_agent_fix_packet on the highest-impact unresolved bug. Summarize root cause clues from the captured console errors & failed requests and lay out a step-by-step fix plan.',
            },
          },
        ],
      }
    default:
      throw new Error(`Unknown prompt: ${name}`)
  }
}
