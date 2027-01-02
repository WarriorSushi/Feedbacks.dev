import { after } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { sanitizeProductUpdateCta } from '@feedbacks/shared'
import type { Feedback, FeedbackPriority, FeedbackStatus, FeedbackType } from '@/lib/types'
import type { AuthenticatedApiKeyContext } from '@/lib/api-auth'

export interface McpToolExecutionContext {
  admin: Awaited<ReturnType<typeof createAdminSupabase>>
  ctx: AuthenticatedApiKeyContext
  projectId: string
  rawArgs: Record<string, unknown>
}

export const SAFE_MCP_FEEDBACK_COLUMNS =
  'id, project_id, message, email, url, user_agent, type, rating, priority, status, tags, screenshot_url, attachments, metadata, is_archived, is_public, vote_count, agent_name, agent_session_id, structured_data, telemetry, customer_mrr_cents, customer_plan, customer_company, signal_id, resolved_at, read_at, created_at, updated_at'

export const FEEDBACK_FIX_PACKET_COLUMNS =
  'id, project_id, message, url, user_agent, type, rating, priority, status, tags, screenshot_url, metadata, vote_count, structured_data, telemetry, customer_mrr_cents, customer_plan, customer_company, signal_id, created_at'

export const FEEDBACK_SIGNAL_COLUMNS =
  'id, project_id, title, summary, category, status, priority, feedback_count, vote_count, total_mrr_cents, impact_score, keywords, external_issue_provider, external_issue_id, external_issue_url, shipped_at, created_at, updated_at'

export const PUBLIC_UPDATE_SETTINGS_COLUMNS =
  'enabled, auto_show, display_delay_ms, theme, accent_color, include_paths, exclude_paths, show_powered_by'

const FETCH_PROJECT_FEEDBACK_COLUMNS =
  'id, project_id, message, email, url, type, rating, priority, status, tags, metadata, is_archived, is_public, vote_count, structured_data, telemetry, customer_mrr_cents, customer_plan, customer_company, signal_id, read_at, created_at, updated_at'

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
export const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
export const VALID_FEEDBACK_STATUSES: readonly FeedbackStatus[] = ['new', 'reviewed', 'planned', 'in_progress', 'closed']
export const VALID_FEEDBACK_TYPES: readonly FeedbackType[] = ['bug', 'idea', 'praise', 'question']
export const VALID_PRIORITIES: readonly FeedbackPriority[] = ['low', 'medium', 'high', 'critical']
export const VALID_SIGNAL_STATUSES = ['open', 'planned', 'in_progress', 'shipped', 'closed'] as const
export const VALID_RELEASE_STATUSES = ['draft', 'published', 'archived'] as const

export function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`)
}

export function assertUuid(value: string, fieldName: string): string {
  const trimmed = value.trim()
  if (!UUID_RE.test(trimmed)) {
    throw new Error(`${fieldName} must be a valid UUID`)
  }
  return trimmed
}

export function sanitizeHttpUrl(value: unknown): string | null {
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

export function scheduleBackground(task: () => Promise<unknown>) {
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

export function buildSanitizedReleaseCtas(ctaLabel: unknown, ctaUrl: unknown): Array<{ label: string; url: string }> {
  const label = typeof ctaLabel === 'string' ? ctaLabel.trim().slice(0, 40) : ''
  const rawUrl = typeof ctaUrl === 'string' ? ctaUrl.trim() : ''
  if (!label && !rawUrl) return []
  if (!label || !rawUrl) {
    throw new Error('Both cta_label and cta_url are required when setting a release note CTA.')
  }
  const safeUrl = sanitizeProductUpdateCta(rawUrl)
  if (!safeUrl) {
    throw new Error('cta_url must be a valid https:// URL or relative /path')
  }
  return [{ label, url: safeUrl }]
}

export function sanitizeReleaseHighlights(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, 160))
    .filter(Boolean)
    .slice(0, 8)
}

export async function fetchProjectFeedback(projectId: string, limit = 150): Promise<Feedback[]> {
  const admin = await createAdminSupabase()
  const { data } = await admin
    .from('feedback')
    .select(FETCH_PROJECT_FEEDBACK_COLUMNS)
    .eq('project_id', projectId)
    .eq('is_archived', false)
    .order('created_at', { ascending: false })
    .limit(limit)

  return (data || []) as unknown as Feedback[]
}
