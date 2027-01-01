import { after, NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { readJsonBody } from '@/lib/api-request'
import { checkRateLimit } from '@/lib/rate-limit'
import { insertFeedbackWithAtomicQuota } from '@/lib/atomic-quota-writes'
import { validateAndSanitizeFeedbackImage, MAX_SCREENSHOT_SIZE } from '@/lib/feedback-media-validation'
import { enrichFeedbackMrrFromProviders } from '@/lib/mrr-enrichment'
import { getUserEntitlementsOnly } from '@/lib/billing'
import type { FeedbackType } from '@/lib/types'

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
  if (link.max_uses && link.use_count >= link.max_uses) {
    return NextResponse.json({ error: 'This capture link has reached its submission limit.' }, { status: 410 })
  }

  const bodyResult = await readJsonBody<{
    message?: string
    type?: string
    email?: string
    screenshotDataUrl?: string
    pageUrl?: string
  }>(request, { maxBytes: 5 * 1024 * 1024 })
  if (!bodyResult.ok) return bodyResult.response

  const message = (bodyResult.data.message || '').trim().slice(0, 2000)
  if (message.length < 3) {
    return NextResponse.json({ error: 'Please describe the issue (at least 3 characters).' }, { status: 400 })
  }

  const type = (bodyResult.data.type && VALID_TYPES.has(bodyResult.data.type as FeedbackType)
    ? bodyResult.data.type
    : link.default_type || 'bug') as FeedbackType
  const email = (bodyResult.data.email || '').trim().toLowerCase()
  const safeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email.slice(0, 200) : null

  const { data: project } = await admin
    .from('projects')
    .select('id, name, owner_user_id, plan_frozen_at')
    .eq('id', link.project_id)
    .maybeSingle()

  if (!project || project.plan_frozen_at) {
    return NextResponse.json({ error: 'Project is currently unavailable.' }, { status: 404 })
  }

  const feedbackId = crypto.randomUUID()
  let screenshotPath: string | null = null
  const mediaRows: Array<{
    feedback_id: string
    project_id: string
    kind: 'screenshot'
    storage_bucket: 'feedback_screenshots'
    storage_path: string
    mime_type: string
    byte_size: number
    width: number | null
    height: number | null
  }> = []

  const dataUrl = bodyResult.data.screenshotDataUrl
  if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
    const commaIdx = dataUrl.indexOf(',')
    if (commaIdx > 0) {
      const header = dataUrl.slice(5, commaIdx).split(';')[0]
      const buf = Buffer.from(dataUrl.slice(commaIdx + 1), 'base64')
      if (buf.length > 0 && buf.length <= MAX_SCREENSHOT_SIZE) {
        const validated = await validateAndSanitizeFeedbackImage({
          buffer: buf,
          claimedMimeType: header,
          originalFilename: 'capture-link-screenshot',
          maxBytes: MAX_SCREENSHOT_SIZE,
          outputMode: 'webp',
        })
        screenshotPath = `${project.id}/${feedbackId}.${validated.extension}`
        const upload = await admin.storage
          .from('feedback_screenshots')
          .upload(screenshotPath, validated.buffer, { contentType: validated.mimeType, upsert: false })
        if (!upload.error) {
          mediaRows.push({
            feedback_id: feedbackId,
            project_id: project.id,
            kind: 'screenshot',
            storage_bucket: 'feedback_screenshots',
            storage_path: screenshotPath,
            mime_type: validated.mimeType,
            byte_size: validated.size,
            width: null,
            height: null,
          })
        } else {
          screenshotPath = null
        }
      }
    }
  }

  const now = new Date().toISOString()
  const write = await insertFeedbackWithAtomicQuota({
    admin,
    feedback: {
      id: feedbackId,
      project_id: project.id,
      message,
      email: safeEmail,
      url: bodyResult.data.pageUrl?.slice(0, 500) || null,
      user_agent: request.headers.get('user-agent') || 'capture-link',
      type,
      rating: null,
      priority: type === 'bug' ? 'high' : 'medium',
      status: 'new',
      tags: ['capture-link'],
      screenshot_url: null,
      screenshot_path: screenshotPath,
      attachments: null,
      metadata: { source: 'capture_link', capture_link_id: link.id },
      is_public: false,
      is_archived: false,
      read_at: null,
      created_at: now,
      updated_at: now,
    },
    media: mediaRows,
    bypassQuota: false,
    allowReplay: false,
    recordFirstFeedback: true,
  })

  if (write.status !== 'created') {
    return NextResponse.json(
      { error: write.status === 'quota_reached' ? 'This project reached its monthly feedback limit.' : 'Could not save report.' },
      { status: write.status === 'quota_reached' ? 403 : 500 },
    )
  }

  await admin
    .from('capture_links')
    .update({ use_count: (link.use_count || 0) + 1 })
    .eq('id', link.id)

  if (safeEmail) {
    after(async () => {
      try {
        const { entitlements } = await getUserEntitlementsOnly(project.owner_user_id)
        if (entitlements.mrrEnrichment) {
          await enrichFeedbackMrrFromProviders({
            admin,
            projectId: project.id,
            feedbackId,
            email: safeEmail,
          })
        }
      } catch {
        // Non-blocking enrichment
      }
    })
  }

  return NextResponse.json({ ok: true, id: feedbackId }, { status: 201 })
}
