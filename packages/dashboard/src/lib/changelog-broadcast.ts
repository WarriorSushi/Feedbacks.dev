import type { SupabaseClient } from '@supabase/supabase-js'
import { canUserReceiveEmailAlerts } from './billing'
import { env, isEmailEnabled } from './env'
import { escapeEmailHtml } from './notification-html'
import { buildEmailUnsubscribeUrl, sendResendEmail } from './notifications'
import { hashEmailRecipient } from './resend-webhooks'
import type { NotificationSettings } from './types'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export interface ChangelogAudienceSummary {
  totalSubscribers: number
  boardFollowers: number
  emailSubscribers: number
  canBroadcast: boolean
  emailDeliveryConfigured: boolean
  alreadyBroadcast: boolean
}

export async function subscribeEmailToProjectBoard(input: {
  admin: SupabaseClient
  projectId: string
  email: string
  source?: 'public_board' | 'changelog'
}): Promise<{ ok: boolean; alreadySubscribed?: boolean }> {
  const normalized = input.email.trim().toLowerCase()
  if (!EMAIL_RE.test(normalized) || normalized.length > 254) {
    return { ok: false }
  }
  const emailHash = hashEmailRecipient(normalized)
  const externalId = `board_sub:${emailHash.slice(0, 32)}`
  const now = new Date().toISOString()

  // Clear prior voluntary unsubscribe (never clear hard bounce or spam complaint suppressions)
  await input.admin
    .from('email_suppressions')
    .update({
      reason: 'resubscribed',
      provider_event_id: `resubscribe:${crypto.randomUUID()}`,
      last_event_at: now,
      updated_at: now,
    })
    .eq('recipient_hash', emailHash)
    .eq('reason', 'user_unsubscribed')

  const { data: existing } = await input.admin
    .from('end_users')
    .select('id, traits')
    .eq('project_id', input.projectId)
    .eq('external_id', externalId)
    .maybeSingle()

  const prevTraits =
    existing?.traits && typeof existing.traits === 'object' && !Array.isArray(existing.traits)
      ? (existing.traits as Record<string, unknown>)
      : {}
  const alreadySubscribed = prevTraits.board_subscribed === true

  if (existing?.id) {
    await input.admin
      .from('end_users')
      .update({
        email: normalized,
        last_seen_at: now,
        traits: {
          ...prevTraits,
          board_subscribed: true,
          subscribed_at: prevTraits.subscribed_at || now,
          source: input.source || 'public_board',
        },
      })
      .eq('id', existing.id)
  } else {
    await input.admin.from('end_users').insert({
      project_id: input.projectId,
      external_id: externalId,
      email: normalized,
      first_seen_at: now,
      last_seen_at: now,
      traits: {
        board_subscribed: true,
        subscribed_at: now,
        source: input.source || 'public_board',
      },
    })
  }

  return { ok: true, alreadySubscribed }
}

