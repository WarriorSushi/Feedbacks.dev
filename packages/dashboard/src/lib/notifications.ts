import { createHmac, timingSafeEqual } from 'node:crypto'
import { env, isEmailEnabled } from '@/lib/env'
import { createAdminSupabase } from '@/lib/supabase-server'
export { escapeEmailHtml } from './notification-html'
import { escapeEmailHtml, renderBrandedEmail } from './notification-html'
import type { Feedback, NotificationSettings, Project } from '@/lib/types'
import { hashEmailRecipient, shouldSuppressEmail } from './resend-webhooks'
import { classifyResendFailure } from './email-delivery-capability'
import { canUserReceiveEmailAlerts } from './billing'
import { checkScopedRateLimit, peekScopedRateLimitCount } from './rate-limit'
import {
  OWNER_HOURLY_ROLLUP_DAILY_LIMIT,
  OWNER_HOURLY_ROLLUP_WINDOW_SECONDS,
  OWNER_INSTANT_EMAIL_DAILY_LIMIT,
  OWNER_INSTANT_EMAIL_DAILY_WINDOW_SECONDS,
  OWNER_INSTANT_EMAIL_LIMIT,
  OWNER_INSTANT_EMAIL_WINDOW_SECONDS,
} from './board-anti-abuse'
import {
  buildPublicBoardReplyEmail,
  buildPublicBoardStatusEmail,
  mergePublicBoardSubscriberIds,
  type PublicBoardNotificationBoard,
  type PublicBoardNotificationFeedback,
} from './public-board-notifications'

interface EmailPayload {
  to: string
  subject: string
  html: string
  text: string
  unsubscribeUrl?: string
  category?: 'service' | 'optional'
}

function getUnsubscribeSecret(): string {
  return (
    process.env.INTEGRATION_SECRET_ENCRYPTION_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'feedbacks-local-unsubscribe-key'
  )
}

export function createEmailUnsubscribeToken(email: string): string {
  const normalized = email.trim().toLowerCase()
  const payload = Buffer.from(JSON.stringify({ e: normalized }), 'utf8').toString('base64url')
  const sig = createHmac('sha256', getUnsubscribeSecret()).update(payload).digest('base64url')
  return `${payload}.${sig}`
}

export function verifyEmailUnsubscribeToken(token: string | null | undefined): string | null {
  if (!token || typeof token !== 'string' || token.length > 600) return null
  const dot = token.indexOf('.')
  if (dot <= 0 || dot >= token.length - 1) return null
  const payload = token.slice(0, dot)
  const providedSig = token.slice(dot + 1)
  const expectedSig = createHmac('sha256', getUnsubscribeSecret()).update(payload).digest('base64url')
  const a = Buffer.from(providedSig, 'utf8')
  const b = Buffer.from(expectedSig, 'utf8')
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { e?: unknown }
    if (typeof parsed.e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parsed.e)) {
      return parsed.e.toLowerCase()
    }
    return null
  } catch {
    return null
  }
}

export function buildEmailUnsubscribeUrl(email: string): string {
  const origin = (env.NEXT_PUBLIC_APP_ORIGIN || 'https://app.feedbacks.dev').replace(/\/$/, '')
  return `${origin}/api/unsubscribe?token=${encodeURIComponent(createEmailUnsubscribeToken(email))}`
}

export async function sendResendEmail(payload: EmailPayload) {
  if (!isEmailEnabled()) return false
  const admin = await createAdminSupabase()
  const { data: suppression, error: suppressionError } = await admin
    .from('email_suppressions')
    .select('recipient_hash, reason')
    .eq('recipient_hash', hashEmailRecipient(payload.to))
    .maybeSingle()
  if (suppressionError) {
    throw new Error(`Could not check email suppression: ${suppressionError.message}`)
  }
  if (shouldSuppressEmail(suppression, payload.category || 'optional')) return false

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(10_000),
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.RESEND_FROM_EMAIL,
      to: [payload.to],
      subject: payload.subject,
      html: renderBrandedEmail({
        subject: payload.subject,
        contentHtml: payload.html,
        appOrigin: env.NEXT_PUBLIC_APP_ORIGIN,
        unsubscribeUrl: payload.unsubscribeUrl,
      }),
      text: payload.unsubscribeUrl
        ? `${payload.text}\n\nUnsubscribe: ${payload.unsubscribeUrl}`
        : payload.text,
      ...(payload.unsubscribeUrl
        ? {
            headers: {
              'List-Unsubscribe': `<${payload.unsubscribeUrl}>`,
              'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
            },
          }
        : {}),
    }),
  })

  const responseBody = await response.text()
  const occurredAt = new Date().toISOString()
  const recipientHashes = [hashEmailRecipient(payload.to)]
  if (!response.ok) {
    const reason = classifyResendFailure(response.status, responseBody)
    const { error: auditError } = await admin.from('email_delivery_events').insert({
      provider_event_id: `send:${crypto.randomUUID()}`,
      event_type: 'email.failed',
      occurred_at: occurredAt,
      recipient_hashes: recipientHashes,
      reason,
    })
    if (auditError) console.warn('Could not record failed email attempt', auditError.message)
    throw new Error(responseBody || `Resend failed with ${response.status}`)
  }

  let providerEmailId: string | null = null
  try {
    const parsed = JSON.parse(responseBody) as { id?: unknown }
    if (typeof parsed.id === 'string') providerEmailId = parsed.id
  } catch {
    // A successful response can still be treated as sent if its optional body is malformed.
  }
  const { error: auditError } = await admin.from('email_delivery_events').insert({
    provider_event_id: `send:${providerEmailId || crypto.randomUUID()}`,
    provider_email_id: providerEmailId,
    event_type: 'email.sent',
    occurred_at: occurredAt,
    recipient_hashes: recipientHashes,
  })
  if (auditError) console.warn('Could not record successful email attempt', auditError.message)

  return true
}

