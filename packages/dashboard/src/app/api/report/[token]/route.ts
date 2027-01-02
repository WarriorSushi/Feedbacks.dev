import { after, NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase, getRequestUser } from '@/lib/supabase-server'
import { readJsonBody } from '@/lib/api-request'
import { checkRateLimit, checkScopedRateLimit } from '@/lib/rate-limit'
import {
  CAPTURE_LINK_GLOBAL_LIMIT,
  CAPTURE_LINK_GLOBAL_WINDOW_SECONDS,
  MEDIA_UPLOAD_IP_LIMIT,
  MEDIA_UPLOAD_IP_WINDOW_MINUTES,
  MEDIA_UPLOAD_PROJECT_LIMIT,
  MEDIA_UPLOAD_PROJECT_WINDOW_SECONDS,
  BOARD_WEBHOOK_INSTANT_LIMIT,
  BOARD_WEBHOOK_INSTANT_WINDOW_SECONDS,
} from '@/lib/board-anti-abuse'
import { insertFeedbackWithAtomicQuota } from '@/lib/atomic-quota-writes'
import { validateAndSanitizeFeedbackImage, MAX_SCREENSHOT_SIZE } from '@/lib/feedback-media-validation'
import { enrichFeedbackMrrFromProviders } from '@/lib/mrr-enrichment'
import { getUserEntitlementsOnly } from '@/lib/billing'
import { notifyProjectOwnerOfNewFeedback } from '@/lib/notifications'
import { enqueueWebhookJobs, processWebhookJobs } from '@/lib/webhook-delivery'
import { sanitizeTelemetryPayload } from '@/lib/signals-engine'
import {
  buildCaptureLinkMediaRow,
  sanitizeCapturePageUrl,
  type CaptureLinkMediaRow,
} from '@/lib/capture-links'
import type { Feedback, FeedbackType, WebhookConfig } from '@/lib/types'

type RouteParams = { params: Promise<{ token: string }> }

const VALID_TYPES = new Set<FeedbackType>(['bug', 'idea', 'praise', 'question'])

