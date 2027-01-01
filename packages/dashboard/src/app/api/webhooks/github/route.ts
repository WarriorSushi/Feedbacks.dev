import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { readRequestBodyWithLimit, RequestBodyTooLargeError } from '@/lib/request-body-limit'
import {
  closeFeedbackLoop,
  findSignalsForExternalIssue,
  parseGitHubClosedIssue,
  verifyGitHubWebhookSignature,
} from '@/lib/closed-loop'
import type { Project } from '@/lib/types'

const MAX_WEBHOOK_BYTES = 256 * 1024

/**
 * Two-way GitHub Issues closed-loop webhook:
 * Verifies HMAC-SHA256 (`x-hub-signature-256`), handles `issues` events with
 * `action === "closed"`, marks linked signals `shipped`, closes linked feedback,
 * auto-drafts a What's New release note, and notifies subscribers safely.
 */
export async function POST(request: NextRequest) {
  try {
    const secret = process.env.GITHUB_WEBHOOK_SECRET
    if (!secret) {
      return NextResponse.json({ error: 'GitHub webhook secret is not configured' }, { status: 503 })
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
      return NextResponse.json({ ok: true, pong: true })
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

    const admin = await createAdminSupabase()
    const signals = await findSignalsForExternalIssue(admin, closedIssue)
    if (signals.length === 0) {
      return NextResponse.json({ matched: 0 })
    }

    let totalClosedFeedback = 0
    let totalNotifications = 0
    const draftedReleaseNotes: string[] = []

    const projectIds = Array.from(new Set(signals.map((s) => s.project_id)))
    const { data: matchedProjects } = await admin
      .from('projects')
      .select('id, name, owner_user_id, plan_frozen_at')
      .in('id', projectIds)
    const activeProjects = (matchedProjects || []).filter((p) => !p.plan_frozen_at)
    const uniqueOwners = new Set(activeProjects.map((p) => p.owner_user_id))
    if (uniqueOwners.size > 1) {
      return NextResponse.json(
        { error: 'Ambiguous cross-tenant issue match. Configure project-scoped /api/webhooks/github/[projectId] instead.' },
        { status: 409 },
      )
    }
    const projectMap = new Map(activeProjects.map((p) => [p.id, p]))

    for (const sig of signals) {
      if (sig.status === 'shipped') continue
      const project = projectMap.get(sig.project_id)
      if (!project) continue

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
      matched: signals.length,
      shipped: true,
      closed_feedback_count: totalClosedFeedback,
      drafted_release_notes: draftedReleaseNotes.length,
      notifications_sent: totalNotifications,
    })
  } catch {
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}