export async function getUserNotificationSettings(userId: string) {
  const admin = await createAdminSupabase()
  const [{ data: settingsRow }, { data: userRes }] = await Promise.all([
    admin
      .from('user_settings')
      .select('notification_settings')
      .eq('user_id', userId)
      .maybeSingle(),
    admin.auth.admin.getUserById(userId),
  ])

  const notificationSettings = (settingsRow?.notification_settings || {}) as NotificationSettings
  const emailAddress = notificationSettings.emailAddress || userRes.user?.email || null

  return {
    notificationSettings,
    emailAddress,
  }
}

export async function notifyProjectOwnerOfNewFeedback(
  project: Pick<Project, 'id' | 'name' | 'owner_user_id'>,
  feedback: Pick<Feedback, 'message' | 'type' | 'email' | 'url' | 'rating' | 'created_at'>,
) {
  try {
    if (!await canUserReceiveEmailAlerts(project.owner_user_id)) return
    const { notificationSettings, emailAddress } = await getUserNotificationSettings(project.owner_user_id)
    if (!notificationSettings.email || !emailAddress) return

    const admin = await createAdminSupabase()
    const dailyUsed = await peekScopedRateLimitCount(
      admin,
      'owner-email-daily-burst',
      project.id,
      OWNER_INSTANT_EMAIL_DAILY_WINDOW_SECONDS,
    )
    const enqueueCatchupRollup = async () => {
      await Promise.all([
        checkScopedRateLimit({
          admin,
          route: 'owner-email-hourly-pending',
          scopeKey: project.id,
          limit: 500,
          windowSeconds: 7200,
        }),
        checkScopedRateLimit({
          admin,
          route: 'owner-email-digest-pending',
          scopeKey: project.owner_user_id,
          limit: 1000,
          windowSeconds: 86400,
        }),
      ])
    }

    if (dailyUsed >= OWNER_INSTANT_EMAIL_DAILY_LIMIT) {
      await enqueueCatchupRollup()
      return
    }

    const hourlyBurst = await checkScopedRateLimit({
      admin,
      route: 'owner-email-burst',
      scopeKey: project.id,
      limit: OWNER_INSTANT_EMAIL_LIMIT,
      windowSeconds: OWNER_INSTANT_EMAIL_WINDOW_SECONDS,
    })
    if (!hourlyBurst.allowed) {
      await enqueueCatchupRollup()
      return
    }

    const dailyBurst = await checkScopedRateLimit({
      admin,
      route: 'owner-email-daily-burst',
      scopeKey: project.id,
      limit: OWNER_INSTANT_EMAIL_DAILY_LIMIT,
      windowSeconds: OWNER_INSTANT_EMAIL_DAILY_WINDOW_SECONDS,
    })
    if (!dailyBurst.allowed) {
      await enqueueCatchupRollup()
      return
    }

    const hittingBurstBrake = hourlyBurst.remaining === 0 || dailyBurst.remaining === 0
    const burstNoticeText = hittingBurstBrake
      ? '\n\nNote: To protect your inbox during traffic spikes, additional alerts for this project will be bundled into an hourly catch-up email.'
      : ''
    const burstNoticeHtml = hittingBurstBrake
      ? '<p style="margin:18px 0 0;color:#585D6E;font-size:12px;line-height:1.5;">To protect your inbox during traffic spikes, additional alerts for this project will be bundled into an hourly catch-up email.</p>'
      : ''

    const subject = `[feedbacks.dev] New ${feedback.type || 'feedback'} on ${project.name}`
    const safeProjectName = escapeEmailHtml(project.name)
    const safeType = escapeEmailHtml(feedback.type || 'feedback')
    const safeMessage = escapeEmailHtml(feedback.message)
    const safeReporterEmail = feedback.email ? escapeEmailHtml(feedback.email) : null
    const safeUrl = feedback.url ? escapeEmailHtml(feedback.url) : null
    const lines = [
      `Project: ${project.name}`,
      `Type: ${feedback.type || 'feedback'}`,
      `Message: ${feedback.message}`,
      feedback.email ? `Reporter email: ${feedback.email}` : null,
      feedback.url ? `URL: ${feedback.url}` : null,
      feedback.rating ? `Rating: ${feedback.rating}/5` : null,
      feedback.created_at ? `Created: ${feedback.created_at}` : null,
    ].filter(Boolean)

    await sendResendEmail({
      to: emailAddress,
      subject,
      text: `${lines.join('\n')}${burstNoticeText}`,
      unsubscribeUrl: buildEmailUnsubscribeUrl(emailAddress),
      html: `
        <h2 style="margin:0 0 12px;color:#171923;font-size:28px;line-height:1.18;">New feedback, ready to triage</h2>
        <p style="margin:0 0 24px;color:#585D6E;font-size:15px;line-height:1.6;">A new ${safeType} arrived on <strong style="color:#171923;">${safeProjectName}</strong>.</p>
        <div style="margin:0 0 24px;padding:20px;background:#F1F0E9;border:1px solid #DDDCD4;border-left:3px solid #346BCB;border-radius:1px;">
          <p style="margin:0 0 8px;color:#346BCB;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;">Feedback</p>
          <p style="margin:0;color:#171923;font-size:17px;line-height:1.6;">${safeMessage}</p>
        </div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 26px;border-top:1px solid #DDDCD4;">
          <tr><td style="padding:12px 0;border-bottom:1px solid #DDDCD4;color:#585D6E;font-size:12px;">Type</td><td align="right" style="padding:12px 0;border-bottom:1px solid #DDDCD4;color:#171923;font-size:13px;font-weight:700;">${safeType}</td></tr>
          ${feedback.rating ? `<tr><td style="padding:12px 0;border-bottom:1px solid #DDDCD4;color:#585D6E;font-size:12px;">Rating</td><td align="right" style="padding:12px 0;border-bottom:1px solid #DDDCD4;color:#171923;font-size:13px;font-weight:700;">${feedback.rating}/5</td></tr>` : ''}
          ${safeReporterEmail ? `<tr><td style="padding:12px 0;border-bottom:1px solid #DDDCD4;color:#585D6E;font-size:12px;">Reporter</td><td align="right" style="padding:12px 0;border-bottom:1px solid #DDDCD4;color:#171923;font-size:13px;font-weight:700;">${safeReporterEmail}</td></tr>` : ''}
          ${safeUrl ? `<tr><td style="padding:12px 0;border-bottom:1px solid #DDDCD4;color:#585D6E;font-size:12px;">Page</td><td align="right" style="max-width:340px;padding:12px 0;border-bottom:1px solid #DDDCD4;color:#171923;font-size:12px;word-break:break-all;">${safeUrl}</td></tr>` : ''}
        </table>
        <p style="margin:0;"><a href="${escapeEmailHtml(`${env.NEXT_PUBLIC_APP_ORIGIN}/feedback`)}" style="display:inline-block;padding:12px 18px;border-radius:1px;background:#346BCB;color:#FAF9F5;text-decoration:none;font-size:14px;font-weight:700;">Open feedback inbox</a></p>
        ${burstNoticeHtml}
      `,
    })
  } catch (error) {
    console.error('Failed to send new feedback notification', error)
  }
}