export async function resolveProjectChangelogSubscribers(input: {
  admin: SupabaseClient
  projectId: string
  ownerUserId: string
  updateId?: string
}): Promise<{
  emails: string[]
  summary: ChangelogAudienceSummary
}> {
  const [canBroadcast, { data: projectRow }, { data: board }, { data: endUsers }] = await Promise.all([
    canUserReceiveEmailAlerts(input.ownerUserId),
    input.admin.from('projects').select('settings').eq('id', input.projectId).maybeSingle(),
    input.admin
      .from('public_board_settings')
      .select('id')
      .eq('project_id', input.projectId)
      .maybeSingle(),
    input.admin
      .from('end_users')
      .select('email, traits')
      .eq('project_id', input.projectId)
      .not('email', 'is', null)
      .limit(500),
  ])

  const projectSettings =
    projectRow?.settings && typeof projectRow.settings === 'object' && !Array.isArray(projectRow.settings)
      ? (projectRow.settings as Record<string, unknown>)
      : {}
  const sentIds = Array.isArray(projectSettings.sent_release_broadcasts)
    ? projectSettings.sent_release_broadcasts.filter((v): v is string => typeof v === 'string')
    : []
  const alreadyBroadcast = Boolean(input.updateId && sentIds.includes(input.updateId))

  const emailSubSet = new Set<string>()
  for (const row of (endUsers || []) as Array<{ email: string | null; traits: unknown }>) {
    if (!row.email) continue
    const traits =
      row.traits && typeof row.traits === 'object' && !Array.isArray(row.traits)
        ? (row.traits as Record<string, unknown>)
        : {}
    if (traits.board_subscribed === true) {
      const clean = row.email.trim().toLowerCase()
      if (EMAIL_RE.test(clean)) emailSubSet.add(clean)
    }
  }

  const followerSet = new Set<string>()
  if (board?.id) {
    const { data: follows } = await input.admin
      .from('board_follows')
      .select('user_id')
      .eq('board_id', board.id)
      .limit(200)
    const userIds = Array.from(
      new Set(((follows || []) as Array<{ user_id: string }>).map((f) => f.user_id).filter((uid) => uid && uid !== input.ownerUserId)),
    )
    const resolved = await Promise.all(
      userIds.map(async (uid) => {
        const [{ data: settingsRow }, { data: authRes }] = await Promise.all([
          input.admin.from('user_settings').select('notification_settings').eq('user_id', uid).maybeSingle(),
          input.admin.auth.admin.getUserById(uid),
        ])
        const ns = (settingsRow?.notification_settings || {}) as NotificationSettings
        if (ns.email === false) return null
        const candidate = (ns.emailAddress || authRes.user?.email || '').trim().toLowerCase()
        return EMAIL_RE.test(candidate) ? candidate : null
      }),
    )
    for (const em of resolved) {
      if (em) followerSet.add(em)
    }
  }

  const combined = Array.from(new Set([...followerSet, ...emailSubSet]))
  let activeEmails = combined
  if (combined.length > 0) {
    const hashes = combined.map((em) => hashEmailRecipient(em))
    const { data: suppressions } = await input.admin
      .from('email_suppressions')
      .select('recipient_hash')
      .in('recipient_hash', hashes)
      .neq('reason', 'resubscribed')
    const suppressedSet = new Set(((suppressions || []) as Array<{ recipient_hash: string }>).map((s) => s.recipient_hash))
    activeEmails = combined.filter((em) => !suppressedSet.has(hashEmailRecipient(em)))
  }

  return {
    emails: activeEmails.slice(0, 200),
    summary: {
      totalSubscribers: activeEmails.length,
      boardFollowers: followerSet.size,
      emailSubscribers: emailSubSet.size,
      canBroadcast,
      emailDeliveryConfigured: isEmailEnabled(),
      alreadyBroadcast,
    },
  }
}

