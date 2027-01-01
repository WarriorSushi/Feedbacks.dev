export const PROJECT_API_SCOPES = [
  'feedback:read',
  'feedback:write',
  'project:read',
  'project:write',
  'setup:read',
  'signals:read',
  'signals:write',
  'board:read',
  'board:write',
  'updates:read',
  'updates:write',
  'analytics:read',
  'agent:specs',
] as const

export type ProjectApiScope = (typeof PROJECT_API_SCOPES)[number]

export type ApiKeyPresetId = 'full' | 'chatbot' | 'coding_agent' | 'analytics' | 'custom'

export interface ApiKeyPreset {
  id: Exclude<ApiKeyPresetId, 'custom'>
  label: string
  description: string
  recommendedFor: string
  scopes: readonly ProjectApiScope[]
}

export const API_KEY_PRESETS: readonly ApiKeyPreset[] = [
  {
    id: 'chatbot',
    label: 'Support Chatbot',
    description: 'Check known issues, search the public roadmap & recent releases, and file or upvote user feedback with automatic deduplication.',
    recommendedFor: 'Customer-facing AI chatbots, Intercom/Zendesk bots, docs assistants',
    scopes: ['feedback:read', 'feedback:write', 'board:read', 'updates:read', 'signals:read'],
  },
  {
    id: 'coding_agent',
    label: 'AI Coding Agent',
    description: 'Pull agent-ready bug fix packets (with console/network telemetry), inspect top MRR signals, triage items, and draft release notes when shipped.',
    recommendedFor: 'Claude Code, ChatGPT, Antigravity, Cursor, Codex CLI',
    scopes: [
      'feedback:read',
      'feedback:write',
      'signals:read',
      'signals:write',
      'agent:specs',
      'updates:read',
      'updates:write',
      'project:read',
      'setup:read',
    ],
  },
  {
    id: 'analytics',
    label: 'Analytics & Digest Bot',
    description: 'Read-only access to feedback, MRR-weighted signals, roadmap status, and project analytics for Slack/ChatGPT product briefings.',
    recommendedFor: 'ChatGPT, Claude.ai, executive summaries, automated reports',
    scopes: ['feedback:read', 'signals:read', 'board:read', 'updates:read', 'analytics:read', 'project:read'],
  },
  {
    id: 'full',
    label: 'Full Automation',
    description: 'All REST and Remote MCP read/write capabilities scoped strictly to this single project.',
    recommendedFor: 'Trusted internal pipelines, CI/CD, full-access agents',
    scopes: [...PROJECT_API_SCOPES],
  },
] as const

export const SCOPE_DESCRIPTIONS: Record<ProjectApiScope, { label: string; group: 'Feedback' | 'Signals & AI' | 'Public & Updates' | 'Project' }> = {
  'feedback:read': { label: 'Read feedback & telemetry', group: 'Feedback' },
  'feedback:write': { label: 'Submit and upvote feedback', group: 'Feedback' },
  'signals:read': { label: 'Read clustered signals & MRR impact', group: 'Signals & AI' },
  'signals:write': { label: 'Create, merge & update signals', group: 'Signals & AI' },
  'agent:specs': { label: 'Generate coding-agent fix packets', group: 'Signals & AI' },
  'analytics:read': { label: 'Read velocity, ratings & MRR analytics', group: 'Signals & AI' },
  'board:read': { label: 'Read public roadmap & votes', group: 'Public & Updates' },
  'board:write': { label: 'Manage public board items', group: 'Public & Updates' },
  'updates:read': { label: 'Read published release notes', group: 'Public & Updates' },
  'updates:write': { label: 'Draft & publish release notes', group: 'Public & Updates' },
  'project:read': { label: 'Read project overview & stats', group: 'Project' },
  'project:write': { label: 'Update project settings', group: 'Project' },
  'setup:read': { label: 'Read widget install snippets & verification', group: 'Project' },
}

export function isValidProjectApiScope(value: string): value is ProjectApiScope {
  return (PROJECT_API_SCOPES as readonly string[]).includes(value)
}

export interface WidgetConsoleErrorEntry {
  level: 'error' | 'unhandledrejection'
  message: string
  source?: string
  timestamp: string
}

export interface WidgetFailedRequestEntry {
  method: string
  path: string
  status: number
  durationMs?: number
  timestamp: string
}

export interface WidgetBreadcrumbEntry {
  type: 'navigation' | 'click' | 'custom'
  label: string
  timestamp: string
}

export interface WidgetTelemetryPayload {
  consoleErrors?: WidgetConsoleErrorEntry[]
  failedRequests?: WidgetFailedRequestEntry[]
  breadcrumbs?: WidgetBreadcrumbEntry[]
  viewport?: { width: number; height: number }
  appVersion?: string
  capturedAt?: string
}

export interface FeedbacksIdentifyPayload {
  userId?: string
  email?: string
  name?: string
  company?: string
  plan?: string
  mrr?: number // monthly recurring revenue in USD (dollars)
  token?: string // optional server-signed HS256 JWT for verified MRR & SSO
  traits?: Record<string, string | number | boolean>
}