export async function notifyUserOfWebhookFailure(userId: string, projectName: string, endpointUrl: string) {
  try {
    if (!await canUserReceiveEmailAlerts(userId)) return
    const { notificationSettings, emailAddress } = await getUserNotificationSettings(userId)
    if (!notificationSettings.email || !notificationSettings.webhookFailures || !emailAddress) return

    const safeProjectName = escapeEmailHtml(projectName)
    const safeEndpointUrl = escapeEmailHtml(endpointUrl)
    await sendResendEmail({
      to: emailAddress,
      subject: `[feedbacks.dev] Webhook disabled for ${projectName}`,
      text: `An integration endpoint was auto-disabled after repeated failures.\n\nProject: ${projectName}\nEndpoint: ${endpointUrl}`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.5;">
          <h2>Webhook disabled for ${safeProjectName}</h2>
          <p>An integration endpoint was auto-disabled after repeated failures.</p>
          <p><strong>Endpoint:</strong> ${safeEndpointUrl}</p>
        </div>
      `,
    })
  } catch (error) {
    console.error('Failed to send webhook failure notification', error)
  }
}

export async function notifyUserOfBillingFailure(input: {
  userId: string
  billingEmail?: string | null
  reason?: string
}) {
  try {
    const { notificationSettings, emailAddress } = await getUserNotificationSettings(input.userId)
    const recipient = input.billingEmail || emailAddress
    if (!recipient || notificationSettings.billingFailures === false) return
    const reason = input.reason || 'A payment failed or your subscription needs attention.'
    const safeReason = escapeEmailHtml(reason)

    await sendResendEmail({
      to: recipient,
      category: 'service',
      subject: '[feedbacks.dev] Billing needs attention',
      text: `${reason}\n\nOpen Billing in feedbacks.dev to update your subscription.`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.5;">
          <h2>Billing needs attention</h2>
          <p>${safeReason}</p>
          <p>Open Billing in feedbacks.dev to review your plan, payment method, or renewal state.</p>
        </div>
      `,
    })
  } catch (error) {
    console.error('Failed to send billing failure notification', error)
  }
}

