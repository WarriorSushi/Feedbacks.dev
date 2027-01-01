import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { loadProjectExtraSecret } from '@/lib/integration-secrets'
import { readRequestBodyWithLimit, RequestBodyTooLargeError } from '@/lib/request-body-limit'
import { parseSlackSlashCommand, verifySlackSignature } from '@/lib/closed-loop-webhooks'
import { insertFeedbackWithAtomicQuota } from '@/lib/atomic-quota-writes'
import { publicEnv } from '@/lib/public-env'

const MAX_SLACK_BYTES = 128 * 1024

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const { projectId } = await context.params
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

    // Handle Slack URL verification challenge before signature check if JSON
    if (contentType.includes('application/json')) {
      const json = JSON.parse(rawBody || '{}') as { type?: string; challenge?: string; event?: { type?: string; reaction?: string; item?: { channel?: string; ts?: string } } }
      if (json.type === 'url_verification' && typeof json.challenge === 'string') {
        return NextResponse.json({ challenge: json.challenge })
      }
    }

    const admin = await createAdminSupabase()
    const signingSecret = await loadProjectExtraSecret(admin, projectId, 'slack_signing')
    if (!signingSecret) {
      return NextResponse.json({ error: 'Slack capture is not configured for this project.' }, { status: 404 })
    }

    const valid = verifySlackSignature(
      rawBody,
      request.headers.get('x-slack-request-timestamp'),
      request.headers.get('x-slack-signature'),
      signingSecret,
    )
    if (!valid) {
      return NextResponse.json({ error: 'Invalid Slack signature.' }, { status: 401 })
    }

    const now = new Date().toISOString()
    const feedbackId = crypto.randomUUID()

    if (contentType.includes('application/x-www-form-urlencoded')) {
      const cmd = parseSlackSlashCommand(rawBody)
      if (!cmd) {
        return NextResponse.json({
          response_type: 'ephemeral',
          text: 'Usage: `/feedbacks <describe the bug or feature request>`',
        })
      }
      const isBug = /\b(bug|error|broken|crash|504|500|timeout|fail)\b/i.test(cmd.text)
      await insertFeedbackWithAtomicQuota({
        admin,
        feedback: {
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
        },
        media: [],
        bypassQuota: false,
        allowReplay: false,
        recordFirstFeedback: true,
      })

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
        await insertFeedbackWithAtomicQuota({
          admin,
          feedback: {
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
          },
          media: [],
          bypassQuota: false,
          allowReplay: false,
          recordFirstFeedback: false,
        })
      }
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Slack webhook failed' }, { status: 500 })
  }
}
