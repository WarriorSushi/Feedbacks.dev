import { after, NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { assertCanReceiveFeedback } from '@/lib/billing'
import { hasE2EBypass } from '@/lib/e2e'
import { notifyProjectOwnerOfNewFeedback } from '@/lib/notifications'
import { isWidgetRequestOriginAllowed } from '@/lib/origin-allowlist'
import { getPublicProjectLookup } from '@/lib/project-api-keys'
import { publicEnv } from '@/lib/public-env'
import { checkRateLimit, checkScopedRateLimit, evaluateSignalAutoClusterGuard } from '@/lib/rate-limit'
import { extractClientIp } from '@/lib/client-ip'
import {
  MEDIA_UPLOAD_IP_LIMIT,
  MEDIA_UPLOAD_IP_WINDOW_MINUTES,
  MEDIA_UPLOAD_PROJECT_LIMIT,
  MEDIA_UPLOAD_PROJECT_WINDOW_SECONDS,
  buildSignalActorFingerprint,
} from '@/lib/board-anti-abuse'
import { enqueueWebhookJobs, processWebhookJobs } from '@/lib/webhook-delivery'
import type { FeedbackType, FeedbackPriority, Project } from '@/lib/types'
import { readRequestBodyWithLimit, RequestBodyTooLargeError } from '@/lib/request-body-limit'
import { recordActivationMilestone } from '@/lib/activation-milestones'
import {
  MAX_ATTACHMENT_SIZE,
  MAX_SCREENSHOT_SIZE,
  validateAndSanitizeFeedbackImage,
} from '@/lib/feedback-media-validation'
import { insertFeedbackWithAtomicQuota } from '@/lib/atomic-quota-writes'
import { getTrustedClientIp, verifyCaptchaToken } from '@/lib/captcha'
import { getProjectCaptchaSecret } from '@/lib/integration-secrets'
import { HOSTED_VERIFICATION_SUBMISSION_CONTEXT } from '@feedbacks/shared'
import {
  computeImpactScore,
  findBestMatchingSignal,
  sanitizeCustomerIdentify,
  sanitizeTelemetryPayload,
} from '@/lib/signals-engine'
import { loadProjectExtraSecret } from '@/lib/integration-secrets'
import { verifyHs256Jwt } from '@/lib/jwt-sso'
import { enrichFeedbackMrrFromProviders, syncEndUserRecord } from '@/lib/mrr-enrichment'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Expose-Headers': 'Idempotency-Replayed, Retry-After',
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const VALID_TYPES: FeedbackType[] = ['bug', 'idea', 'praise', 'question']
const VALID_PRIORITIES: FeedbackPriority[] = ['low', 'medium', 'high', 'critical']
const MAX_SCREENSHOT_DATA_URL_LENGTH = 4_200_000
const MAX_REQUEST_BODY_SIZE = 10 * 1024 * 1024
const ALLOWED_ATTACHMENT_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const ALLOWED_SCREENSHOT_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const SCREENSHOT_CAPTURE_ERROR_CODES = new Set([
  'RENDERER_LOAD_FAILED',
  'CAPTURE_TIMEOUT',
  'CAPTURE_FAILED',
  'ENCODE_FAILED',
  'IMAGE_TYPE_UNSUPPORTED',
  'IMAGE_TOO_LARGE',
  'IMAGE_DIMENSIONS_TOO_LARGE',
  'IMAGE_DECODE_FAILED',
])

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: CORS_HEADERS })
}

const MIME_REJECTION_RE = /mime|type|format|not supported/i

async function uploadSanitizedFeedbackImage({
  admin,
  bucket,
  pathPrefix,
  buffer,
  claimedMimeType,
  originalFilename,
  maxBytes,
}: {
  admin: Awaited<ReturnType<typeof createAdminSupabase>>
  bucket: 'feedback_screenshots' | 'feedback_attachments'
  pathPrefix: string
  buffer: Buffer
  claimedMimeType: string
  originalFilename: string
  maxBytes: number
}) {
  let validated = await validateAndSanitizeFeedbackImage({
    buffer,
    claimedMimeType,
    originalFilename,
    maxBytes,
    outputMode: 'webp',
  })
  let path = `${pathPrefix}.${validated.extension}`
  let { error } = await admin.storage
    .from(bucket)
    .upload(path, validated.buffer, { contentType: validated.mimeType, upsert: false })

  if (error && validated.mimeType === 'image/webp' && MIME_REJECTION_RE.test(error.message || '')) {
    validated = await validateAndSanitizeFeedbackImage({
      buffer,
      claimedMimeType,
      originalFilename,
      maxBytes,
      outputMode: 'compat',
    })
    path = `${pathPrefix}.${validated.extension}`
    const retry = await admin.storage
      .from(bucket)
      .upload(path, validated.buffer, { contentType: validated.mimeType, upsert: false })
    error = retry.error
  }

  return { validated, path, error }
}