export async function notifyUserOfDowngradeGrace(input: {
  userId: string
  billingEmail?: string | null
  day: 1 | 2 | 3
  graceEndsAt: string
  freeProjectLimit: number
}) {
  try {
    const { emailAddress } = await getUserNotificationSettings(input.userId)
    const recipient = input.billingEmail || emailAddress
    if (!recipient) return false
    const endDate = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })
      .format(new Date(input.graceEndsAt))
    const messages = {
      1: {
        subject: 'Three days left on your Pro plan',
        heading: 'Your paid Pro access ends in three days',
        body: `Your Pro access is scheduled to move to Free ${endDate}. Your paid period or complimentary access remains active until then. If you stay on Free, your ${input.freeProjectLimit} most recently active projects remain live and additional projects are frozen, not deleted.`,
        action: 'Renew before the paid-through date to keep every project live without interruption.',
      },
      2: {
        subject: 'Two days left to keep every project live',
        heading: 'A quick heads-up about your workspace',
        body: `Your paid Pro period ends ${endDate}. At that time, Free limits apply automatically, including branding, usage quotas, routing limits, and project limits. Your full feedback history remains visible.`,
        action: 'Nothing is deleted. Renewing Pro restores all paid features immediately.',
      },
      3: {
        subject: 'Final paid day of Pro access',
        heading: 'Pro access ends today',
        body: `At ${endDate}, feedbacks.dev will move your workspace to Free. Your ${input.freeProjectLimit} most recently active projects stay live; extra projects are frozen and can be restored by upgrading.`,
        action: 'Renew before the deadline if you need uninterrupted collection across every project.',
      },
    } as const
    const message = messages[input.day]
    const billingUrl = `${env.NEXT_PUBLIC_APP_ORIGIN}/billing`
    await sendResendEmail({
      to: recipient,
      category: 'service',
      subject: `[feedbacks.dev] ${message.subject}`,
      text: `${message.heading}\n\n${message.body}\n\n${message.action}\n\nReview billing: ${billingUrl}`,
      html: `
        <div style="font-family:Arial,sans-serif;line-height:1.55;color:#171923;max-width:560px">
          <p style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#346BCB">Plan change notice, day ${input.day} of 3</p>
          <h2>${escapeEmailHtml(message.heading)}</h2>
          <p>${escapeEmailHtml(message.body)}</p>
          <p>${escapeEmailHtml(message.action)}</p>
          <p><a href="${escapeEmailHtml(billingUrl)}" style="display:inline-block;padding:10px 14px;border-radius:1px;background:#346BCB;color:#FAF9F5;text-decoration:none;font-weight:700">Review billing</a></p>
        </div>
      `,
    })
    return true
  } catch (error) {
    console.error('Failed to send downgrade warning notification', error)
    return false
  }
}

export type EarlyAdopterNoticeType =
  | 'feedback_window_open'
  | 'feedback_due'
  | 'grace_month_one'
  | 'grace_final_week'
  | 'programme_removed'
  | 'programme_completed'

export async function notifyEarlyAdopterWelcome(input: { email: string }) {
  const onboardingUrl = `${env.NEXT_PUBLIC_APP_ORIGIN}/auth?redirect=${encodeURIComponent('/dashboard?tour=1')}&email=${encodeURIComponent(input.email)}`
  try {
    return await sendResendEmail({
      to: input.email,
      category: 'service',
      subject: '[feedbacks.dev] Your Early Adopter place is ready to claim',
      text: `Your Early Adopter Programme claim is ready.\n\nSign in with this email and complete every step of the guided onboarding. When you finish, one of the remaining 100 places is confirmed and Pro activates automatically. Email submission alone does not consume a programme place.\n\nStart guided onboarding: ${onboardingUrl}`,
      html: `
        <div style="font-family:Arial,sans-serif;line-height:1.6;color:#171923;max-width:580px">
          <h2>Your Early Adopter place is ready to claim</h2>
          <p>Your programme claim is ready.</p>
          <p>Sign in with this email and complete every step of the guided onboarding. When you finish, one of the remaining 100 places is confirmed and Pro activates automatically. Email submission alone does not consume a programme place.</p>
          <p><a href="${escapeEmailHtml(onboardingUrl)}" style="display:inline-block;padding:11px 16px;border-radius:1px;background:#346BCB;color:#FAF9F5;text-decoration:none;font-weight:700">Start guided onboarding</a></p>
          <p style="color:#585D6E">Programme reminders are service emails for the benefit you requested. Marketing emails remain a separate choice.</p>
        </div>
      `,
    })
  } catch (error) {
    console.error('Failed to send Early Adopter Programme welcome', error)
    return false
  }
}

