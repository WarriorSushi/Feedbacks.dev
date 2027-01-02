import type { SupabaseClient } from '@supabase/supabase-js'
import type { AuthenticatedApiKeyContext } from '@/lib/api-auth'
import { getUserEntitlementsOnly } from '@/lib/billing'
import {
  broadcastPublishedReleaseNote,
  resolveProjectChangelogSubscribers,
} from '@/lib/changelog-broadcast'
import { computeProjectAnalytics } from '@/lib/project-analytics'
import { isProjectIcon } from '@/lib/project-icons'
import {
  BOARD_COVER_PRESETS,
  BOARD_SETTINGS_FULL_COLUMNS,
  boardBrandingToColumns,
  parseBoardBranding,
  sanitizeBoardAnnouncements,
  sanitizeBoardBranding,
  serializeBoardBranding,
} from '@/lib/public-board'
import { publicEnv } from '@/lib/public-env'
import { sanitizeWidgetOriginRestriction } from '@/lib/origin-allowlist'
import { invalidateWidgetBootstrapCache } from '@/lib/widget-bootstrap-cache'
import { listWebhookEndpointStates, normalizeWebhookConfig, type WebhookKind } from '@/lib/webhook-config'
import {
  HEX_COLOR_RE,
  VALID_FEEDBACK_STATUSES,
  VALID_PRIORITIES,
  assertUuid,
  buildSanitizedReleaseCtas,
  sanitizeReleaseHighlights,
} from './remote-mcp-helpers'
import type { FeedbackPriority, FeedbackStatus } from '@feedbacks/shared'

export const CONTROL_MCP_TOOLS = new Set([
  'update_project_settings',
  'configure_public_board',
  'bulk_triage_feedback',
  'update_release_note',
  'broadcast_release_note',
  'list_webhooks',
  'configure_webhook',
  'get_project_analytics',
])

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])?$/
const TAG_RE = /^[a-z0-9][a-z0-9-]{0,31}$/
const WEBHOOK_CHANNELS: readonly WebhookKind[] = ['slack', 'discord', 'generic', 'github']

function redactWebhookUrl(url: string | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    return `${parsed.origin}/•••`
  } catch {
    return 'redacted'
  }
}

function toSafeWebhookSummary(input: unknown) {
  const normalized = normalizeWebhookConfig(input)
  return {
    slack: (normalized.slack?.endpoints || []).map((ep) => ({
      id: ep.id,
      enabled: ep.enabled !== false,
      delivery: ep.delivery || 'immediate',
      target: redactWebhookUrl(ep.url),
      rules: ep.rules || null,
    })),
    discord: (normalized.discord?.endpoints || []).map((ep) => ({
      id: ep.id,
      enabled: ep.enabled !== false,
      delivery: ep.delivery || 'immediate',
      target: redactWebhookUrl(ep.url),
      rules: ep.rules || null,
    })),
    generic: (normalized.generic?.endpoints || []).map((ep) => ({
      id: ep.id,
      enabled: ep.enabled !== false,
      delivery: ep.delivery || 'immediate',
      target: redactWebhookUrl(ep.url),
      rules: ep.rules || null,
    })),
    github: (normalized.github?.endpoints || []).map((ep) => ({
      id: ep.id,
      enabled: ep.enabled !== false,
      repo: ep.repo || null,
      labels: ep.labels || null,
      hasToken: Boolean(ep.token),
      rules: ep.rules || null,
    })),
  }
}