/** Sanitize filename: only allow alphanumerics, dots, hyphens, underscores */
function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9.\-_]/g, '')
}

export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const { allowed, remaining } = await checkRateLimit(request, 'feedback', 10, 1)
    if (!allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again in a minute.' },
        { status: 429, headers: { ...CORS_HEADERS, 'Retry-After': '60' } },
      )
    }

    // Bound the stream before JSON or multipart parsing, including chunked requests.
    let bodyBytes: Uint8Array
    try {
      bodyBytes = await readRequestBodyWithLimit(request, MAX_REQUEST_BODY_SIZE)
    } catch (error) {
      if (error instanceof RequestBodyTooLargeError) {
        return jsonError('Request body too large (max 10MB)', 413)
      }
      throw error
    }

    // Parse body (JSON or FormData)
    const contentType = request.headers.get('content-type') ?? ''
    const fields: Record<string, string> = {}
    let rawTelemetry: unknown = null
    let rawCustomer: unknown = null
    let rawCustomFields: unknown = null
    let rawMobile: unknown = null
    let screenshotFile: File | null = null
    let attachmentFile: File | null = null

    if (contentType.includes('multipart/form-data')) {
      const boundedRequest = new Request(request.url, {
        method: 'POST',
        headers: request.headers,
        body: bodyBytes.buffer.slice(
          bodyBytes.byteOffset,
          bodyBytes.byteOffset + bodyBytes.byteLength,
        ) as ArrayBuffer,
      })
      const formData = await boundedRequest.formData()
      for (const [key, value] of formData.entries()) {
        if (key === 'screenshot' && value instanceof File) {
          screenshotFile = value
        } else if (key === 'attachment' && value instanceof File) {
          attachmentFile = value
        } else if (key === 'telemetry') {
          try { rawTelemetry = JSON.parse(String(value)) } catch { rawTelemetry = null }
        } else if (key === 'customer') {
          try { rawCustomer = JSON.parse(String(value)) } catch { rawCustomer = null }
        } else if (key === 'customFields') {
          try { rawCustomFields = JSON.parse(String(value)) } catch { rawCustomFields = null }
        } else if (key === 'mobile') {
          try { rawMobile = JSON.parse(String(value)) } catch { rawMobile = null }
        } else {
          fields[key] = String(value)
        }
      }
    } else {
      let parsed: unknown
      try {
        parsed = JSON.parse(new TextDecoder().decode(bodyBytes))
      } catch {
        return jsonError('Invalid JSON payload', 400)
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return jsonError('Request body must be a JSON object', 400)
      }
      const obj = parsed as Record<string, unknown>
      rawTelemetry = obj.telemetry ?? null
      rawCustomer = obj.customer ?? null
      rawCustomFields = obj.customFields ?? null
      rawMobile = obj.mobile ?? null
      for (const [key, value] of Object.entries(obj)) {
        if (key === 'telemetry' || key === 'customer' || key === 'customFields' || key === 'mobile') continue
        if (value == null) continue
        if (typeof value === 'string') {
          fields[key] = value
        } else if (typeof value === 'number' || typeof value === 'boolean') {
          fields[key] = String(value)
        } else if (key === 'tags' && Array.isArray(value)) {
          fields[key] = JSON.stringify(value)
        } else {
          return jsonError(`Invalid field type for "${key}"`, 400)
        }
      }
    }

    const telemetry = sanitizeTelemetryPayload(rawTelemetry)
    let customer = sanitizeCustomerIdentify(rawCustomer)
    const customerToken = (() => {
      if (rawCustomer && typeof rawCustomer === 'object' && !Array.isArray(rawCustomer)) {
        const t = (rawCustomer as Record<string, unknown>).token
        if (typeof t === 'string' && t.trim()) return t.trim()
      }
      if (typeof fields.customerToken === 'string' && fields.customerToken.trim()) {
        return fields.customerToken.trim()
      }
      return null
    })()
    const customFields: Record<string, string | boolean> | null = (() => {
      if (!rawCustomFields || typeof rawCustomFields !== 'object' || Array.isArray(rawCustomFields)) return null
      const out: Record<string, string | boolean> = {}
      let count = 0
      for (const [k, v] of Object.entries(rawCustomFields as Record<string, unknown>)) {
        if (count >= 5) break
        const key = k.replace(/[^a-z0-9_-]/gi, '').slice(0, 32)
        if (!key) continue
        if (typeof v === 'boolean') { out[key] = v; count += 1 }
        else if (typeof v === 'string' && v.trim()) { out[key] = v.trim().slice(0, 200); count += 1 }
      }
      return count > 0 ? out : null
    })()
    const mobileContext: Record<string, string> | null = (() => {
      if (!rawMobile || typeof rawMobile !== 'object' || Array.isArray(rawMobile)) return null
      const m = rawMobile as Record<string, unknown>
      const out: Record<string, string> = {}
      const platform = typeof m.platform === 'string' ? m.platform.trim().toLowerCase() : ''
      if (platform === 'ios' || platform === 'android') out.platform = platform
      for (const field of ['device', 'os_version', 'app_version', 'build_number', 'locale', 'screen'] as const) {
        const val = typeof m[field] === 'string' ? m[field].trim().slice(0, 80) : ''
        if (val) out[field] = val
      }
      return Object.keys(out).length > 0 ? out : null
    })()

    // Honeypot check
    if (fields.hp) {
      // Silently accept without storing so the request looks successful to bots.
      return NextResponse.json({ success: true, id: crypto.randomUUID() }, { headers: CORS_HEADERS })
    }

    // Validate apiKey
    const apiKey = fields.apiKey?.trim()
    if (!apiKey) return jsonError('API key is required', 400)

    const admin = await createAdminSupabase()

    const lookup = await getPublicProjectLookup(apiKey)
    if (!lookup) return jsonError('Invalid project key', 401)
    const { data: project } = await admin
      .from('projects')
      .select('id, name, webhooks, settings, owner_user_id, plan_frozen_at')
      .eq(lookup.column, lookup.value)
      .single()

    if (!project) return jsonError('Invalid project key', 401)
    if (project.plan_frozen_at) return jsonError('This project is frozen because the workspace is over its current plan limit.', 403)

    const originAllowed = isWidgetRequestOriginAllowed(
      request,
      (project as Project).settings?.widget_origin_restriction,
      { trustedOrigins: [publicEnv.NEXT_PUBLIC_APP_ORIGIN] },
    )
    if (!originAllowed) {
      return jsonError('This site is not allowed to submit feedback for this project.', 403)
    }

    const widgetConfig = (project as Project).settings?.widget_config
    const needsCaptcha = Boolean(widgetConfig?.requireCaptcha && widgetConfig.captchaProvider)
    const captchaTokenInput = needsCaptcha
      ? (widgetConfig!.captchaProvider === 'turnstile' ? fields.turnstileToken : fields.hcaptchaToken)
      : null
    if (needsCaptcha && !captchaTokenInput) {
      return jsonError('Captcha verification required', 400)
    }

    const isE2ERequest = hasE2EBypass(request)
    const [projectRate, entitlement, byoCaptchaSecret, preloadedSsoSecret] = await Promise.all([
      checkRateLimit(request, 'feedback-project', 30, 1, project.id),
      isE2ERequest ? Promise.resolve(null) : assertCanReceiveFeedback(project.owner_user_id),
      needsCaptcha && widgetConfig?.captchaProvider
        ? getProjectCaptchaSecret(admin, project.id, widgetConfig.captchaProvider)
        : Promise.resolve(null),
      customerToken ? loadProjectExtraSecret(admin, project.id, 'jwt_sso') : Promise.resolve(null),
    ])

    if (!projectRate.allowed) {
      return NextResponse.json(
        { error: 'This project is receiving too many submissions. Try again in a minute.' },
        { status: 429, headers: { ...CORS_HEADERS, 'Retry-After': '60' } },
      )
    }

    let webhookEndpointLimit: number | null = null
    if (entitlement) {
      if (!entitlement.allowed) {
        return NextResponse.json(
          {
            error: entitlement.message,
            code: entitlement.code,
          },
          { status: 403, headers: CORS_HEADERS },
        )
      }
      webhookEndpointLimit = entitlement.summary.entitlements.webhookEndpointLimit
    }

    // Validate message
    const message = fields.message?.trim()
    if (!message || message.length < 2) return jsonError('Message must be at least 2 characters', 400)
    if (message.length > 2000) return jsonError('Message must be 2000 characters or less', 400)

    // Validate optional fields (fall back to identified customer email so mobile & closed-loop alerts stay connected)
    const email = fields.email?.trim() || customer?.email || null
    if (email && !EMAIL_RE.test(email)) return jsonError('Invalid email format', 400)

    const url = fields.url?.trim() || null
    if (url) {
      try {
        const parsed = new URL(url)
        // Only allow http/https protocols
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          return jsonError('URL must use http or https protocol', 400)
        }
      } catch { return jsonError('Invalid URL', 400) }
    }

    const type = fields.type?.trim() as FeedbackType | undefined || null
    if (type && !VALID_TYPES.includes(type)) return jsonError('Invalid feedback type', 400)

    const ratingRaw = fields.rating
    let rating: number | null = null
    if (ratingRaw != null && ratingRaw !== '' && ratingRaw !== 'null') {
      rating = parseInt(String(ratingRaw), 10)
      if (isNaN(rating) || rating < 1 || rating > 5) return jsonError('Rating must be 1-5', 400)
    }

    const priority = fields.priority?.trim() as FeedbackPriority | undefined || null
    if (priority && !VALID_PRIORITIES.includes(priority)) return jsonError('Invalid priority', 400)

    let tags: string[] | null = null
    if (fields.tags) {
      try {
        const parsed = typeof fields.tags === 'string' ? JSON.parse(fields.tags) : fields.tags
        if (Array.isArray(parsed)) tags = parsed.map(String).slice(0, 10)
      } catch {
        tags = fields.tags.split(',').map(t => t.trim()).filter(Boolean).slice(0, 10)
      }
    }

    const userAgent = fields.userAgent?.trim() || request.headers.get('user-agent') || ''
    const screenshotCaptureErrorCode = fields.screenshotCaptureErrorCode?.trim() || null
    const screenshotCaptureDiagnostic = screenshotCaptureErrorCode
      && SCREENSHOT_CAPTURE_ERROR_CODES.has(screenshotCaptureErrorCode)
      ? {
          code: screenshotCaptureErrorCode,
          renderer: fields.screenshotCaptureRenderer?.trim() === 'snapdom' ? 'snapdom' : 'unknown',
          ...(fields.screenshotCaptureErrorMessage?.trim()
            ? { message: fields.screenshotCaptureErrorMessage.trim().replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 240) }
            : {}),
        }
      : null

    // Captcha verification (prefers per-project encrypted BYO secret, falls back to managed platform secret)
    if (needsCaptcha && widgetConfig?.captchaProvider) {
      const provider = widgetConfig.captchaProvider
      const isManagedHcaptcha = provider === 'hcaptcha' && !widgetConfig.hcaptchaSiteKey
      const resolvedSecret = byoCaptchaSecret
        || (provider === 'turnstile' ? process.env.TURNSTILE_SECRET_KEY : process.env.HCAPTCHA_SECRET_KEY)
      const resolvedSiteKey = provider === 'turnstile'
        ? widgetConfig.turnstileSiteKey
        : isManagedHcaptcha
          ? process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY
          : widgetConfig.hcaptchaSiteKey
      const verification = await verifyCaptchaToken({
        provider,
        token: captchaTokenInput!,
        secretKey: resolvedSecret,
        siteKey: resolvedSiteKey,
        remoteIp: getTrustedClientIp(request),
      })
      if (!verification.ok) return jsonError('Captcha verification failed', 400)
    }

    const submittedId = fields.submissionId?.trim() || null
    if (submittedId && !UUID_RE.test(submittedId)) {
      return jsonError('Invalid submission identifier', 400)
    }
    const feedbackId = submittedId || crypto.randomUUID()
    const submissionContext = fields.submissionContext?.trim() === HOSTED_VERIFICATION_SUBMISSION_CONTEXT
      ? HOSTED_VERIFICATION_SUBMISSION_CONTEXT
      : null
    const uploadedObjects: Array<{ bucket: string; path: string }> = []
    const mediaRows: Array<Record<string, unknown>> = []
    const cleanupUploadedObjects = () => Promise.all(
      uploadedObjects.map((object) => admin.storage.from(object.bucket).remove([object.path])),
    )
    let screenshotPath: string | null = null

    const hasMediaUpload = Boolean(
      screenshotFile ||
      (fields.screenshot && fields.screenshot.startsWith('data:image/')) ||
      attachmentFile,
    )
    if (hasMediaUpload) {
      const [ipMediaRate, projectMediaRate] = await Promise.all([
        checkRateLimit(request, 'feedback-media-upload', MEDIA_UPLOAD_IP_LIMIT, MEDIA_UPLOAD_IP_WINDOW_MINUTES),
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
          { error: 'Too many file uploads right now. Please wait a few minutes and try again.' },
          { status: 429, headers: { ...CORS_HEADERS, 'Retry-After': String(MEDIA_UPLOAD_PROJECT_WINDOW_SECONDS) } },
        )
      }
    }

    // Screenshots and attachments are validated, metadata-stripped, and stored privately.
    if (screenshotFile) {
      if (screenshotFile.size > MAX_SCREENSHOT_SIZE) return jsonError('Screenshot too large (max 3MB)', 400)
      if (!ALLOWED_SCREENSHOT_TYPES.includes(screenshotFile.type)) return jsonError('Screenshot type not allowed (png, jpeg, or webp only)', 400)

      const buffer = Buffer.from(await screenshotFile.arrayBuffer())
      let uploadResult
      try {
        uploadResult = await uploadSanitizedFeedbackImage({
          admin,
          bucket: 'feedback_screenshots',
          pathPrefix: `${project.id}/${feedbackId}/${crypto.randomUUID()}`,
          buffer,
          claimedMimeType: screenshotFile.type,
          originalFilename: screenshotFile.name || 'feedback-screenshot',
          maxBytes: MAX_SCREENSHOT_SIZE,
        })
      } catch (error) {
        return jsonError(error instanceof Error ? error.message : 'Screenshot is invalid', 400)
      }
      const { validated, path, error: uploadErr } = uploadResult
      if (!uploadErr) {
        screenshotPath = path
        uploadedObjects.push({ bucket: 'feedback_screenshots', path })
        mediaRows.push({
          feedback_id: feedbackId,
          project_id: project.id,
          kind: 'screenshot',
          bucket: 'feedback_screenshots',
          storage_path: path,
          original_filename: screenshotFile.name || validated.safeFilename,
          safe_filename: validated.safeFilename,
          mime_type: validated.mimeType,
          size_bytes: validated.size,
          sha256: validated.sha256,
          scan_status: 'clean',
          scanned_at: new Date().toISOString(),
        })
      } else {
        return jsonError('Failed to upload screenshot', 500)
      }
    } else if (fields.screenshot && fields.screenshot.startsWith('data:image/')) {
      // Check base64 size before decoding (~3MB decoded limit)
      if (fields.screenshot.length > MAX_SCREENSHOT_DATA_URL_LENGTH) {
        return jsonError('Screenshot too large (max 3MB)', 400)
      }
      const match = fields.screenshot.match(/^data:image\/(png|jpeg|webp);base64,(.+)$/)
      if (!match) {
        return jsonError('Screenshot type not allowed (png, jpeg, or webp only)', 400)
      }
      {
        const buffer = Buffer.from(match[2], 'base64')
        if (buffer.length > MAX_SCREENSHOT_SIZE) return jsonError('Screenshot too large (max 3MB)', 400)
        let uploadResult
        try {
          uploadResult = await uploadSanitizedFeedbackImage({
            admin,
            bucket: 'feedback_screenshots',
            pathPrefix: `${project.id}/${feedbackId}/${crypto.randomUUID()}`,
            buffer,
            claimedMimeType: `image/${match[1]}`,
            originalFilename: `feedback-screenshot.${match[1]}`,
            maxBytes: MAX_SCREENSHOT_SIZE,
          })
        } catch (error) {
          return jsonError(error instanceof Error ? error.message : 'Screenshot is invalid', 400)
        }
        const { validated, path, error: uploadErr } = uploadResult
        if (!uploadErr) {
          screenshotPath = path
          uploadedObjects.push({ bucket: 'feedback_screenshots', path })
          mediaRows.push({
            feedback_id: feedbackId,
            project_id: project.id,
            kind: 'screenshot',
            bucket: 'feedback_screenshots',
            storage_path: path,
            original_filename: validated.safeFilename,
            safe_filename: validated.safeFilename,
            mime_type: validated.mimeType,
            size_bytes: validated.size,
            sha256: validated.sha256,
            scan_status: 'clean',
            scanned_at: new Date().toISOString(),
          })
        } else {
          return jsonError('Failed to upload screenshot', 500)
        }
      }
    }

    // Upload attachment
    let attachments: { mediaId: string; name: string; type: string; size: number }[] | null = null
    if (attachmentFile) {
      if (attachmentFile.size > MAX_ATTACHMENT_SIZE) {
        await cleanupUploadedObjects()
        return jsonError('Attachment too large (max 5MB)', 400)
      }
      if (!ALLOWED_ATTACHMENT_TYPES.includes(attachmentFile.type)) {
        await cleanupUploadedObjects()
        return jsonError('Attachment type not allowed. PNG, JPEG, and WebP are supported; PDF is disabled until malware scanning is configured.', 400)
      }

      const safeName = sanitizeFilename(attachmentFile.name)
      const buffer = Buffer.from(await attachmentFile.arrayBuffer())
      const mediaId = crypto.randomUUID()
      let uploadResult
      try {
        uploadResult = await uploadSanitizedFeedbackImage({
          admin,
          bucket: 'feedback_attachments',
          pathPrefix: `${project.id}/${feedbackId}/${mediaId}`,
          buffer,
          claimedMimeType: attachmentFile.type,
          originalFilename: safeName,
          maxBytes: MAX_ATTACHMENT_SIZE,
        })
      } catch (error) {
        await cleanupUploadedObjects()
        return jsonError(error instanceof Error ? error.message : 'Attachment is invalid', 400)
      }
      const { validated, path, error: uploadErr } = uploadResult
      if (!uploadErr) {
        uploadedObjects.push({ bucket: 'feedback_attachments', path })
        attachments = [{
          mediaId,
          name: validated.safeFilename,
          type: validated.mimeType,
          size: validated.size,
        }]
        mediaRows.push({
          id: mediaId,
          feedback_id: feedbackId,
          project_id: project.id,
          kind: 'attachment',
          bucket: 'feedback_attachments',
          storage_path: path,
          original_filename: safeName,
          safe_filename: validated.safeFilename,
          mime_type: validated.mimeType,
          size_bytes: validated.size,
          sha256: validated.sha256,
          scan_status: 'clean',
          scanned_at: new Date().toISOString(),
        })
      } else {
        await cleanupUploadedObjects()
        return jsonError('Failed to upload attachment', 500)
      }
    }

    // Insert feedback
    const now = new Date().toISOString()
    // Optional signed JWT identity verification (tamper-proof MRR/email on Pro)
    let customerMrrVerified = false
    if (customerToken) {
      const ssoSecret = preloadedSsoSecret
      if (ssoSecret) {
        const verified = verifyHs256Jwt(customerToken, ssoSecret)
        if (!verified.ok) {
          await cleanupUploadedObjects()
          return jsonError('Invalid signed customer identity token.', 401)
        }
        const verifiedId = verified.identity
        customerMrrVerified = true
        customer = {
          externalId: verifiedId.externalId || null,
          email: verifiedId.email || null,
          name: verifiedId.name || null,
          company: verifiedId.company || null,
          plan: verifiedId.plan || null,
          mrrCents: verifiedId.mrrCents,
          traits: customer?.traits || {},
        }
      }
    }

    const feedbackRow = {
      id: feedbackId,
      project_id: project.id,
      message,
      email,
      url,
      user_agent: userAgent,
      type,
      rating,
      priority: priority || 'low',
      status: 'new' as const,
      tags: tags || [],
      screenshot_url: null,
      screenshot_path: screenshotPath,
      attachments,
      metadata: {
        source: 'widget',
        ...(submissionContext ? { submission_context: submissionContext } : {}),
        ...(screenshotCaptureDiagnostic ? { screenshot_capture: screenshotCaptureDiagnostic } : {}),
        ...(telemetry ? { telemetry } : {}),
        ...(customFields ? { custom_fields: customFields } : {}),
        ...(mobileContext ? { channel: 'mobile', mobile: mobileContext } : {}),
        ...(customer
          ? {
              customer_plan: customer.plan,
              customer_company: customer.company,
              customer_mrr_usd: Math.round(customer.mrrCents / 100),
            }
          : {}),
      },
      is_public: false,
      is_archived: false,
      read_at: null,
      created_at: now,
      updated_at: now,
    }

    let write
    try {
      write = await insertFeedbackWithAtomicQuota({
        admin,
        feedback: feedbackRow,
        media: mediaRows,
        bypassQuota: hasE2EBypass(request),
        allowReplay: Boolean(submittedId),
        recordFirstFeedback: true,
      })
    } catch (insertErr) {
      await cleanupUploadedObjects()
      console.error('Feedback insert error:', insertErr)
      return jsonError('Failed to save feedback', 500)
    }
    if (write.status === 'replayed') {
      await cleanupUploadedObjects()
      return NextResponse.json(
        { success: true, id: write.feedbackId, replayed: true },
        { headers: { ...CORS_HEADERS, 'Idempotency-Replayed': 'true' } },
      )
    }
    if (write.status === 'quota_reached') {
      await cleanupUploadedObjects()
      return NextResponse.json({
        error: 'This project has reached its monthly feedback limit. Upgrade to Pro to continue collecting feedback.',
        code: 'feedback_quota_reached',
      }, { status: 403, headers: CORS_HEADERS })
    }
    if (write.status === 'project_frozen') {
      await cleanupUploadedObjects()
      return jsonError('This project is frozen because the workspace is over its current plan limit.', 403)
    }
    if (write.status === 'project_not_found') {
      await cleanupUploadedObjects()
      return jsonError('Invalid project key', 401)
    }
    if (write.status === 'id_conflict') {
      await cleanupUploadedObjects()
      return jsonError('Failed to save feedback', 500)
    }

    // first_feedback_received is already recorded atomically inside insertFeedbackWithAtomicQuota;
    // run referral qualification asynchronously so it never blocks widget response latency.
    after(() =>
      recordActivationMilestone({
        projectId: project.id,
        userId: project.owner_user_id,
        eventName: 'first_feedback_received',
        admin,
      }),
    )

    // Best-effort persist additive migration 067 telemetry & customer MRR fields
    if (telemetry || customer) {
      let endUserId: string | null = null
      let effectiveMrrCents = customer?.mrrCents || 0
      if (customer && (customer.externalId || customer.email)) {
        try {
          const rawCustomerObj =
            rawCustomer && typeof rawCustomer === 'object' && !Array.isArray(rawCustomer)
              ? (rawCustomer as Record<string, unknown>)
              : null
          const mrrExplicitlyProvided = Boolean(
            customerMrrVerified ||
            (rawCustomerObj && (
              typeof rawCustomerObj.mrr === 'number'
              || typeof rawCustomerObj.mrr === 'string'
              || typeof rawCustomerObj.mrrCents === 'number'
              || typeof rawCustomerObj.mrr_cents === 'number'
            )),
          )
          const synced = await syncEndUserRecord(admin, {
            projectId: project.id,
            externalId: customer.externalId,
            email: customer.email,
            name: customer.name,
            company: customer.company,
            plan: customer.plan,
            mrrCents: customer.mrrCents,
            mrrExplicit: mrrExplicitlyProvided,
            verified: customerMrrVerified,
            mrrSource: customerMrrVerified ? 'jwt' : null,
            traits: customer.traits,
          })
          endUserId = synced.endUserId
          effectiveMrrCents = synced.effectiveMrrCents
        } catch {
          // Never let end_users unique-constraint races block telemetry persistence on feedback
        }
      }

      try {
        await admin
          .from('feedback')
          .update({
            ...(telemetry ? { telemetry } : {}),
            ...(customer
              ? {
                  ...(endUserId ? { end_user_id: endUserId } : {}),
                  customer_mrr_cents: effectiveMrrCents,
                  customer_plan: customer.plan,
                  customer_company: customer.company,
                }
              : {}),
          })
          .eq('id', feedbackId)
      } catch {
        // Ignore if migration 067 has not been applied yet; telemetry/customer are already preserved in metadata
      }
    }

    // Queue and deliver webhooks inside after() so Vercel serverless completes them reliably.
    if (project.webhooks) {
      after(async () => {
        try {
          const instantWebhookCheck = await checkScopedRateLimit({
            request,
            admin,
            route: 'widget-webhook-instant',
            scopeKey: project.id,
            limit: 10,
            windowSeconds: 600,
          })
          const jobIds = await enqueueWebhookJobs(
            project.webhooks,
            feedbackRow,
            { id: project.id, name: project.name },
            'feedback.new',
            webhookEndpointLimit,
            { forceDigest: !instantWebhookCheck.allowed },
          )
          if (jobIds.length > 0) {
            await processWebhookJobs({ jobIds, limit: jobIds.length })
          }
        } catch {
          // Webhook errors are logged in webhook_deliveries/webhook_jobs
        }
      })
    }

    after(() => notifyProjectOwnerOfNewFeedback(
      { id: project.id, name: project.name, owner_user_id: project.owner_user_id },
      {
        message: feedbackRow.message,
        type: feedbackRow.type,
        email: feedbackRow.email,
        url: feedbackRow.url,
        rating: feedbackRow.rating,
        created_at: feedbackRow.created_at,
      },
    ))

    // Best-effort auto-link new submissions into an active persisted signal cluster so Signals stays fresh without manual re-synthesis.
    after(async () => {
      let linkedSignalId: string | null = null
      try {
        const { data: activeSignals } = await admin
          .from('feedback_signals')
          .select('id, title, summary, category, keywords, feedback_count, vote_count, total_mrr_cents, priority')
          .eq('project_id', project.id)
          .in('status', ['open', 'planned', 'in_progress'])
          .order('impact_score', { ascending: false })
          .limit(60)

        if (activeSignals && activeSignals.length > 0) {
          const incomingType = (feedbackRow.type || '').toLowerCase()
          const compatibleSignals = (activeSignals as Array<{
            id: string
            title: string
            summary?: string | null
            category?: string | null
            keywords?: string[] | null
            feedback_count: number | null
            vote_count: number | null
            total_mrr_cents: number | null
            priority: FeedbackPriority | null
          }>).filter((sig) => {
            const sigCat = (sig.category || '').toLowerCase()
            if (!sigCat || !incomingType) return true
            if (incomingType === 'praise') return sigCat === 'praise'
            if (sigCat === 'praise') return false
            return sigCat === incomingType || (incomingType === 'bug' && sigCat === 'bug')
          })

          if (compatibleSignals.length > 0) {
            const match = findBestMatchingSignal(
              feedbackRow.message,
              compatibleSignals,
              0.34,
            )
            if (match) {
              const { data: linkedRow } = await admin
                .from('feedback')
                .update({ signal_id: match.signal.id, updated_at: new Date().toISOString() })
                .eq('id', feedbackId)
                .eq('project_id', project.id)
                .is('signal_id', null)
                .select('id')
                .maybeSingle()

              if (linkedRow) {
                linkedSignalId = match.signal.id
                const actorFingerprint = buildSignalActorFingerprint({
                  ip: extractClientIp(request),
                  email: feedbackRow.email,
                })
                const signalGuard = await evaluateSignalAutoClusterGuard({
                  admin,
                  request,
                  signalId: match.signal.id,
                  actorFingerprint,
                })
                if (signalGuard.allowIncrement) {
                  const nextFeedbackCount = (match.signal.feedback_count || 0) + 1
                  const nextTotalMrrCents = (match.signal.total_mrr_cents || 0) + (customer?.mrrCents || 0)
                  const nextImpact = computeImpactScore({
                    feedbackCount: nextFeedbackCount,
                    voteCount: match.signal.vote_count || 0,
                    totalMrrCents: nextTotalMrrCents,
                    priority: match.signal.priority || 'medium',
                    lastActivityIso: feedbackRow.created_at,
                  })

                  await admin
                    .from('feedback_signals')
                    .update({
                      feedback_count: nextFeedbackCount,
                      total_mrr_cents: nextTotalMrrCents,
                      impact_score: nextImpact,
                      updated_at: new Date().toISOString(),
                    })
                    .eq('id', match.signal.id)
                    .eq('project_id', project.id)
                }
              }
            }
          }
        }
      } catch {
        // Best-effort auto-linking must never disrupt feedback ingestion
      }

      // Automatic server-side Stripe / Dodo MRR enrichment (Pro-only, skips if JWT already verified MRR)
      if (feedbackRow.email && !(customerToken && customer?.mrrCents)) {
        try {
          const { getUserEntitlementsOnly } = await import('@/lib/billing')
          const { entitlements } = await getUserEntitlementsOnly(project.owner_user_id)
          if (entitlements.mrrEnrichment) {
            await enrichFeedbackMrrFromProviders({
              admin,
              projectId: project.id,
              feedbackId,
              signalId: linkedSignalId,
              email: feedbackRow.email,
            })
          }
        } catch {
          // Non-blocking MRR lookup
        }
      }
    })

    return NextResponse.json(
      { success: true, id: feedbackId },
      {
        status: 201,
        headers: {
          ...CORS_HEADERS,
          'X-RateLimit-Remaining': String(remaining),
        },
      }
    )
  } catch (err) {
    console.error('Feedback submission error:', err)
    return jsonError('Internal server error', 500)
  }
}