export async function notifyEarlyAdopterLifecycle(input: {
  email: string
  noticeType: EarlyAdopterNoticeType
  proMonthsEarned: number
  feedbackDueAt?: string | null
  graceEndsAt?: string | null
  programmeEndsAt?: string | null
}) {
  const programmeUrl = `${env.NEXT_PUBLIC_APP_ORIGIN}/early-adopter`
  const date = (value?: string | null) => value
    ? new Intl.DateTimeFormat('en', { dateStyle: 'long' }).format(new Date(value))
    : 'the date shown in your dashboard'
  const nextMonth = Math.min(12, input.proMonthsEarned + 1)
  const messages: Record<EarlyAdopterNoticeType, { subject: string; heading: string; body: string; action: string }> = {
    feedback_window_open: {
      subject: `Your feedback check-in is open: claim Pro month ${nextMonth}`,
      heading: 'Your monthly Early Adopter check-in is ready',
      body: `Tell us what is good, what is bad, and what should improve by ${date(input.feedbackDueAt)}. A complete response adds Pro month ${nextMonth} automatically.`,
      action: 'Send feedback and renew Pro',
    },
    feedback_due: {
      subject: 'Your Early Adopter feedback is due',
      heading: 'Your monthly check-in is now due',
      body: `You can still submit during the two-month grace period, which ends ${date(input.graceEndsAt)}. Pro does not renew until the check-in is complete.`,
      action: 'Complete the check-in',
    },
    grace_month_one: {
      subject: 'One month remains in your Early Adopter grace period',
      heading: 'There is still time to stay in the programme',
      body: `Your check-in is one month overdue. Submit it by ${date(input.graceEndsAt)} to claim Pro month ${nextMonth} and reset the monthly schedule.`,
      action: 'Send feedback and continue',
    },
    grace_final_week: {
      subject: 'Final week to keep your Early Adopter place',
      heading: 'Your programme grace period ends soon',
      body: `Submit your product feedback by ${date(input.graceEndsAt)} to remain in the Early Adopter Programme. If no check-in arrives, the membership ends automatically. Your projects and feedback are never deleted by this change.`,
      action: 'Submit before the deadline',
    },
    programme_removed: {
      subject: 'Your Early Adopter Programme membership has ended',
      heading: 'The feedback grace period has ended',
      body: 'We did not receive the overdue monthly check-in before the two-month grace deadline, so the Early Adopter Programme benefit is now closed. Your account, projects, and feedback remain intact under the normal plan.',
      action: 'View your account',
    },
    programme_completed: {
      subject: 'You completed the feedbacks.dev Early Adopter Programme',
      heading: 'Thank you for completing all 12 months',
      body: `Your final programme month ended ${date(input.programmeEndsAt)}. Your feedback helped shape the product, and your account now continues on its normal Free or paid plan.`,
      action: 'Open feedbacks.dev',
    },
  }
  const message = messages[input.noticeType]

  try {
    return await sendResendEmail({
      to: input.email,
      category: 'service',
      subject: `[feedbacks.dev] ${message.subject}`,
      text: `${message.heading}\n\n${message.body}\n\n${message.action}: ${programmeUrl}`,
      html: `
        <div style="font-family:Arial,sans-serif;line-height:1.6;color:#171923;max-width:580px">
          <h2>${escapeEmailHtml(message.heading)}</h2>
          <p>${escapeEmailHtml(message.body)}</p>
          <p><a href="${escapeEmailHtml(programmeUrl)}" style="display:inline-block;padding:11px 16px;border-radius:1px;background:#346BCB;color:#FAF9F5;text-decoration:none;font-weight:700">${escapeEmailHtml(message.action)}</a></p>
          <p style="color:#585D6E">These service emails explain the Pro benefit you enrolled in. Marketing emails remain a separate choice.</p>
        </div>
      `,
    })
  } catch (error) {
    console.error('Failed to send Early Adopter Programme notification', error)
    return false
  }
}

async function getPublicBoardRecipientEmails(input: {
  boardId: string
  feedbackId: string
  excludeUserId?: string | null
}) {
  const admin = await createAdminSupabase()
  // Check the board/project owner's Pro entitlement (NOT each end-user watcher/follower).
  const { data: boardRow } = await admin
    .from('public_board_settings')
    .select('project_id')
    .eq('id', input.boardId)
    .maybeSingle()

  if (boardRow?.project_id) {
    const { data: projectRow } = await admin
      .from('projects')
      .select('owner_user_id')
      .eq('id', boardRow.project_id)
      .maybeSingle()
    if (!projectRow?.owner_user_id || !(await canUserReceiveEmailAlerts(projectRow.owner_user_id))) {
      return []
    }
  } else {
    return []
  }

  const [{ data: follows }, { data: watches }] = await Promise.all([
    admin.from('board_follows').select('user_id').eq('board_id', input.boardId),
    admin.from('feedback_watches').select('user_id').eq('feedback_id', input.feedbackId),
  ])

  const userIds = mergePublicBoardSubscriberIds({
    followUserIds: ((follows || []) as Array<{ user_id: string }>).map((row) => row.user_id),
    watchUserIds: ((watches || []) as Array<{ user_id: string }>).map((row) => row.user_id),
    excludeUserId: input.excludeUserId,
  })

  const emailResults = await Promise.all(
    userIds.map(async (userId) => {
      const { data: settingsRow } = await admin
        .from('user_settings')
        .select('notification_settings')
        .eq('user_id', userId)
        .maybeSingle()
      const settings = (settingsRow?.notification_settings || {}) as NotificationSettings
      if (settings.email === false) return null

      const { data } = await admin.auth.admin.getUserById(userId)
      return settings.emailAddress || data.user?.email || null
    }),
  )

  return Array.from(new Set(emailResults.filter((email): email is string => Boolean(email))))
}

