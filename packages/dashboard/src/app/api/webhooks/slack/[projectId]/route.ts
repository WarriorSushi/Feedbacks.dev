import { after, NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { loadProjectExtraSecret } from '@/lib/integration-secrets'
import { readRequestBodyWithLimit, RequestBodyTooLargeError } from '@/lib/request-body-limit'
import { parseSlackSlashCommand, verifySlackSignature } from '@/lib/closed-loop-webhooks'
import { insertFeedbackWithAtomicQuota } from '@/lib/atomic-quota-writes'
import { getUserEntitlementsOnly } from '@/lib/billing'
import { notifyProjectOwnerOfNewFeedback } from '@/lib/notifications'
import { enqueueWebhookJobs, processWebhookJobs } from '@/lib/webhook-delivery'
import { publicEnv } from '@/lib/public-env'
import type { Feedback, FeedbackType, WebhookConfig } from '@/lib/types'

const MAX_SLACK_BYTES = 128 * 1024
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const { projectId } = await context.params
    if (!UUID_RE.test(projectId)) {
      return NextResponse.json({ error: 'Invalid project identifier.' }, { status: 400 })
    }

    let bodyBytes: Uint8Array
    try {
      bodyBytes = await readRequestBodyWithLimit(request, MAX_SLACK_BYTES)
    } catch (error) {
      if (error instanceof RequestBodyTooLargeError) {
        return NextResponse.json({ error: 'Payload too large' }, { status: 413 })
      }
      throw error
    }
    const rawBody = new TextDecoder().decode(bodyBytes)
    const contentType = (request.headers.get('content-type') || '').toLowerCase()

    const admin = await createAdminSupabase()
    const [signingSecret, { data: project }] = await Promise.all([
      loadProjectExtraSecret(admin, projectId, 'slack_signing'),
      admin
        .from('projects')
        .select('id, name, owner_user_id, plan_frozen_at, webhooks')
        .eq('id', projectId)
        .maybeSingle(),
    ])
    if (!signingSecret || !project) {
      return NextResponse.json({ error: 'Slack capture is not configured for this project.' }, { status: 404 })
    }

    // Always verify Slack HMAC signature before processing any payload (including url_verification)
    const valid = verifySlackSignature(
      rawBody,
      request.headers.get('x-slack-request-timestamp'),
      request.headers.get('x-slack-signature'),
      signingSecret,
    )
    if (!valid) {
      return NextResponse.json({ error: 'Invalid Slack signature.' }, { status: 401 })
    }

    // Ignore Slack Events API retries so 3-second delivery retries never duplicate captured items
    if (request.headers.get('x-slack-retry-num')) {
      return NextResponse.json({ ok: true, retry_ignored: true })
    }

    if (contentType.includes('application/json')) {
      let json: {
        type?: string
        challenge?: string
        event?: { type?: string; reaction?: string; user?: string; item?: { channel?: string; ts?: string } }
      } = {}
      try {
        json = JSON.parse(rawBody || '{}')
      } catch {
        return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 })
      }
      if (json.type === 'url_verification' && typeof json.challenge === 'string') {
        return NextResponse.json({ challenge: json.challenge })
      }
    }

    const now = new Date().toISOString()
    const feedbackId = crypto.randomUUID()

    const fanoutCreatedFeedback = (feedbackPayload: Record<string, unknown>) => {
      after(async () => {
        try {
          const { entitlements } = await getUserEntitlementsOnly(project.owner_user_id)
          if (project.webhooks && entitlements.webhooks) {
            const jobIds = await enqueueWebhookJobs(
              project.webhooks as WebhookConfig,
              feedbackPayload as unknown as Feedback,
              { id: project.id, name: project.name },
              'feedback.new',
              entitlements.webhookEndpointLimit,
            )
            if (jobIds.length > 0) {
              await processWebhookJobs({ jobIds, limit: jobIds.length })
            }
          }
        } catch {
          // Non-blocking outbound delivery
        }
      })
      after(() =>
        notifyProjectOwnerOfNewFeedback(
          { id: project.id, name: project.name, owner_user_id: project.owner_user_id },
          {
            message: String(feedbackPayload.message || ''),
            type: (feedbackPayload.type as FeedbackType | null) || 'idea',
            email: null,
            url: null,
            rating: null,
            created_at: String(feedbackPayload.created_at || now),
          },
        ),
      )
    }

    if (contentType.includes('application/x-www-form-urlencoded')) {
      const cmd = parseSlackSlashCommand(rawBody)
      if (!cmd) {
        return NextResponse.json({
          response_type: 'ephemeral',
          text: 'Usage: `/feedbacks <describe the bug or feature request>`',
        })
      }
      const isBug = /\b(bug|error|broken|crash|504|500|timeout|fail)\b/i.test(cmd.text)
      const feedbackPayload = {
        id: feedbackId,
        project_id: projectId,
        message: cmd.text,
        email: null,
        url: null,
        user_agent: `slack/${cmd.channelName}`,
        type: isBug ? 'bug' : 'idea',
        rating: null,
        priority: isBug ? 'high' : 'medium',
        status: 'new',
        tags: ['slack-capture', cmd.channelName.toLowerCase().slice(0, 24)],
        screenshot_url: null,
        screenshot_path: null,
        attachments: null,
        metadata: { source: 'slack_command', slack_user: cmd.userName, slack_channel: cmd.channelName },
        is_public: false,
        is_archived: false,
        read_at: null,
        created_at: now,
        updated_at: now,
      }

      const write = await insertFeedbackWithAtomicQuota({
        admin,
        feedback: feedbackPayload,
        media: [],
        bypassQuota: false,
        allowReplay: false,
        recordFirstFeedback: true,
      })

      if (write.status === 'quota_reached') {
        return NextResponse.json({
          response_type: 'ephemeral',
          text: 'This feedbacks.dev workspace reached its monthly Free limit (500/mo). Upgrade to Pro for unlimited Slack captures.',
        })
      }
      if (write.status === 'project_frozen' || write.status !== 'created') {
        return NextResponse.json({
          response_type: 'ephemeral',
          text: 'Could not save report: this feedbacks.dev project is currently paused.',
        })
      }

      fanoutCreatedFeedback(feedbackPayload)
      return NextResponse.json({
        response_type: 'ephemeral',
        text: `Captured in feedbacks.dev (#${cmd.channelName}): "${cmd.text.slice(0, 120)}"\nView: ${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/feedback/${feedbackId}`,
      })
    }

    // Events API: emoji reactions (:bulb:, :bug:, :pushpin:)
    if (contentType.includes('application/json')) {
      const payload = JSON.parse(rawBody) as {
        event?: { type?: string; reaction?: string; user?: string; item?: { channel?: string; ts?: string } }
      }
      const ev = payload.event
      if (ev?.type === 'reaction_added' && ['bulb', 'bug', 'pushpin'].includes(ev.reaction || '')) {
        const type = ev.reaction === 'bug' ? 'bug' : 'idea'
        const feedbackPayload = {
          id: feedbackId,
          project_id: projectId,
          message: `Slack message flagged with :${ev.reaction}: in channel ${ev.item?.channel || 'unknown'} (ts: ${ev.item?.ts || 'unknown'}).`,
          email: null,
          url: null,
          user_agent: 'slack-reaction',
          type,
          rating: null,
          priority: type === 'bug' ? 'high' : 'medium',
          status: 'new',
          tags: ['slack-reaction', ev.reaction || 'flag'],
          screenshot_url: null,
          screenshot_path: null,
          attachments: null,
          metadata: { source: 'slack_reaction', channel: ev.item?.channel, ts: ev.item?.ts, reaction: ev.reaction },
          is_public: false,
          is_archived: false,
          read_at: null,
          created_at: now,
          updated_at: now,
        }
        const write = await insertFeedbackWithAtomicQuota({
          admin,
          feedback: feedbackPayload,
          media: [],
          bypassQuota: false,
          allowReplay: false,
          recordFirstFeedback: false,
        })
        if (write.status === 'created') {
          fanoutCreatedFeedback(feedbackPayload)
        }
      }
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Slack webhook failed' }, { status: 500 })
  }
}