function buildReleaseNoteEmailContent(input: {
  projectName: string
  versionLabel?: string | null
  title: string
  summary: string
  highlights?: string[] | null
  ctaLabel?: string | null
  ctaUrl?: string | null
  boardUrl?: string | null
  isTest?: boolean
}) {
  const prefix = input.isTest ? '[TEST] ' : ''
  const versionBadge = input.versionLabel ? `${input.versionLabel} · ` : ''
  const subject = `${prefix}[${input.projectName}] What's New: ${input.title.slice(0, 88)}`
  const highlights = (input.highlights || []).filter((h) => typeof h === 'string' && h.trim()).slice(0, 8)
  const primaryUrl = input.ctaUrl && /^https?:\/\//i.test(input.ctaUrl)
    ? input.ctaUrl
    : input.boardUrl || env.NEXT_PUBLIC_APP_ORIGIN
  const primaryLabel = input.ctaLabel?.trim() || (input.boardUrl ? 'View public changelog' : 'Read release note')

  const text = [
    input.isTest ? 'TEST PREVIEW (only sent to you)' : `${input.projectName} published a new product update.`,
    '',
    `${versionBadge}${input.title}`,
    input.summary,
    ...(highlights.length > 0 ? ['', ...highlights.map((h) => `* ${h}`)] : []),
    primaryUrl ? `\n${primaryLabel}: ${primaryUrl}` : '',
  ].join('\n').trim()

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #171923;">
      ${input.isTest ? '<p style="margin:0 0 12px;padding:8px 12px;background:#F4F3EC;border:1px solid #DDDCD4;font-size:12px;color:#4A4F5E;"><strong>Test preview:</strong> This sample email was sent only to your account address.</p>' : ''}
      ${input.versionLabel ? `<p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#346BCB;">${escapeEmailHtml(input.versionLabel)}</p>` : ''}
      <h2 style="margin:0 0 12px;font-size:24px;line-height:1.22;color:#171923;">${escapeEmailHtml(input.title)}</h2>
      <p style="margin:0 0 18px;font-size:15px;color:#3D4250;">${escapeEmailHtml(input.summary)}</p>
      ${
        highlights.length > 0
          ? `<ul style="margin:0 0 22px;padding-left:20px;color:#3D4250;font-size:14px;line-height:1.65;">${highlights
              .map((item) => `<li style="margin-bottom:6px;">${escapeEmailHtml(item)}</li>`)
              .join('')}</ul>`
          : ''
      }
      ${
        primaryUrl
          ? `<p style="margin:0;"><a href="${escapeEmailHtml(primaryUrl)}" style="display:inline-block;padding:11px 18px;border-radius:1px;background:#346BCB;color:#FAF9F5;text-decoration:none;font-weight:700;font-size:13px;">${escapeEmailHtml(primaryLabel)}</a></p>`
          : ''
      }
    </div>
  `

  return { subject, text, html }
}

export async function sendTestReleaseNoteEmail(input: {
  admin: SupabaseClient
  projectId: string
  projectName: string
  updateId: string
  recipientEmail: string
}): Promise<{ sent: boolean; reason?: string }> {
  if (!isEmailEnabled()) {
    return { sent: false, reason: 'Email delivery is not configured on this server (RESEND_API_KEY).' }
  }
  const cleanRecipient = input.recipientEmail.trim().toLowerCase()
  if (!EMAIL_RE.test(cleanRecipient)) {
    return { sent: false, reason: 'No valid account email found.' }
  }

  const [{ data: note }, { data: board }] = await Promise.all([
    input.admin
      .from('product_updates')
      .select('id, title, summary, highlights, version_label, cta_label, cta_url')
      .eq('project_id', input.projectId)
      .eq('id', input.updateId)
      .maybeSingle(),
    input.admin
      .from('public_board_settings')
      .select('slug, enabled')
      .eq('project_id', input.projectId)
      .maybeSingle(),
  ])

  if (!note) return { sent: false, reason: 'Release note not found.' }
  const boardUrl = board?.enabled && board.slug
    ? `${env.NEXT_PUBLIC_APP_ORIGIN.replace(/\/$/, '')}/p/${board.slug}?tab=changelog`
    : null

  const { subject, text, html } = buildReleaseNoteEmailContent({
    projectName: input.projectName,
    versionLabel: note.version_label,
    title: note.title,
    summary: note.summary,
    highlights: note.highlights,
    ctaLabel: note.cta_label,
    ctaUrl: note.cta_url,
    boardUrl,
    isTest: true,
  })

  const ok = await sendResendEmail({
    to: cleanRecipient,
    subject,
    text,
    html,
  })
  return { sent: ok }
}

export async function broadcastPublishedReleaseNote(input: {
  admin: SupabaseClient
  projectId: string
  projectName: string
  ownerUserId: string
  updateId: string
}): Promise<{ sent: number; skippedReason?: string }> {
  if (!isEmailEnabled()) {
    return { sent: 0, skippedReason: 'email_not_configured' }
  }

  const audience = await resolveProjectChangelogSubscribers({
    admin: input.admin,
    projectId: input.projectId,
    ownerUserId: input.ownerUserId,
    updateId: input.updateId,
  })

  if (!audience.summary.canBroadcast) {
    return { sent: 0, skippedReason: 'plan_gated' }
  }
  if (audience.summary.alreadyBroadcast) {
    return { sent: 0, skippedReason: 'already_broadcast' }
  }
  if (audience.emails.length === 0) {
    return { sent: 0, skippedReason: 'no_subscribers' }
  }

  const [{ data: note }, { data: board }, { data: projectRow }] = await Promise.all([
    input.admin
      .from('product_updates')
      .select('id, status, is_enabled, title, summary, highlights, version_label, cta_label, cta_url, published_at, expires_at')
      .eq('project_id', input.projectId)
      .eq('id', input.updateId)
      .maybeSingle(),
    input.admin
      .from('public_board_settings')
      .select('slug, enabled')
      .eq('project_id', input.projectId)
      .maybeSingle(),
    input.admin.from('projects').select('settings, updated_at, plan_frozen_at').eq('id', input.projectId).maybeSingle(),
  ])

  if (projectRow?.plan_frozen_at) {
    return { sent: 0, skippedReason: 'project_frozen' }
  }
  if (!note || note.status !== 'published' || !note.is_enabled) {
    return { sent: 0, skippedReason: 'not_published' }
  }
  const nowMs = Date.now()
  if (note.published_at && Date.parse(String(note.published_at)) > nowMs) {
    return { sent: 0, skippedReason: 'scheduled_for_future' }
  }
  if (note.expires_at && Date.parse(String(note.expires_at)) <= nowMs) {
    return { sent: 0, skippedReason: 'expired' }
  }

  // Record idempotency marker via optimistic CAS BEFORE fanout so concurrent retries cannot double-send
  const prevSettings =
    projectRow?.settings && typeof projectRow.settings === 'object' && !Array.isArray(projectRow.settings)
      ? (projectRow.settings as Record<string, unknown>)
      : {}
  const prevSent = Array.isArray(prevSettings.sent_release_broadcasts)
    ? prevSettings.sent_release_broadcasts.filter((v): v is string => typeof v === 'string')
    : []
  if (prevSent.includes(input.updateId)) {
    return { sent: 0, skippedReason: 'already_broadcast' }
  }
  const nextSent = [...prevSent, input.updateId].slice(-200)
  let claimQuery = input.admin
    .from('projects')
    .update({
      settings: {
        ...prevSettings,
        sent_release_broadcasts: nextSent,
      },
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.projectId)
  if (projectRow?.updated_at) {
    claimQuery = claimQuery.eq('updated_at', projectRow.updated_at)
  }
  const { data: claimed } = await claimQuery.select('id').maybeSingle()
  if (!claimed) {
    return { sent: 0, skippedReason: 'already_broadcast' }
  }

  const boardUrl = board?.enabled && board.slug
    ? `${env.NEXT_PUBLIC_APP_ORIGIN.replace(/\/$/, '')}/p/${board.slug}?tab=changelog`
    : null

  const { subject, text, html } = buildReleaseNoteEmailContent({
    projectName: input.projectName,
    versionLabel: note.version_label,
    title: note.title,
    summary: note.summary,
    highlights: note.highlights,
    ctaLabel: note.cta_label,
    ctaUrl: note.cta_url,
    boardUrl,
    isTest: false,
  })

  const settled = await Promise.allSettled(
    audience.emails.map((to) =>
      sendResendEmail({
        to,
        subject,
        text,
        html,
        unsubscribeUrl: buildEmailUnsubscribeUrl(to),
      }),
    ),
  )
  const sent = settled.filter((r) => r.status === 'fulfilled' && r.value === true).length
  return { sent }
}