export async function executeControlMcpTool(
  toolName: string,
  input: {
    admin: SupabaseClient
    ctx: AuthenticatedApiKeyContext
    projectId: string
    rawArgs: Record<string, unknown>
  },
): Promise<unknown> {
  const { admin, ctx, projectId, rawArgs } = input

  switch (toolName) {
    case 'update_project_settings': {
      const now = new Date().toISOString()
      const updates: Record<string, unknown> = { updated_at: now }
      const { data: latestProjectRow } = await admin
        .from('projects')
        .select('settings')
        .eq('id', projectId)
        .maybeSingle()
      const baseSettings =
        latestProjectRow?.settings && typeof latestProjectRow.settings === 'object' && !Array.isArray(latestProjectRow.settings)
          ? (latestProjectRow.settings as Record<string, unknown>)
          : (ctx.project.settings || {})
      const nextSettings: Record<string, unknown> = { ...baseSettings }
      let changed = false

      if (typeof rawArgs.name === 'string' && rawArgs.name.trim()) {
        const cleanName = rawArgs.name.trim().slice(0, 80)
        updates.name = cleanName
        changed = true
      }

      if (rawArgs.domain !== undefined) {
        const rawDomain = typeof rawArgs.domain === 'string' ? rawArgs.domain.trim().slice(0, 120) : ''
        updates.domain = rawDomain || null
        changed = true
      }

      if (typeof rawArgs.icon === 'string' && isProjectIcon(rawArgs.icon)) {
        nextSettings.icon = rawArgs.icon
        changed = true
      }

      if (typeof rawArgs.feedback_enabled === 'boolean') {
        const prevWidget =
          nextSettings.widget_config && typeof nextSettings.widget_config === 'object'
            ? (nextSettings.widget_config as Record<string, unknown>)
            : {}
        nextSettings.widget_config = { ...prevWidget, feedbackEnabled: rawArgs.feedback_enabled }
        changed = true
      }

      if (rawArgs.origin_restriction_enabled !== undefined || Array.isArray(rawArgs.allowed_origins)) {
        const prevOrigin =
          nextSettings.widget_origin_restriction && typeof nextSettings.widget_origin_restriction === 'object'
            ? (nextSettings.widget_origin_restriction as { enabled?: boolean; origins?: string[] })
            : {}
        const candidateOrigins = Array.isArray(rawArgs.allowed_origins)
          ? rawArgs.allowed_origins
          : prevOrigin.origins || []
        const requestedEnabled =
          typeof rawArgs.origin_restriction_enabled === 'boolean'
            ? rawArgs.origin_restriction_enabled
            : Boolean(prevOrigin.enabled)
        const sanitizedOrigin = sanitizeWidgetOriginRestriction({
          enabled: requestedEnabled,
          origins: candidateOrigins,
        })
        if (requestedEnabled && (!sanitizedOrigin.origins || sanitizedOrigin.origins.length === 0)) {
          throw new Error('Provide at least one valid allowed_origins entry (e.g. "https://app.example.com" or "http://localhost:3000") when enabling origin restrictions.')
        }
        nextSettings.widget_origin_restriction = sanitizedOrigin
        changed = true
      }

      if (!changed) {
        throw new Error('Provide at least one project setting to update (name, domain, icon, feedback_enabled, or allowed_origins).')
      }

      updates.settings = nextSettings
      const { data: updated, error } = await admin
        .from('projects')
        .update(updates)
        .eq('id', projectId)
        .select('id, name, domain, updated_at')
        .single()

      if (error || !updated) throw new Error('Failed to update project settings')
      ctx.project.settings = nextSettings as typeof ctx.project.settings
      invalidateWidgetBootstrapCache({ projectId })
      return {
        updated: true,
        project: updated,
        origin_restriction: nextSettings.widget_origin_restriction || { enabled: false, origins: [] },
      }
    }

    case 'configure_public_board': {
      const { data: existing } = await admin
        .from('public_board_settings')
        .select(BOARD_SETTINGS_FULL_COLUMNS)
        .eq('project_id', projectId)
        .maybeSingle()

      const currentBranding = existing ? parseBoardBranding(existing as Record<string, unknown>) : {}
      const requestedSlug =
        typeof rawArgs.slug === 'string' && rawArgs.slug.trim()
          ? rawArgs.slug.trim().toLowerCase()
          : existing?.slug || ctx.project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || `board-${projectId.slice(0, 8)}`

      if (!SLUG_RE.test(requestedSlug)) {
        throw new Error('Invalid board slug. Use 3-48 lowercase letters, digits, or hyphens.')
      }
      if (typeof rawArgs.accent_color === 'string' && !HEX_COLOR_RE.test(rawArgs.accent_color.trim())) {
        throw new Error('accent_color must be a valid hex color such as #346BCB')
      }
      if (typeof rawArgs.cover_color === 'string' && !HEX_COLOR_RE.test(rawArgs.cover_color.trim())) {
        throw new Error('cover_color must be a valid hex color such as #346BCB')
      }
      if (
        typeof rawArgs.cover_preset === 'string' &&
        !BOARD_COVER_PRESETS.some((p) => p.id === rawArgs.cover_preset)
      ) {
        throw new Error(
          `Unknown cover_preset "${rawArgs.cover_preset}". Valid presets: ${BOARD_COVER_PRESETS.map((p) => p.id).join(', ')}`,
        )
      }

      const { entitlements } = await getUserEntitlementsOnly(ctx.project.owner_user_id)
      const nextBranding = sanitizeBoardBranding({
        ...currentBranding,
        ...(typeof rawArgs.display_name === 'string' ? { displayName: rawArgs.display_name } : {}),
        ...(typeof rawArgs.tagline === 'string' ? { tagline: rawArgs.tagline } : {}),
        ...(typeof rawArgs.hero_title === 'string' ? { heroTitle: rawArgs.hero_title } : {}),
        ...(typeof rawArgs.hero_description === 'string' ? { heroDescription: rawArgs.hero_description } : {}),
        ...(typeof rawArgs.website_url === 'string' ? { websiteUrl: rawArgs.website_url } : {}),
        ...(typeof rawArgs.accent_color === 'string' ? { accentColor: rawArgs.accent_color.trim() } : {}),
        ...(typeof rawArgs.logo_emoji === 'string' ? { logoEmoji: rawArgs.logo_emoji } : {}),
        ...(typeof rawArgs.logo_url === 'string' ? { logoUrl: rawArgs.logo_url } : {}),
        ...(typeof rawArgs.cover_type === 'string' ? { coverType: rawArgs.cover_type as 'none' | 'preset' | 'emoji' | 'solid' | 'image' } : {}),
        ...(typeof rawArgs.cover_preset === 'string' ? { coverPreset: rawArgs.cover_preset } : {}),
        ...(typeof rawArgs.cover_emoji === 'string' ? { coverEmoji: rawArgs.cover_emoji } : {}),
        ...(typeof rawArgs.cover_color === 'string' ? { coverColor: rawArgs.cover_color.trim() } : {}),
        ...(typeof rawArgs.cover_text === 'string' ? { coverText: rawArgs.cover_text } : {}),
        ...(typeof rawArgs.cover_image_url === 'string' ? { coverImageUrl: rawArgs.cover_image_url } : {}),
        ...(typeof rawArgs.card_density === 'string' ? { cardDensity: rawArgs.card_density as 'compact' | 'comfortable' } : {}),
        ...(typeof rawArgs.show_changelog_tab === 'boolean' ? { showChangelogTab: rawArgs.show_changelog_tab } : {}),
        ...(typeof rawArgs.hide_powered_by === 'boolean' && entitlements.customBranding
          ? { hidePoweredBy: rawArgs.hide_powered_by }
          : {}),
        ...(typeof rawArgs.visibility === 'string' ? { visibility: rawArgs.visibility as 'public' | 'unlisted' | 'private' } : {}),
        ...(typeof rawArgs.directory_opt_in === 'boolean' ? { directoryOptIn: rawArgs.directory_opt_in } : {}),
        ...(Array.isArray(rawArgs.categories) ? { categories: rawArgs.categories.map(String) } : {}),
      })

      const announcements = existing
        ? sanitizeBoardAnnouncements((existing.branding as Record<string, unknown> | null)?.announcements)
        : []
      const now = new Date().toISOString()
      const enabled = typeof rawArgs.enabled === 'boolean' ? rawArgs.enabled : existing?.enabled ?? true
      const allowSubmissions =
        typeof rawArgs.allow_submissions === 'boolean'
          ? rawArgs.allow_submissions
          : existing?.allow_submissions ?? true

      const payload = {
        project_id: projectId,
        enabled,
        slug: requestedSlug,
        title: nextBranding.displayName || existing?.title || ctx.project.name,
        description: nextBranding.tagline || existing?.description || null,
        allow_submissions: allowSubmissions,
        show_types: existing?.show_types || ['idea', 'bug'],
        branding: serializeBoardBranding({ ...nextBranding, announcements }),
        ...boardBrandingToColumns(nextBranding),
        updated_at: now,
      }

      if (existing?.id) {
        const { error } = await admin.from('public_board_settings').update(payload).eq('id', existing.id)
        if (error) {
          if (error.code === '23505') throw new Error(`Board slug "${requestedSlug}" is already taken.`)
          throw new Error('Failed to update public board settings')
        }
      } else {
        const { error } = await admin.from('public_board_settings').insert({ ...payload, created_at: now })
        if (error) {
          if (error.code === '23505') throw new Error(`Board slug "${requestedSlug}" is already taken.`)
          throw new Error('Failed to create public board settings')
        }
      }

      return {
        updated: true,
        board_url: `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/p/${requestedSlug}`,
        enabled,
        slug: requestedSlug,
        branding: nextBranding,
        available_cover_presets: BOARD_COVER_PRESETS.map((p) => ({ id: p.id, label: p.label, category: p.category })),
      }
    }

    case 'bulk_triage_feedback': {
      if (!Array.isArray(rawArgs.feedback_ids) || rawArgs.feedback_ids.length === 0) {
        throw new Error('feedback_ids must be a non-empty array of feedback UUIDs')
      }
      const ids = Array.from(
        new Set(rawArgs.feedback_ids.slice(0, 50).map((id) => assertUuid(String(id), 'feedback_id'))),
      )
      const now = new Date().toISOString()
      const updates: Record<string, unknown> = { updated_at: now }

      if (rawArgs.status !== undefined) {
        const s = String(rawArgs.status)
        if (!VALID_FEEDBACK_STATUSES.includes(s as FeedbackStatus)) {
          throw new Error(`Invalid status "${s}". Expected one of: ${VALID_FEEDBACK_STATUSES.join(', ')}`)
        }
        updates.status = s
        updates.resolved_at = s === 'closed' ? now : null
      }
      if (rawArgs.priority !== undefined) {
        const p = String(rawArgs.priority)
        if (!VALID_PRIORITIES.includes(p as FeedbackPriority)) {
          throw new Error(`Invalid priority "${p}". Expected one of: ${VALID_PRIORITIES.join(', ')}`)
        }
        updates.priority = p
      }
      if (rawArgs.tags !== undefined) {
        if (!Array.isArray(rawArgs.tags)) throw new Error('tags must be an array of strings')
        updates.tags = Array.from(
          new Set(
            rawArgs.tags
              .map((t) => String(t).trim().toLowerCase())
              .filter((t) => TAG_RE.test(t)),
          ),
        ).slice(0, 10)
      }
      if (typeof rawArgs.is_archived === 'boolean') {
        updates.is_archived = rawArgs.is_archived
      }
      if (typeof rawArgs.mark_read === 'boolean') {
        updates.read_at = rawArgs.mark_read ? now : null
      }

      if (Object.keys(updates).length === 1) {
        throw new Error('Provide at least one field to update (status, priority, tags, is_archived, or mark_read).')
      }

      const { data: rows, error } = await admin
        .from('feedback')
        .update(updates)
        .in('id', ids)
        .eq('project_id', projectId)
        .select('id, status, priority, is_archived')

      if (error) throw new Error('Bulk feedback update failed')
      return {
        updated_count: (rows || []).length,
        updated_ids: (rows || []).map((r) => r.id),
      }
    }

    case 'update_release_note': {
      const updateId = assertUuid(String(rawArgs.update_id || ''), 'update_id')
      const { data: existing } = await admin
        .from('product_updates')
        .select('id, title, summary, highlights, version_label, status, is_enabled, ctas, updated_at')
        .eq('id', updateId)
        .eq('project_id', projectId)
        .maybeSingle()

      if (!existing) throw new Error('Release note not found')

      if (typeof rawArgs.is_enabled === 'boolean' && rawArgs.is_enabled !== existing.is_enabled) {
        const { entitlements } = await getUserEntitlementsOnly(ctx.project.owner_user_id)
        const { error: visErr } = await admin.rpc('set_product_update_visibility', {
          p_project_id: projectId,
          p_update_id: updateId,
          p_enabled: rawArgs.is_enabled,
          p_active_limit: entitlements.productUpdateActiveLimit,
          p_expected_updated_at: existing.updated_at,
        })
        if (visErr) {
          throw new Error(
            visErr.message?.includes('limit')
              ? 'Active published release note limit reached on current plan.'
              : 'Could not toggle release note visibility.',
          )
        }
      }

      const contentUpdates: Record<string, unknown> = {}
      if (typeof rawArgs.title === 'string' && rawArgs.title.trim()) {
        contentUpdates.title = rawArgs.title.trim().slice(0, 120)
      }
      if (typeof rawArgs.body === 'string' && rawArgs.body.trim()) {
        contentUpdates.summary = rawArgs.body.trim().slice(0, 280)
      }
      if (rawArgs.version_label !== undefined) {
        const vl = typeof rawArgs.version_label === 'string' ? rawArgs.version_label.trim().slice(0, 32) : ''
        contentUpdates.version_label = vl || null
      }
      if (rawArgs.highlights !== undefined) {
        contentUpdates.highlights = sanitizeReleaseHighlights(rawArgs.highlights)
      }
      if (rawArgs.cta_label !== undefined || rawArgs.cta_url !== undefined) {
        const existingFirstCta = Array.isArray(existing.ctas) && existing.ctas[0] && typeof existing.ctas[0] === 'object'
          ? (existing.ctas[0] as { label?: string; url?: string })
          : null
        const mergedLabel = rawArgs.cta_label !== undefined ? rawArgs.cta_label : (existingFirstCta?.label ?? '')
        const mergedUrl = rawArgs.cta_url !== undefined ? rawArgs.cta_url : (existingFirstCta?.url ?? '')
        const clearingBoth =
          (rawArgs.cta_label === '' || rawArgs.cta_label === null) &&
          (rawArgs.cta_url === '' || rawArgs.cta_url === null || rawArgs.cta_url === undefined) ||
          (rawArgs.cta_url === '' || rawArgs.cta_url === null) &&
          (rawArgs.cta_label === '' || rawArgs.cta_label === null || rawArgs.cta_label === undefined)
        const ctas = clearingBoth ? [] : buildSanitizedReleaseCtas(mergedLabel, mergedUrl)
        contentUpdates.ctas = ctas
        contentUpdates.cta_label = ctas[0]?.label || null
        contentUpdates.cta_url = ctas[0]?.url || null
      }

      if (Object.keys(contentUpdates).length > 0) {
        contentUpdates.updated_at = new Date().toISOString()
        const { error: upErr } = await admin
          .from('product_updates')
          .update(contentUpdates)
          .eq('id', updateId)
          .eq('project_id', projectId)
        if (upErr) throw new Error('Failed to update release note content')
      }

      invalidateWidgetBootstrapCache({ projectId })

      const { data: refreshed } = await admin
        .from('product_updates')
        .select('id, title, summary, highlights, version_label, status, is_enabled, ctas, updated_at')
        .eq('id', updateId)
        .eq('project_id', projectId)
        .single()

      return { updated: true, release_note: refreshed }
    }

    case 'broadcast_release_note': {
      const updateId = assertUuid(String(rawArgs.update_id || ''), 'update_id')
      const dryRun = rawArgs.dry_run !== false

      const audience = await resolveProjectChangelogSubscribers({
        admin,
        projectId,
        ownerUserId: ctx.project.owner_user_id,
        updateId,
      })

      if (dryRun) {
        return {
          dry_run: true,
          update_id: updateId,
          audience: audience.summary,
          next_step: audience.summary.canBroadcast
            ? 'Call broadcast_release_note with dry_run: false to send this changelog email to subscribers.'
            : 'Email subscriber broadcasts require an active Pro plan ($19/mo).',
        }
      }

      const broadcast = await broadcastPublishedReleaseNote({
        admin,
        projectId,
        projectName: ctx.project.name,
        ownerUserId: ctx.project.owner_user_id,
        updateId,
      })

      return {
        dry_run: false,
        update_id: updateId,
        emails_sent: broadcast.sent,
        skipped_reason: broadcast.skippedReason || null,
      }
    }

    case 'list_webhooks': {
      const [{ data: projectRow }, { data: recentDeliveries }] = await Promise.all([
        admin.from('projects').select('webhooks').eq('id', projectId).maybeSingle(),
        admin
          .from('webhook_deliveries')
          .select('id, endpoint_id, kind, event, status, status_code, created_at')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false })
          .limit(25),
      ])
      return {
        webhooks: toSafeWebhookSummary(projectRow?.webhooks),
        recent_deliveries: recentDeliveries || [],
      }
    }

    case 'configure_webhook': {
      const rawChannel = String(rawArgs.channel || '').trim().toLowerCase()
      const channel = (rawChannel === 'custom' ? 'generic' : rawChannel) as WebhookKind
      if (!WEBHOOK_CHANNELS.includes(channel)) {
        throw new Error(`Invalid channel "${rawChannel}". Expected one of: slack, discord, github, generic`)
      }
      const { data: projectRow } = await admin
        .from('projects')
        .select('webhooks')
        .eq('id', projectId)
        .single()

      const normalized = normalizeWebhookConfig(projectRow?.webhooks)
      const group = normalized[channel]
      const endpoints = group?.endpoints ? [...group.endpoints] : []
      const endpointId = typeof rawArgs.endpoint_id === 'string' ? rawArgs.endpoint_id.trim() : ''
      const target = endpointId
        ? endpoints.find((ep) => ep.id === endpointId)
        : endpoints[0]
      if (!target) {
        throw new Error(`No configured ${channel} endpoint found. Add the HTTPS endpoint secret in Console -> Integrations first.`)
      }
      if (typeof rawArgs.enabled === 'boolean') target.enabled = rawArgs.enabled
      if (Array.isArray(rawArgs.filter_types)) {
        const types = rawArgs.filter_types
          .map((t) => String(t))
          .filter((t): t is 'bug' | 'idea' | 'praise' | 'question' => ['bug', 'idea', 'praise', 'question'].includes(t))
        target.rules = { ...(target.rules || {}), types }
      }

      const nextWebhooks = {
        ...normalized,
        [channel]: { endpoints },
      }

      const { entitlements } = await getUserEntitlementsOnly(ctx.project.owner_user_id)
      const activeEndpointCount = listWebhookEndpointStates(nextWebhooks).filter((s) => s.endpoint.enabled !== false).length
      if (
        entitlements.webhookEndpointLimit !== null &&
        activeEndpointCount > entitlements.webhookEndpointLimit
      ) {
        throw new Error(
          `Free plan allows up to ${entitlements.webhookEndpointLimit} active outbound webhook endpoint. Disable another endpoint first or upgrade to Pro ($19/mo) for unlimited webhooks.`,
        )
      }

      const { error } = await admin
        .from('projects')
        .update({ webhooks: nextWebhooks, updated_at: new Date().toISOString() })
        .eq('id', projectId)

      if (error) throw new Error('Failed to update webhook configuration')
      return {
        updated: true,
        channel,
        webhooks: toSafeWebhookSummary(nextWebhooks),
      }
    }

    case 'get_project_analytics': {
      const requestedDays = typeof rawArgs.days === 'number' ? rawArgs.days : undefined
      return computeProjectAnalytics({
        admin,
        ownerUserId: ctx.project.owner_user_id,
        projectId,
        projectName: ctx.project.name,
        requestedDays,
      })
    }

    default:
      throw new Error(`Unhandled control MCP tool: ${toolName}`)
  }
}
