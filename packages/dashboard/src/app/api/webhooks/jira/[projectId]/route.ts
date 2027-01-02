import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { loadClosedLoopWebhookSecret } from '@/lib/integration-secrets'
import { readRequestBodyWithLimit, RequestBodyTooLargeError } from '@/lib/request-body-limit'
import {
  closeFeedbackLoop,
  findSignalsForExternalIssue,
  parseJiraClosedIssue,
  verifyJiraWebhookSecret,
} from '@/lib/closed-loop'
import type { Project } from '@/lib/types'

const MAX_WEBHOOK_BYTES = 256 * 1024
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const { projectId } = await context.params
    if (!UUID_RE.test(projectId)) {
      return NextResponse.json({ error: 'Invalid project identifier' }, { status: 400 })
    }
    const admin = await createAdminSupabase()
    const secret = await loadClosedLoopWebhookSecret(admin, projectId, 'jira')
    if (!secret) {
      return NextResponse.json({ error: 'Jira closed-loop webhook is not configured for this project.' }, { status: 404 })
    }

    let bodyBytes: Uint8Array
    try {
      bodyBytes = await readRequestBodyWithLimit(request, MAX_WEBHOOK_BYTES)
    } catch (error) {
      if (error instanceof RequestBodyTooLargeError) {
        return NextResponse.json({ error: 'Webhook payload too large' }, { status: 413 })
      }
      throw error
    }

    const rawBody = new TextDecoder().decode(bodyBytes)
    const ok = verifyJiraWebhookSecret(
      rawBody,
      {
        signature: request.headers.get('x-hub-signature'),
        sharedSecret: request.headers.get('x-feedbacks-webhook-secret'),
      },
      secret,
    )
    if (!ok) {
      return NextResponse.json({ error: 'Invalid Jira webhook signature or secret.' }, { status: 401 })
    }

    let payload: unknown
    try {
      payload = JSON.parse(rawBody)
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 })
    }

    const closedIssue = parseJiraClosedIssue(payload)
    if (!closedIssue) {
      return NextResponse.json({ ignored: true })
    }

    const { data: project } = await admin
      .from('projects')
      .select('id, name, owner_user_id, plan_frozen_at')
      .eq('id', projectId)
      .maybeSingle()
    if (!project || project.plan_frozen_at) {
      return NextResponse.json({ error: 'Project unavailable' }, { status: 404 })
    }

    const signals = await findSignalsForExternalIssue(admin, closedIssue, project.id)
    if (signals.length === 0) {
      return NextResponse.json({ matched: 0 })
    }

    let totalClosed = 0
    for (const sig of signals) {
      if (sig.status === 'shipped') continue
      const res = await closeFeedbackLoop({
        admin,
        project: project as Pick<Project, 'id' | 'name' | 'owner_user_id'>,
        signal: sig,
        releaseSummary: `Resolved via Jira (${closedIssue.issueId}: ${closedIssue.title}).`,
        draftReleaseNote: true,
      })
      totalClosed += res.closedFeedbackIds.length
    }

    return NextResponse.json({ matched: signals.length, closed_feedback_count: totalClosed, shipped: true })
  } catch {
    return NextResponse.json({ error: 'Jira webhook processing failed' }, { status: 500 })
  }
}
