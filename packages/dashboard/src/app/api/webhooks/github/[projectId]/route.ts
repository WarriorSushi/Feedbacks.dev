import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { readRequestBodyWithLimit, RequestBodyTooLargeError } from '@/lib/request-body-limit'
import {
  closeFeedbackLoop,
  findSignalsForExternalIssue,
  parseGitHubClosedIssue,
  verifyGitHubWebhookSignature,
} from '@/lib/closed-loop'
import { loadClosedLoopWebhookSecret } from '@/lib/integration-secrets'
import type { Project } from '@/lib/types'

const MAX_WEBHOOK_BYTES = 256 * 1024
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

type RouteParams = { params: Promise<{ projectId: string }> }

/**
 * Per-project two-way GitHub Issues closed-loop webhook:
 * Customers configure their own GitHub repo webhook pointing here with their
 * own project-scoped secret stored encrypted in feedbacks.dev.
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { projectId } = await params
    if (!UUID_RE.test(projectId)) {
      return NextResponse.json({ error: 'Invalid project identifier' }, { status: 400 })
    }

    const admin = await createAdminSupabase()
    const secret = await loadClosedLoopWebhookSecret(admin, projectId, 'github')
    if (!secret) {
      return NextResponse.json({ error: 'GitHub closed-loop secret is not configured for this project' }, { status: 404 })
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
    const signature = request.headers.get('x-hub-signature-256')
    if (!verifyGitHubWebhookSignature(rawBody, signature, secret)) {
      return NextResponse.json({ error: 'Invalid GitHub webhook signature' }, { status: 401 })
    }

    const eventName = request.headers.get('x-github-event')
    if (eventName?.toLowerCase() === 'ping') {
      return NextResponse.json({ ok: true, pong: true, project_id: projectId })
    }

    let payload: unknown
    try {
      payload = JSON.parse(rawBody)
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 })
    }

    const closedIssue = parseGitHubClosedIssue(eventName, payload)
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

    const matchedSignals = (await findSignalsForExternalIssue(admin, closedIssue, projectId))
      .filter((sig) => sig.project_id === projectId)
    if (matchedSignals.length === 0) {
      return NextResponse.json({ matched: 0 })
    }

    let totalClosedFeedback = 0
    let totalNotifications = 0
    const draftedReleaseNotes: string[] = []

    for (const sig of matchedSignals) {
      if (sig.status === 'shipped') continue
      const loopResult = await closeFeedbackLoop({
        admin,
        project: project as Pick<Project, 'id' | 'name' | 'owner_user_id'>,
        signal: sig,
        releaseSummary: `Resolved via GitHub (${closedIssue.issueId || closedIssue.title}). ${sig.summary || ''}`.trim(),
        draftReleaseNote: true,
      })

      totalClosedFeedback += loopResult.closedFeedbackIds.length
      totalNotifications += loopResult.boardNotificationsSent + loopResult.requesterNotificationsSent
      if (loopResult.draftedReleaseNoteId) {
        draftedReleaseNotes.push(loopResult.draftedReleaseNoteId)
      }
    }

    return NextResponse.json({
      matched: matchedSignals.length,
      shipped: true,
      closed_feedback_count: totalClosedFeedback,
      drafted_release_notes: draftedReleaseNotes.length,
      notifications_sent: totalNotifications,
    })
  } catch {
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}