export async function notifyPublicBoardSubscribersOfStatusChange(input: {
  board: PublicBoardNotificationBoard
  feedback: PublicBoardNotificationFeedback
  oldStatus?: string | null
  newStatus: string
  actorUserId?: string | null
  excludeEmails?: Set<string>
}) {
  if (!isEmailEnabled()) return { sent: 0 }
  if (input.oldStatus === input.newStatus) return { sent: 0 }

  try {
    const rawRecipients = await getPublicBoardRecipientEmails({
      boardId: input.board.id,
      feedbackId: input.feedback.id,
      excludeUserId: input.actorUserId,
    })
    const recipients = input.excludeEmails && input.excludeEmails.size > 0
      ? rawRecipients.filter((email) => !input.excludeEmails!.has(email.trim().toLowerCase()))
      : rawRecipients
    if (recipients.length === 0) return { sent: 0 }

    const { subject, text, html } = buildPublicBoardStatusEmail({
      appOrigin: env.NEXT_PUBLIC_APP_ORIGIN,
      board: input.board,
      feedback: input.feedback,
      oldStatus: input.oldStatus,
      newStatus: input.newStatus,
    })

    const results = await Promise.allSettled(
      recipients.map((to) =>
        sendResendEmail({
          to,
          subject,
          text,
          html,
          unsubscribeUrl: buildEmailUnsubscribeUrl(to),
        }),
      ),
    )
    return { sent: results.filter((result) => result.status === 'fulfilled' && result.value === true).length }
  } catch (error) {
    console.error('Failed to send public board status notifications', error)
    return { sent: 0 }
  }
}

export async function notifyPublicBoardSubscribersOfTeamReply(input: {
  board: PublicBoardNotificationBoard
  feedback: PublicBoardNotificationFeedback
  replyContent: string
  actorUserId?: string | null
}) {
  if (!isEmailEnabled()) return { sent: 0 }

  try {
    const recipients = await getPublicBoardRecipientEmails({
      boardId: input.board.id,
      feedbackId: input.feedback.id,
      excludeUserId: input.actorUserId,
    })
    if (recipients.length === 0) return { sent: 0 }

    const { subject, text, html } = buildPublicBoardReplyEmail({
      appOrigin: env.NEXT_PUBLIC_APP_ORIGIN,
      board: input.board,
      feedback: input.feedback,
      replyContent: input.replyContent,
    })

    const results = await Promise.allSettled(
      recipients.map((to) =>
        sendResendEmail({
          to,
          subject,
          text,
          html,
          unsubscribeUrl: buildEmailUnsubscribeUrl(to),
        }),
      ),
    )
    return { sent: results.filter((result) => result.status === 'fulfilled' && result.value === true).length }
  } catch (error) {
    console.error('Failed to send public board reply notifications', error)
    return { sent: 0 }
  }
}

interface DigestFeedbackRow {
  id: string
  message: string
  type: string | null
  created_at: string
  project_id: string
}

interface DigestProjectRow {
  id: string
  name: string
}

