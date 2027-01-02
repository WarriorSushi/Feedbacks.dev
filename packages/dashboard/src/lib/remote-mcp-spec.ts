import type { ProjectApiScope } from '@feedbacks/shared'

export const MCP_PROTOCOL_VERSION = '2025-03-26'
export const SUPPORTED_MCP_PROTOCOL_VERSIONS = ['2024-11-05', '2025-03-26', '2025-06-18'] as const
export const MCP_SERVER_INFO = {
  name: 'feedbacks.dev',
  version: '2.2.0',
}

export interface McpToolAnnotations {
  title?: string
  readOnlyHint: boolean
  destructiveHint: boolean
  idempotentHint: boolean
  openWorldHint: boolean
}

export interface McpToolDefinition {
  name: string
  description: string
  requiredScopes: ProjectApiScope[] // ANY of these scopes authorizes the tool
  annotations: McpToolAnnotations
  inputSchema: Record<string, unknown>
}

const READ_ONLY_ANNOTATIONS: McpToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
}

const SAFE_WRITE_ANNOTATIONS: McpToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
}

const IDEMPOTENT_WRITE_ANNOTATIONS: McpToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
}

const EXTERNAL_SIDE_EFFECT_ANNOTATIONS: McpToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: true,
}

export const MCP_TOOLS: readonly McpToolDefinition[] = [
  {
    name: 'get_project_overview',
    description: 'Get project overview, exact total/unread feedback counts, average rating, top MRR signals, and recent release notes.',
    requiredScopes: ['project:read', 'analytics:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Project Overview' },
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'get_project_config',
    description: 'Inspect current remote widget configuration (template, style preset, button style, custom fields), public board status, and redacted webhook/closed-loop integration status.',
    requiredScopes: ['project:read', 'setup:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Project Config' },
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'check_known_issues',
    description: 'Chatbot-first lookup: given a user question or bug description, find matching open bugs, planned/in-progress features, workarounds, and public team replies before escalating.',
    requiredScopes: ['feedback:read', 'board:read', 'signals:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Check Known Issues' },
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
    requiredScopes: ['board:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Search Public Roadmap' },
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
    description: 'Submit new user feedback or automatically deduplicate & upvote an existing matching request, attaching customer plan/MRR, rating, mobile/custom context, and agent metadata.',
    requiredScopes: ['feedback:write'],
    annotations: { ...SAFE_WRITE_ANNOTATIONS, title: 'Submit or Upvote Feedback' },
    inputSchema: {
      type: 'object',
      properties: {
        message: { type: 'string', description: 'Feedback description or bug report' },
        type: { type: 'string', enum: ['bug', 'idea', 'praise', 'question'], default: 'idea' },
        priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
        rating: { type: 'number', minimum: 1, maximum: 5 },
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
    description: 'Look up the live triage status, votes, linked signal status, and official public team replies. Provide at least one of feedback_id or email.',
    requiredScopes: ['feedback:read', 'board:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Get Feedback Status' },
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
    description: 'List project feedback with filters for status, type, priority, minimum customer MRR, keyword search, and cursor pagination. Returns concise telemetry indicators; call get_feedback_detail for full logs.',
    requiredScopes: ['feedback:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'List Feedback' },
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['new', 'reviewed', 'planned', 'in_progress', 'closed'] },
        type: { type: 'string', enum: ['bug', 'idea', 'praise', 'question'] },
        priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
        min_mrr_usd: { type: 'number', minimum: 0 },
        search: { type: 'string' },
        cursor: { type: 'string', description: 'Opaque pagination cursor returned by previous call' },
        limit: { type: 'number', minimum: 1, maximum: 50, default: 20 },
      },
    },
  },
  {
    name: 'get_feedback_detail',
    description: 'Fetch complete feedback details including captured browser telemetry (console errors, failed API requests, breadcrumbs), mobile/custom fields, customer MRR/plan, and team notes.',
    requiredScopes: ['feedback:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Get Feedback Detail' },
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
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Search Feedback' },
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
    requiredScopes: ['signals:write', 'board:write', 'project:write'],
    annotations: { ...IDEMPOTENT_WRITE_ANNOTATIONS, title: 'Triage Feedback' },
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
    name: 'archive_feedback',
    description: 'Archive or restore a feedback item, or mark it as read/unread in the project inbox. Provide at least one of is_archived or mark_read.',
    requiredScopes: ['signals:write', 'project:write'],
    annotations: { ...IDEMPOTENT_WRITE_ANNOTATIONS, title: 'Archive or Mark Read Feedback' },
    inputSchema: {
      type: 'object',
      properties: {
        feedback_id: { type: 'string', description: 'UUID of the feedback item' },
        is_archived: { type: 'boolean', description: 'Set true to archive or false to restore' },
        mark_read: { type: 'boolean', description: 'Optional: set true to mark read or false to mark unread' },
      },
      required: ['feedback_id'],
    },
  },
  {
    name: 'publish_to_board',
    description: 'Publish or unpublish a feedback item on the project public voting board (enforces board:write scope).',
    requiredScopes: ['board:write'],
    annotations: { ...IDEMPOTENT_WRITE_ANNOTATIONS, title: 'Publish Feedback to Public Board' },
    inputSchema: {
      type: 'object',
      properties: {
        feedback_id: { type: 'string', description: 'UUID of the feedback item' },
        is_public: { type: 'boolean', default: true, description: 'True to publish on the public voting board, false to keep private' },
      },
      required: ['feedback_id'],
    },
  },
  {
    name: 'list_top_signals',
    description: 'Return clustered product signals (themes & grouped issues) ranked by revenue-weighted Impact Score and MRR.',
    requiredScopes: ['signals:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'List Top Signals' },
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
    annotations: { ...SAFE_WRITE_ANNOTATIONS, title: 'Merge Into Signal' },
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
    name: 'update_signal',
    description: 'Update a persisted signal cluster status, priority, title, summary, or link a GitHub/Linear issue for two-way closed-loop shipping.',
    requiredScopes: ['signals:write'],
    annotations: { ...IDEMPOTENT_WRITE_ANNOTATIONS, title: 'Update Signal' },
    inputSchema: {
      type: 'object',
      properties: {
        signal_id: { type: 'string', description: 'Persisted signal UUID' },
        status: { type: 'string', enum: ['open', 'planned', 'in_progress', 'shipped', 'closed'] },
        priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
        title: { type: 'string', minLength: 2 },
        summary: { type: 'string' },
        external_issue_provider: { type: ['string', 'null'], enum: ['github', 'linear', 'jira', null] },
        external_issue_id: { type: ['string', 'null'], description: 'e.g. ENG-42, PROJ-101, or org/repo#184 (pass null to unlink)' },
        external_issue_url: { type: ['string', 'null'], description: 'Valid http(s) URL to the external issue (pass null to unlink)' },
      },
      required: ['signal_id'],
    },
  },
  {
    name: 'get_weekly_digest',
    description: 'Generate an executive 7-day digest: submission velocity, top MRR-weighted signals, unresolved critical bugs, and recently shipped updates.',
    requiredScopes: ['analytics:read', 'signals:read', 'project:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Weekly Digest' },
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
    requiredScopes: ['agent:specs'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'List Actionable Bugs' },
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
    description: 'Generate an executable engineering fix spec (Markdown + structured JSON) for a feedback ID or signal ID (or omit both to auto-select the #1 highest-impact open bug), combining user quotes, MRR weight, console errors, failed API requests, and reproduction steps for Claude Code, ChatGPT, Antigravity, or Cursor.',
    requiredScopes: ['agent:specs'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Get Agent Fix Packet' },
    inputSchema: {
      type: 'object',
      properties: {
        feedback_id: { type: 'string', description: 'Specific feedback UUID (omit both feedback_id and signal_id to target top open bug)' },
        signal_id: { type: 'string', description: 'Signal cluster UUID (aggregates all linked feedback items)' },
      },
    },
  },
  {
    name: 'get_public_roadmap',
    description: 'Read the project public voting board (planned, in-progress, and shipped requests sorted by votes).',
    requiredScopes: ['board:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Get Public Roadmap' },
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
    requiredScopes: ['updates:read', 'board:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Get Recent Releases' },
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number', minimum: 1, maximum: 20, default: 10 },
      },
    },
  },
  {
    name: 'list_release_notes',
    description: 'List project release notes across draft, published, and archived states with visibility and view/click metrics.',
    requiredScopes: ['updates:read', 'updates:write'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'List Release Notes' },
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['draft', 'published', 'archived'] },
        limit: { type: 'number', minimum: 1, maximum: 30, default: 15 },
      },
    },
  },
  {
    name: 'draft_release_note',
    description: 'Create a draft What’s New release note for the project (title <=120 chars, concise summary <=280 chars, optional highlights and CTA).',
    requiredScopes: ['updates:write'],
    annotations: { ...SAFE_WRITE_ANNOTATIONS, title: 'Draft Release Note' },
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Release note headline (max 120 chars)' },
        body: { type: 'string', description: 'Concise release note summary (max 280 chars)' },
        highlights: { type: 'array', items: { type: 'string' }, maxItems: 8, description: 'Optional bullet highlights (up to 8)' },
        cta_label: { type: 'string', description: 'Optional CTA label (max 40 chars)' },
        cta_url: { type: 'string', description: 'Optional https:// URL or relative /path' },
      },
      required: ['title', 'body'],
    },
  },
  {
    name: 'publish_release_note',
    description: 'Publish an existing draft What’s New release note by update_id, or omit update_id and provide both title and body to create and immediately publish a new release note (respects plan active-update limits).',
    requiredScopes: ['updates:write'],
    annotations: { ...EXTERNAL_SIDE_EFFECT_ANNOTATIONS, title: 'Publish Release Note' },
    inputSchema: {
      type: 'object',
      properties: {
        update_id: { type: 'string', description: 'Existing draft product_updates UUID to publish' },
        title: { type: 'string', description: 'Release note headline (required if update_id is omitted)' },
        body: { type: 'string', description: 'Concise release note summary (required if update_id is omitted)' },
        highlights: { type: 'array', items: { type: 'string' }, maxItems: 8 },
        cta_label: { type: 'string' },
        cta_url: { type: 'string', description: 'Optional https:// URL or relative /path' },
      },
    },
  },
  {
    name: 'get_analytics_summary',
    description: 'Get feedback velocity, type/status breakdown, average rating, total MRR impacted, and unresolved critical bugs.',
    requiredScopes: ['analytics:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Get Analytics Summary' },
    inputSchema: {
      type: 'object',
      properties: {
        days: { type: 'number', minimum: 1, maximum: 90, default: 30 },
      },
    },
  },
  {
    name: 'get_project_setup_packet',
    description: 'Fetch exact widget embed snippet, Feedbacks.identify() MRR snippet, mobile endpoint guide, and hosted verification URL for this project.',
    requiredScopes: ['setup:read', 'project:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Get Project Setup Packet' },
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'mark_shipped_and_notify',
    description: 'Close the feedback loop: mark a feedback_id or signal_id as shipped/closed, record resolved_at, post an official public team reply, optionally draft a release note, and trigger safe subscriber notifications. Requires signals:write scope (plus updates:write when draft_release_note is true).',
    requiredScopes: ['signals:write'],
    annotations: { ...EXTERNAL_SIDE_EFFECT_ANNOTATIONS, title: 'Mark Shipped & Notify' },
    inputSchema: {
      type: 'object',
      properties: {
        feedback_id: { type: 'string', description: 'Feedback UUID to mark shipped (provide feedback_id or signal_id)' },
        signal_id: { type: 'string', description: 'Signal UUID to mark shipped (provide signal_id or feedback_id)' },
        release_summary: { type: 'string', description: 'Public closing message explaining what shipped' },
        draft_release_note: { type: 'boolean', default: true, description: 'Create a draft What’s New release note (requires updates:write scope)' },
      },
      required: ['release_summary'],
    },
  },
  {
    name: 'list_form_templates',
    description: 'List all curated feedback form templates, all 8 visual style presets (rounded, ultra-minimal, sharp, minimal, dark, terminal, glass, editorial), trigger button styles, font/density controls, header artwork options, and custom field schemas.',
    requiredScopes: ['project:read', 'setup:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'List Form Templates' },
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'configure_feedback_form',
    description: 'Remotely apply a placement mode, form template, any of the 8 visual style presets (including ultra-minimal, terminal, glass, editorial), corner radius, font family, density, trigger button style/icon, header artwork, custom copy, colors, and up to 3 custom fields without replacing the installed widget script.',
    requiredScopes: ['project:write'],
    annotations: { ...IDEMPOTENT_WRITE_ANNOTATIONS, title: 'Configure Feedback Form' },
    inputSchema: {
      type: 'object',
      properties: {
        embed_mode: { type: 'string', enum: ['modal', 'popover', 'drawer', 'sidebar-tab', 'inline', 'trigger'] },
        position: { type: 'string', enum: ['bottom-right', 'bottom-left', 'top-right', 'top-left'] },
        template_id: { type: 'string', description: 'Optional curated template ID from list_form_templates' },
        style_preset: { type: 'string', enum: ['rounded', 'ultra-minimal', 'sharp', 'minimal', 'dark', 'terminal', 'glass', 'editorial'] },
        button_style: { type: 'string', enum: ['pill', 'rounded', 'sharp', 'outline', 'soft', 'edge-tab', 'icon'] },
        button_icon: { type: 'string', enum: ['none', 'chat', 'bug', 'spark', 'megaphone', 'heart', 'help', 'bolt', 'lightbulb'] },
        header_art: { type: 'string', enum: ['none', 'terminal', 'bug-radar', 'spark', 'roadmap', 'megaphone', 'shield', 'rocket', 'heart', 'bolt', 'layers', 'compass', 'custom'] },
        header_art_url: { type: 'string', description: 'HTTPS image URL when header_art is custom' },
        primary_color: { type: 'string', description: 'Brand accent hex color like #346BCB or #F386A1' },
        background_color: { type: 'string', description: 'Optional custom surface hex color like #FAF9F5 or #242830' },
        border_radius_px: { type: 'number', minimum: 0, maximum: 28, description: 'Custom corner radius override in px (0-28)' },
        font_style: { type: 'string', enum: ['inherit', 'sans', 'mono', 'serif'], description: 'Typography style override' },
        density: { type: 'string', enum: ['compact', 'default', 'spacious'], description: 'Form spacing and field density' },
        modal_width: { type: 'number', minimum: 320, maximum: 640 },
        open_on_key: { type: 'string', description: 'Optional keyboard shortcut such as shift+f' },
        open_after_ms: { type: 'number', minimum: 0, maximum: 600000 },
        button_text: { type: 'string' },
        form_title: { type: 'string' },
        form_subtitle: { type: 'string' },
        message_placeholder: { type: 'string' },
        submit_button_text: { type: 'string' },
        success_title: { type: 'string' },
        success_description: { type: 'string' },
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
  {
    name: 'update_project_settings',
    description: 'Update project-level settings including display name, domain, icon, widget feedback toggle, and allowed widget origins.',
    requiredScopes: ['project:write'],
    annotations: { ...IDEMPOTENT_WRITE_ANNOTATIONS, title: 'Update Project Settings' },
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Updated project name (max 80 chars)' },
        domain: { type: 'string', description: 'Primary product domain (e.g. app.acme.com)' },
        icon: { type: 'string', description: 'Project icon key' },
        feedback_enabled: { type: 'boolean', description: 'Enable or pause widget feedback collection' },
        origin_restriction_enabled: { type: 'boolean', description: 'Restrict widget bootstrap/submissions to allowed_origins' },
        allowed_origins: { type: 'array', items: { type: 'string' }, description: 'Allowed HTTPS or localhost origins' },
      },
    },
  },
  {
    name: 'configure_public_board',
    description: 'Configure and style the public voting board (/p/slug): enable/disable, brand name, brand logo URL, Notion-style cover banner (public-domain art, colors/gradients, repeating emoji patterns, or custom cover image/text), compact card density, accent color, and changelog tab.',
    requiredScopes: ['board:write', 'project:write'],
    annotations: { ...IDEMPOTENT_WRITE_ANNOTATIONS, title: 'Configure Public Board' },
    inputSchema: {
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        slug: { type: 'string', description: 'URL slug for /p/<slug>' },
        display_name: { type: 'string', description: 'Large brand/product name shown on the public board' },
        tagline: { type: 'string', description: 'Concise subtitle shown under the brand name' },
        hero_title: { type: 'string', description: 'Optional hero headline override above the board feed' },
        hero_description: { type: 'string', description: 'Optional hero description override above the board feed' },
        website_url: { type: 'string', description: 'Brand website URL' },
        accent_color: { type: 'string', description: 'Brand accent hex color (e.g. #346BCB)' },
        logo_url: { type: 'string', description: 'HTTPS brand logo image URL' },
        logo_emoji: { type: 'string', description: 'Fallback monogram or symbol when logo_url is omitted' },
        cover_type: { type: 'string', enum: ['none', 'preset', 'emoji', 'solid', 'image'], description: 'Notion-style header banner mode' },
        cover_preset: {
          type: 'string',
          enum: [
            'art-thames-pastel', 'art-waterloo-blush', 'art-venice-twilight', 'art-waterloo-mist', 'art-midnight-fjord',
            'art-turner-sea-mist', 'art-seine-meadow', 'art-turner-silver-glow', 'art-monet-emerald-water', 'art-turner-golden-sky',
            'art-munch-aurora-sky', 'art-monet-wildflowers', 'art-monet-lavender-haze', 'art-autumn-sunbreak', 'art-castle-gondolfo',
            'art-orchid-hummingbirds', 'art-village-path', 'art-oak-meadow', 'art-alpine-waterfall', 'art-hillside-palms',
            'art-moonrise-cove', 'art-monochrome-etching', 'art-pastoral-canal', 'art-aqueduct-hills', 'art-venice-lagoon',
            'art-misty-canal', 'art-venice-canal', 'art-coastal-fortress', 'art-doges-palace', 'art-regatta-clouds',
            'color-ivory', 'color-lapis', 'color-flamingo', 'color-graphite', 'color-emerald', 'color-amber',
            'color-dusk-gradient', 'color-apricot-gradient', 'color-nordic-mist', 'color-cobalt-mesh', 'color-sage-dew',
            'color-velvet-plum', 'color-golden-sand', 'color-seafoam-horizon', 'color-obsidian-carbon', 'color-blush-silk',
            'emoji-rocket', 'emoji-sparkles', 'emoji-ideas', 'emoji-hearts', 'emoji-sprout', 'emoji-fire',
          ],
        },
        cover_emoji: { type: 'string', description: 'Custom emoji for tiled emoji cover pattern when cover_type is emoji' },
        cover_color: { type: 'string', description: 'Custom hex color for solid or emoji cover banner' },
        cover_text: { type: 'string', description: 'Optional headline/motto overlaid on the cover banner' },
        cover_image_url: { type: 'string', description: 'HTTPS custom cover banner image URL' },
        card_density: { type: 'string', enum: ['compact', 'comfortable'], default: 'compact' },
        show_changelog_tab: { type: 'boolean', description: 'Show published What’s New releases in a Changelog tab on the public board' },
        hide_powered_by: { type: 'boolean', description: 'Hide feedbacks.dev attribution footer (Pro plan)' },
        allow_submissions: { type: 'boolean' },
        visibility: { type: 'string', enum: ['public', 'unlisted', 'private'] },
        directory_opt_in: { type: 'boolean' },
        categories: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'bulk_triage_feedback',
    description: 'Batch-update status, priority, tags, archive state, or read state across up to 50 feedback items in one call.',
    requiredScopes: ['signals:write', 'project:write'],
    annotations: { ...IDEMPOTENT_WRITE_ANNOTATIONS, title: 'Bulk Triage Feedback' },
    inputSchema: {
      type: 'object',
      properties: {
        feedback_ids: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 50 },
        status: { type: 'string', enum: ['new', 'reviewed', 'planned', 'in_progress', 'closed'] },
        priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
        tags: { type: 'array', items: { type: 'string' } },
        is_archived: { type: 'boolean' },
        mark_read: { type: 'boolean' },
      },
      required: ['feedback_ids'],
    },
  },
  {
    name: 'update_release_note',
    description: 'Edit an existing draft or published release note (title, summary, version label, highlights, CTA) or toggle its live visibility.',
    requiredScopes: ['updates:write', 'project:write'],
    annotations: { ...IDEMPOTENT_WRITE_ANNOTATIONS, title: 'Update Release Note' },
    inputSchema: {
      type: 'object',
      properties: {
        update_id: { type: 'string', description: 'Release note UUID' },
        title: { type: 'string' },
        body: { type: 'string' },
        version_label: { type: 'string' },
        highlights: { type: 'array', items: { type: 'string' }, maxItems: 8 },
        cta_label: { type: 'string' },
        cta_url: { type: 'string' },
        is_enabled: { type: 'boolean', description: 'Toggle whether a published note is visible in the widget and board changelog' },
      },
      required: ['update_id'],
    },
  },
  {
    name: 'broadcast_release_note',
    description: 'Preview subscriber audience count (dry_run: true) or send an idempotent changelog email broadcast (dry_run: false, Pro plan) for a published release note.',
    requiredScopes: ['updates:write', 'project:write'],
    annotations: { ...EXTERNAL_SIDE_EFFECT_ANNOTATIONS, title: 'Broadcast Release Note Email' },
    inputSchema: {
      type: 'object',
      properties: {
        update_id: { type: 'string', description: 'Published release note UUID' },
        dry_run: { type: 'boolean', default: true, description: 'True to preview subscriber count without sending; false to send emails' },
      },
      required: ['update_id'],
    },
  },
  {
    name: 'list_webhooks',
    description: 'Inspect configured outbound project webhooks (Slack, Discord, GitHub, Generic HTTPS) with redacted secrets and recent delivery logs.',
    requiredScopes: ['project:read', 'setup:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'List Webhooks' },
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'configure_webhook',
    description: 'Enable, pause, or update category routing filters on a configured project webhook channel.',
    requiredScopes: ['project:write'],
    annotations: { ...IDEMPOTENT_WRITE_ANNOTATIONS, title: 'Configure Webhook' },
    inputSchema: {
      type: 'object',
      properties: {
        channel: { type: 'string', enum: ['slack', 'discord', 'github', 'generic', 'custom'] },
        endpoint_id: { type: 'string', description: 'Optional endpoint ID when multiple endpoints are configured' },
        enabled: { type: 'boolean' },
        filter_types: { type: 'array', items: { type: 'string', enum: ['bug', 'idea', 'praise', 'question'] } },
      },
      required: ['channel'],
    },
  },
  {
    name: 'get_project_analytics',
    description: 'Fetch comprehensive project analytics: daily volume time-series, triage funnel, 1-5 star rating histogram, MRR-at-risk signals, top pages reporting bugs, release note CTR, and MCP tool usage.',
    requiredScopes: ['analytics:read', 'project:read'],
    annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Get Project Analytics' },
    inputSchema: {
      type: 'object',
      properties: {
        days: { type: 'number', enum: [7, 30, 90, 365], default: 30, description: 'Time window in days (7d on Free; up to 365d on Pro)' },
      },
    },
  },
] as const

export const MCP_RESOURCES: ReadonlyArray<{
  uri: string
  name: string
  description: string
  mimeType: string
  requiredScopes: readonly ProjectApiScope[]
}> = [
  {
    uri: 'feedbacks://project/overview',
    name: 'Project Overview & Metrics',
    description: 'Live summary of project feedback counts, MRR impact, and recent activity',
    mimeType: 'application/json',
    requiredScopes: ['project:read', 'analytics:read'],
  },
  {
    uri: 'feedbacks://signals/top',
    name: 'Top Revenue-Weighted Signals',
    description: 'Top clustered customer requests and bugs ranked by MRR and vote impact',
    mimeType: 'application/json',
    requiredScopes: ['signals:read'],
  },
  {
    uri: 'feedbacks://roadmap/public',
    name: 'Public Feature Roadmap',
    description: 'Current public voting board items sorted by votes',
    mimeType: 'application/json',
    requiredScopes: ['board:read'],
  },
  {
    uri: 'feedbacks://releases/recent',
    name: 'Recent Product Releases',
    description: 'Published What’s New changelog items',
    mimeType: 'application/json',
    requiredScopes: ['updates:read', 'board:read'],
  },
] as const

export const MCP_PROMPTS: ReadonlyArray<{
  name: string
  description: string
  requiredScopes: readonly ProjectApiScope[]
  arguments: ReadonlyArray<{ name: string; description: string; required: boolean }>
}> = [
  {
    name: 'triage_inbox',
    description: 'Review new incoming feedback, highlight high-MRR issues, and suggest priorities and tags.',
    requiredScopes: ['feedback:read'],
    arguments: [{ name: 'focus', description: 'Optional area like bugs, billing, or onboarding', required: false }],
  },
  {
    name: 'weekly_product_brief',
    description: 'Generate an executive weekly product brief grounded in MRR-weighted signals and shipped updates.',
    requiredScopes: ['analytics:read', 'signals:read', 'project:read'],
    arguments: [],
  },
  {
    name: 'fix_top_bug',
    description: 'Fetch the highest-impact unresolved bug with captured telemetry and draft an implementation plan.',
    requiredScopes: ['agent:specs'],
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

export function getAuthorizedResources(grantedScopes: readonly ProjectApiScope[]) {
  return MCP_RESOURCES
    .filter((resource) => hasAnyScope(grantedScopes, resource.requiredScopes))
    .map(({ uri, name, description, mimeType }) => ({ uri, name, description, mimeType }))
}

export function getAuthorizedPrompts(grantedScopes: readonly ProjectApiScope[]) {
  return MCP_PROMPTS
    .filter((prompt) => hasAnyScope(grantedScopes, prompt.requiredScopes))
    .map(({ name, description, arguments: args }) => ({ name, description, arguments: args }))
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
              text: 'Call list_actionable_bugs (require_telemetry: true, limit: 5), then call get_agent_fix_packet for the #1 highest-impact bug. Inspect the relevant codebase files and produce a concrete fix plan with test cases.',
            },
          },
        ],
      }
    default:
      throw new Error(`Unknown prompt: ${name}`)
  }
}