export async function POST(request: NextRequest, { params }: RouteParams) {
  const { token } = await params
  const rate = await checkRateLimit(request, `capture-link-${token}`, 10, 1)
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Too many submissions. Please wait a minute.' }, { status: 429 })
  }

  const admin = await createAdminSupabase()
  const { data: link, error } = await admin
    .from('capture_links')
    .select('id, project_id, default_type, max_uses, use_count, expires_at, revoked_at')
    .eq('token', token)
    .maybeSingle()

  if (error || !link || link.revoked_at) {
    return NextResponse.json({ error: 'This capture link is invalid or revoked.' }, { status: 404 })
  }
  if (link.expires_at && Date.parse(link.expires_at) <= Date.now()) {
    return NextResponse.json({ error: 'This capture link has expired.' }, { status: 410 })
  }
  if (link.max_uses && (link.use_count || 0) >= link.max_uses) {
    return NextResponse.json({ error: 'This capture link has reached its submission limit.' }, { status: 410 })
  }

  const bodyResult = await readJsonBody<{
    message?: string
    type?: string
    email?: string
    screenshotDataUrl?: string
    pageUrl?: string
    clientContext?: {
      viewport?: { width?: number; height?: number }
      screen?: { width?: number; height?: number; pixelRatio?: number }
      locale?: string
      timezone?: string
      referrer?: string
    }
  }>(request, { maxBytes: 5 * 1024 * 1024 })
  if (!bodyResult.ok) return bodyResult.response

  const message = (bodyResult.data.message || '').trim().slice(0, 2000)
  if (message.length < 3) {
    return NextResponse.json({ error: 'Please describe the issue (at least 3 characters).' }, { status: 400 })
  }

  const urlCheck = sanitizeCapturePageUrl(bodyResult.data.pageUrl)
  if (!urlCheck.ok) {
    return NextResponse.json({ error: urlCheck.error }, { status: 400 })
  }

  const type = (bodyResult.data.type && VALID_TYPES.has(bodyResult.data.type as FeedbackType)
    ? bodyResult.data.type
    : link.default_type || 'bug') as FeedbackType
  const email = (bodyResult.data.email || '').trim().toLowerCase()
  const safeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email.slice(0, 200) : null

  const { data: project } = await admin
    .from('projects')
    .select('id, name, owner_user_id, plan_frozen_at, webhooks')
    .eq('id', link.project_id)
    .maybeSingle()

  if (!project || project.plan_frozen_at) {
    return NextResponse.json({ error: 'Project is currently unavailable.' }, { status: 404 })
  }

  const globalLinkRate = await checkScopedRateLimit({
    request,
    admin,
    route: 'capture-link-global',
    scopeKey: link.id,
    limit: CAPTURE_LINK_GLOBAL_LIMIT,
    windowSeconds: CAPTURE_LINK_GLOBAL_WINDOW_SECONDS,
  })
  if (!globalLinkRate.allowed) {
    return NextResponse.json(
      { error: 'This capture link is receiving too many submissions. Please try again in a few minutes.' },
      { status: 429, headers: { 'Retry-After': String(CAPTURE_LINK_GLOBAL_WINDOW_SECONDS) } },
    )
  }

  const viewerUser = await getRequestUser()
  const emailVerified = Boolean(
    safeEmail &&
    viewerUser?.email &&
    viewerUser.email_confirmed_at &&
    viewerUser.email.trim().toLowerCase() === safeEmail,
  )

  const feedbackId = crypto.randomUUID()
  let screenshotPath: string | null = null
  const mediaRows: CaptureLinkMediaRow[] = []

  const dataUrl = bodyResult.data.screenshotDataUrl
  if (typeof dataUrl === 'string' && dataUrl.trim().length > 0) {
    const [ipMediaRate, projectMediaRate] = await Promise.all([
      checkRateLimit(request, 'capture-upload', MEDIA_UPLOAD_IP_LIMIT, MEDIA_UPLOAD_IP_WINDOW_MINUTES),
      checkScopedRateLimit({
        request,
        admin,
        route: 'project-media-upload',
        scopeKey: project.id,
        limit: MEDIA_UPLOAD_PROJECT_LIMIT,
        windowSeconds: MEDIA_UPLOAD_PROJECT_WINDOW_SECONDS,
      }),
    ])
    if (!ipMediaRate.allowed || !projectMediaRate.allowed) {
      return NextResponse.json(
        { error: 'Too many screenshot uploads right now. Please wait a few minutes and try again.' },
        { status: 429, headers: { 'Retry-After': String(MEDIA_UPLOAD_PROJECT_WINDOW_SECONDS) } },
      )
    }
    if (!dataUrl.startsWith('data:image/')) {
      return NextResponse.json({ error: 'Screenshot must be a PNG, JPEG, or WebP image.' }, { status: 400 })
    }
    const commaIdx = dataUrl.indexOf(',')
    if (commaIdx <= 0) {
      return NextResponse.json({ error: 'Invalid screenshot image payload.' }, { status: 400 })
    }
    const header = dataUrl.slice(5, commaIdx).split(';')[0]
    const buf = Buffer.from(dataUrl.slice(commaIdx + 1), 'base64')
    if (buf.length === 0 || buf.length > MAX_SCREENSHOT_SIZE) {
      return NextResponse.json(
        { error: 'Screenshot exceeds the 3 MB limit. Please upload a smaller image.' },
        { status: 400 },
      )
    }

    let validated
    try {
      validated = await validateAndSanitizeFeedbackImage({
        buffer: buf,
        claimedMimeType: header,
        originalFilename: 'capture-link-screenshot',
        maxBytes: MAX_SCREENSHOT_SIZE,
        outputMode: 'webp',
      })
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Invalid screenshot image.' },
        { status: 400 },
      )
    }

    screenshotPath = `${project.id}/${feedbackId}.${validated.extension}`
    const upload = await admin.storage
      .from('feedback_screenshots')
      .upload(screenshotPath, validated.buffer, { contentType: validated.mimeType, upsert: false })
    if (upload.error) {
      return NextResponse.json({ error: 'Failed to upload screenshot. Please try again.' }, { status: 500 })
    }

    mediaRows.push(
      buildCaptureLinkMediaRow({
        mediaId: crypto.randomUUID(),
        feedbackId,
        projectId: project.id,
        storagePath: screenshotPath,
        safeFilename: validated.safeFilename,
        mimeType: validated.mimeType,
        sizeBytes: validated.size,
        sha256: validated.sha256,
        scannedAt: new Date().toISOString(),
      }),
    )
  }

  const cleanupScreenshot = async () => {
    if (!screenshotPath) return
    try {
      await admin.storage.from('feedback_screenshots').remove([screenshotPath])
    } catch {
      // Best-effort orphan cleanup
    }
  }

  // Optimistic CAS claim on capture_links.use_count to enforce max_uses without race conditions
  let claimedUseCount: number | null = null
  let expectedCount = link.use_count || 0
  for (let attempt = 0; attempt < 4; attempt++) {
    if (link.max_uses && expectedCount >= link.max_uses) {
      await cleanupScreenshot()
      return NextResponse.json({ error: 'This capture link has reached its submission limit.' }, { status: 410 })
    }
    const { data: claimed } = await admin
      .from('capture_links')
      .update({ use_count: expectedCount + 1 })
      .eq('id', link.id)
      .is('revoked_at', null)
      .eq('use_count', expectedCount)
      .select('use_count')
      .maybeSingle()

    if (claimed) {
      claimedUseCount = claimed.use_count
      break
    }

    const { data: refreshed } = await admin
      .from('capture_links')
      .select('use_count, revoked_at')
      .eq('id', link.id)
      .maybeSingle()
    if (!refreshed || refreshed.revoked_at) {
      await cleanupScreenshot()
      return NextResponse.json({ error: 'This capture link is invalid or revoked.' }, { status: 404 })
    }
    expectedCount = refreshed.use_count || 0
  }

  if (claimedUseCount === null) {
    await cleanupScreenshot()
    return NextResponse.json({ error: 'Please retry your submission.' }, { status: 409 })
  }

  const rawCtx = bodyResult.data.clientContext
  const sanitizedTelemetry = rawCtx?.viewport
    ? sanitizeTelemetryPayload({ viewport: rawCtx.viewport })
    : null
  const safeClientContext = rawCtx && typeof rawCtx === 'object'
    ? {
        ...(rawCtx.screen && typeof rawCtx.screen.width === 'number' && typeof rawCtx.screen.height === 'number'
          ? {
              screen: `${Math.round(rawCtx.screen.width)}x${Math.round(rawCtx.screen.height)}${
                typeof rawCtx.screen.pixelRatio === 'number' ? `@${Number(rawCtx.screen.pixelRatio.toFixed(2))}x` : ''
              }`,
            }
          : {}),
        ...(typeof rawCtx.locale === 'string' && rawCtx.locale.trim()
          ? { locale: rawCtx.locale.trim().slice(0, 24) }
          : {}),
        ...(typeof rawCtx.timezone === 'string' && rawCtx.timezone.trim()
          ? { timezone: rawCtx.timezone.trim().slice(0, 64) }
          : {}),
        ...(typeof rawCtx.referrer === 'string' && /^https?:\/\//i.test(rawCtx.referrer.trim())
          ? { referrer: rawCtx.referrer.trim().slice(0, 300) }
          : {}),
      }
    : null

  const now = new Date().toISOString()
  const feedbackPayload = {
    id: feedbackId,
    project_id: project.id,
    message,
    email: safeEmail,
    url: urlCheck.url,
    user_agent: request.headers.get('user-agent') || 'capture-link',
    type,
    rating: null,
    priority: type === 'bug' ? 'high' : 'medium',
    status: 'new' as const,
    tags: ['capture-link'],
    screenshot_url: null,
    screenshot_path: screenshotPath,
    attachments: null,
    metadata: {
      source: 'capture_link',
      capture_link_id: link.id,
      ...(sanitizedTelemetry ? { telemetry: sanitizedTelemetry } : {}),
      ...(safeClientContext && Object.keys(safeClientContext).length > 0
        ? { client_context: safeClientContext }
        : {}),
    },
    is_public: false,
    is_archived: false,
    read_at: null,
    created_at: now,
    updated_at: now,
  }

  const write = await insertFeedbackWithAtomicQuota({
    admin,
    feedback: feedbackPayload,
    media: mediaRows as unknown as Array<Record<string, unknown>>,
    bypassQuota: false,
    allowReplay: false,
    recordFirstFeedback: true,
  })

  if (write.status !== 'created') {
    await cleanupScreenshot()
    await admin
      .from('capture_links')
      .update({ use_count: Math.max(0, claimedUseCount - 1) })
      .eq('id', link.id)
      .eq('use_count', claimedUseCount)
    return NextResponse.json(
      { error: write.status === 'quota_reached' ? 'This project reached its monthly feedback limit.' : 'Could not save report.' },
      { status: write.status === 'quota_reached' ? 403 : 500 },
    )
  }

  after(async () => {
    try {
      if (sanitizedTelemetry) {
        await admin
          .from('feedback')
          .update({ telemetry: sanitizedTelemetry })
          .eq('id', feedbackId)
          .eq('project_id', project.id)
      }
      const { entitlements } = await getUserEntitlementsOnly(project.owner_user_id)
      if (project.webhooks && entitlements.webhooks) {
        const instantOk = await checkScopedRateLimit({
          request,
          admin,
          route: 'capture-webhook-instant',
          scopeKey: project.id,
          limit: BOARD_WEBHOOK_INSTANT_LIMIT,
          windowSeconds: BOARD_WEBHOOK_INSTANT_WINDOW_SECONDS,
        })
        const jobIds = await enqueueWebhookJobs(
          project.webhooks as WebhookConfig,
          feedbackPayload as unknown as Feedback,
          { id: project.id, name: project.name },
          'feedback.new',
          entitlements.webhookEndpointLimit,
          { forceDigest: !instantOk.allowed },
        )
        if (jobIds.length > 0) {
          await processWebhookJobs({ jobIds, limit: jobIds.length })
        }
      }
      if (safeEmail && emailVerified && entitlements.mrrEnrichment) {
        await enrichFeedbackMrrFromProviders({
          admin,
          projectId: project.id,
          feedbackId,
          email: safeEmail,
        })
      }
    } catch {
      // Non-blocking fanout
    }
  })

  after(() =>
    notifyProjectOwnerOfNewFeedback(
      { id: project.id, name: project.name, owner_user_id: project.owner_user_id },
      {
        message: feedbackPayload.message,
        type: feedbackPayload.type,
        email: feedbackPayload.email,
        url: feedbackPayload.url,
        rating: null,
        created_at: feedbackPayload.created_at,
      },
    ),
  )

  return NextResponse.json({ ok: true, id: feedbackId }, { status: 201 })
}