export async function sendHourlyProjectFeedbackRollup(input: {
  ownerUserId: string
  projectId: string
  projectName: string
  windowStart: string
  windowEnd: string
}): Promise<{ sent: boolean; count: number; steppedDownToDaily?: boolean }> {
  try {
    if (!await canUserReceiveEmailAlerts(input.ownerUserId)) {
      return { sent: false, count: 0 }
    }
    const { notificationSettings, emailAddress } = await getUserNotificationSettings(input.ownerUserId)
    if (!notificationSettings.email || !emailAddress) {
      return { sent: false, count: 0 }
    }

    const admin = await createAdminSupabase()
    const rollupBudget = await checkScopedRateLimit({
      admin,
      route: 'owner-email-hourly-rollup-daily',
      scopeKey: input.projectId,
      limit: OWNER_HOURLY_ROLLUP_DAILY_LIMIT,
      windowSeconds: OWNER_HOURLY_ROLLUP_WINDOW_SECONDS,
    })
    if (!rollupBudget.allowed) {
      return { sent: false, count: 0, steppedDownToDaily: true }
    }

    const { data: rows, count } = await admin
      .from('feedback')
      .select('id, message, type, email, created_at', { count: 'exact' })
      .eq('project_id', input.projectId)
      .eq('is_archived', false)
      .gte('created_at', input.windowStart)
      .lt('created_at', input.windowEnd)
      .order('created_at', { ascending: false })
      .limit(50)

    const items = (rows || []) as Array<{ id: string; message: string; type: string | null; email: string | null; created_at: string }>
    const totalCount = typeof count === 'number' && count > 0 ? count : items.length
    if (items.length === 0 || totalCount === 0) {
      return { sent: false, count: 0 }
    }

    const safeProjectName = escapeEmailHtml(input.projectName)
    const previewItems = items.slice(0, 8)
    const remaining = Math.max(0, totalCount - previewItems.length)
    const stepDownNoteText = rollupBudget.remaining === 0
      ? '\n\nNote: This project hit its daily hourly-rollup cap. Further bursts today will bundle into your daily digest.'
      : ''
    const stepDownNoteHtml = rollupBudget.remaining === 0
      ? '<p style="margin:18px 0 0;color:#585D6E;font-size:12px;line-height:1.5;">This project hit its daily hourly-rollup cap. Further bursts today will bundle into your daily digest.</p>'
      : ''

    const htmlList = previewItems
      .map((item) => {
        const typeLabel = escapeEmailHtml(item.type || 'feedback')
        const msg = escapeEmailHtml(item.message.slice(0, 220))
        return `<li style="margin:0 0 10px;color:#171923;font-size:14px;line-height:1.5;"><strong style="color:#346BCB;text-transform:uppercase;font-size:11px;letter-spacing:.06em;">${typeLabel}</strong>: ${msg}</li>`
      })
      .join('')
    const textList = previewItems
      .map((item) => `- [${item.type || 'feedback'}] ${item.message.slice(0, 220)}`)
      .join('\n')

    const subject = `[feedbacks.dev] ${totalCount} recent feedback${totalCount === 1 ? '' : 's'} on ${input.projectName} (hourly rollup)`
    await sendResendEmail({
      to: emailAddress,
      subject,
      unsubscribeUrl: buildEmailUnsubscribeUrl(emailAddress),
      text: `Hourly catch-up rollup for ${input.projectName} (${totalCount} items)\n\n${textList}${remaining > 0 ? `\n+${remaining} more in your inbox.` : ''}${stepDownNoteText}`,
      html: `
        <h2 style="margin:0 0 10px;color:#171923;font-size:24px;line-height:1.2;">Hourly catch-up rollup</h2>
        <p style="margin:0 0 18px;color:#585D6E;font-size:15px;line-height:1.6;"><strong style="color:#171923;">${safeProjectName}</strong> received ${totalCount} feedback item${totalCount === 1 ? '' : 's'} in the last hour.</p>
        <div style="margin:0 0 22px;padding:18px;background:#F1F0E9;border:1px solid #DDDCD4;border-left:3px solid #346BCB;border-radius:1px;">
          <ul style="margin:0;padding-left:18px;">${htmlList}</ul>
          ${remaining > 0 ? `<p style="margin:8px 0 0;color:#585D6E;font-size:12px;">+${remaining} more in your inbox.</p>` : ''}
        </div>
        <p style="margin:0;"><a href="${escapeEmailHtml(`${env.NEXT_PUBLIC_APP_ORIGIN}/feedback`)}" style="display:inline-block;padding:12px 18px;border-radius:1px;background:#346BCB;color:#FAF9F5;text-decoration:none;font-size:14px;font-weight:700;">Open feedback inbox</a></p>
        ${stepDownNoteHtml}
      `,
    })

    return { sent: true, count: totalCount }
  } catch (error) {
    console.error('Failed to send hourly project feedback rollup', error)
    return { sent: false, count: 0 }
  }
}

export async function sendDailyFeedbackDigest(
  userId: string,
  windowStart: string,
  windowEnd: string,
  options?: { allowBurstFallback?: boolean },
) {
  try {
    if (!await canUserReceiveEmailAlerts(userId)) {
      return { sent: false as const, count: 0 }
    }
    const { notificationSettings, emailAddress } = await getUserNotificationSettings(userId)
    const digestEligible = Boolean(
      notificationSettings.dailyDigest ||
      (options?.allowBurstFallback === true && notificationSettings.email === true),
    )
    if (!digestEligible || !emailAddress) {
      return { sent: false as const, count: 0 }
    }

    const admin = await createAdminSupabase()
    const { data: projects } = await admin
      .from('projects')
      .select('id, name, settings')
      .eq('owner_user_id', userId)
      .eq('environment', 'production')
      .is('quarantined_at', null)

    const ownedProjects = ((projects || []) as Array<DigestProjectRow & { settings?: Record<string, unknown> | null }>)
      .filter((project) => project.settings?.internal_feedback_project !== true)
    if (ownedProjects.length === 0) {
      return { sent: false as const, count: 0 }
    }

    const projectIds = ownedProjects.map((project) => project.id)
    const { data: feedbackRows } = await admin
      .from('feedback')
      .select('id, message, type, created_at, project_id')
      .in('project_id', projectIds)
      .eq('is_archived', false)
      .gte('created_at', windowStart)
      .lt('created_at', windowEnd)
      .order('created_at', { ascending: false })

    const feedback = (feedbackRows || []) as DigestFeedbackRow[]
    if (feedback.length === 0) {
      return { sent: false as const, count: 0 }
    }

    const projectNameById = new Map(ownedProjects.map((project) => [project.id, project.name]))
    const grouped = new Map<string, DigestFeedbackRow[]>()
    for (const item of feedback) {
      const next = grouped.get(item.project_id) || []
      next.push(item)
      grouped.set(item.project_id, next)
    }

    const htmlSections = Array.from(grouped.entries())
      .map(([projectId, items]) => {
        const title = escapeEmailHtml(projectNameById.get(projectId) || 'Project')
        const list = items
          .slice(0, 5)
          .map((item) => `<li><strong>${escapeEmailHtml(item.type || 'feedback')}:</strong> ${escapeEmailHtml(item.message)}</li>`)
          .join('')
        const extra = items.length > 5 ? `<p style="color:#6b7280;">+${items.length - 5} more</p>` : ''
        return `<div style="margin-bottom:20px;"><h3>${title} (${items.length})</h3><ul>${list}</ul>${extra}</div>`
      })
      .join('')

    const textSections = Array.from(grouped.entries())
      .map(([projectId, items]) => {
        const title = projectNameById.get(projectId) || 'Project'
        const lines = items
          .slice(0, 5)
          .map((item) => `- ${item.type || 'feedback'}: ${item.message}`)
          .join('\n')
        const extra = items.length > 5 ? `\n+${items.length - 5} more` : ''
        return `${title} (${items.length})\n${lines}${extra}`
      })
      .join('\n\n')

    await sendResendEmail({
      to: emailAddress,
      subject: `[feedbacks.dev] Daily feedback digest (${feedback.length})`,
      unsubscribeUrl: buildEmailUnsubscribeUrl(emailAddress),
      text: `Feedback received between ${windowStart} and ${windowEnd}\n\n${textSections}`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.5;">
          <h2>Daily feedback digest</h2>
          <p>Feedback received between ${windowStart} and ${windowEnd}.</p>
          ${htmlSections}
        </div>
      `,
    })

    return { sent: true as const, count: feedback.length }
  } catch (error) {
    console.error('Failed to send daily feedback digest', error)
    return { sent: false as const, count: 0 }
  }
}

/**
 * Safely notify feedback requesters when a signal or feedback item ships.
 * Strictly enforces Pro server-side entitlement on the project owner and
 * returns only aggregate delivery counts (never plaintext recipient emails).
 */
export async function notifyRequestersOfShippedFeedback(input: {
  projectOwnerUserId: string
  projectName: string
  title: string
  releaseSummary: string
  recipientEmails: string[]
  boardUrl?: string | null
}): Promise<{ sent: number; gated: boolean }> {
  if (!isEmailEnabled()) return { sent: 0, gated: false }
  const entitled = await canUserReceiveEmailAlerts(input.projectOwnerUserId)
  if (!entitled) return { sent: 0, gated: true }

  const uniqueEmails = Array.from(
    new Set(
      input.recipientEmails
        .map((email) => email.trim().toLowerCase())
        .filter((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)),
    ),
  ).slice(0, 50)

  if (uniqueEmails.length === 0) return { sent: 0, gated: false }

  const safeProjectName = escapeEmailHtml(input.projectName)
  const safeTitle = escapeEmailHtml(input.title)
  const safeSummary = escapeEmailHtml(input.releaseSummary)
  const safeBoardUrl = input.boardUrl ? escapeEmailHtml(input.boardUrl) : null

  const subject = `[${input.projectName}] Shipped: ${input.title.slice(0, 90)}`
  const text = [
    `Good news from ${input.projectName}.`,
    `An item you reported or requested has shipped: ${input.title}`,
    '',
    input.releaseSummary,
    safeBoardUrl ? `\nView updates: ${input.boardUrl}` : '',
  ].join('\n').trim()

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1E1E1E;">
      <p style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #03AA5C; margin: 0 0 8px;">Shipped</p>
      <h2 style="margin: 0 0 12px; font-size: 22px; line-height: 1.25;">${safeTitle}</h2>
      <p style="margin: 0 0 16px; color: #3D3D3D;">${safeSummary}</p>
      <p style="margin: 0 0 20px; font-size: 13px; color: #666666;">Thanks for sharing feedback with <strong>${safeProjectName}</strong>.</p>
      ${safeBoardUrl ? `<p style="margin: 0;"><a href="${safeBoardUrl}" style="display:inline-block;padding:10px 16px;border-radius:1px;background:#346BCB;color:#FAF9F5;text-decoration:none;font-weight:700;font-size:13px;">View public roadmap</a></p>` : ''}
    </div>
  `

  const settled = await Promise.allSettled(
    uniqueEmails.map((to) =>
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
  return { sent, gated: false }
}
