import type { SupabaseClient } from '@supabase/supabase-js'
import {
  notifyPublicBoardSubscribersOfStatusChange,
  notifyRequestersOfShippedFeedback,
} from './notifications'
import { publicEnv } from './public-env'
import type { Feedback, FeedbackSignal, Project } from './types'
import type { ParsedClosedIssue } from './closed-loop-webhooks'

export {
  verifyLinearWebhookSignature,
  verifyGitHubWebhookSignature,
  verifyJiraWebhookSecret,
  verifySlackSignature,
  parseLinearClosedIssue,
  parseGitHubClosedIssue,
  parseJiraClosedIssue,
  parseSlackSlashCommand,
  type ParsedClosedIssue,
} from './closed-loop-webhooks'

/**
 * Safely match feedback_signals linked to a Linear or GitHub issue using parameterized
 * queries (no raw `.or()` string interpolation of untrusted payloads).
 */
const CLOSED_LOOP_SIGNAL_COLUMNS =
  'id, project_id, title, summary, category, status, priority, feedback_count, vote_count, total_mrr_cents, impact_score, keywords, external_issue_provider, external_issue_id, external_issue_url, shipped_at, created_at, updated_at'

export async function findSignalsForExternalIssue(
  admin: SupabaseClient,
  issue: ParsedClosedIssue,
  projectId?: string,
): Promise<FeedbackSignal[]> {
  const seen = new Map<string, FeedbackSignal>()

  const [byIdRes, byUrlRes] = await Promise.all([
    issue.issueId
      ? (() => {
          let query = admin
            .from('feedback_signals')
            .select(CLOSED_LOOP_SIGNAL_COLUMNS)
            .eq('external_issue_provider', issue.provider)
            .eq('external_issue_id', issue.issueId)
          if (projectId) query = query.eq('project_id', projectId)
          return query.limit(20)
        })()
      : Promise.resolve({ data: null }),
    issue.issueUrl
      ? (() => {
          let query = admin
            .from('feedback_signals')
            .select(CLOSED_LOOP_SIGNAL_COLUMNS)
            .eq('external_issue_provider', issue.provider)
            .eq('external_issue_url', issue.issueUrl)
          if (projectId) query = query.eq('project_id', projectId)
          return query.limit(20)
        })()
      : Promise.resolve({ data: null }),
  ])

  for (const row of ((byIdRes.data || []) as unknown as FeedbackSignal[])) {
    seen.set(row.id, row)
  }
  for (const row of ((byUrlRes.data || []) as unknown as FeedbackSignal[])) {
    seen.set(row.id, row)
  }

  return Array.from(seen.values())
}

export interface CloseLoopResult {
  closedFeedbackIds: string[]
  draftedReleaseNoteId: string | null
  publicReplyPosted: boolean
  boardNotificationsSent: number
  requesterNotificationsSent: number
  notificationsGatedByPlan: boolean
}

/**
 * Unified Closed-Loop Execution Engine:
 * 1) Marks signal `shipped` + linked feedback `closed` with `resolved_at`
 * 2) Posts an official public team reply on the primary item
 * 3) Optionally auto-drafts a What's New release note (`product_updates`)
 * 4) Safely notifies public-board subscribers & requesters (Pro server-side entitlement gated,
 *    zero plaintext email addresses returned).
 */
export async function closeFeedbackLoop(input: {
  admin: SupabaseClient
  project: Pick<Project, 'id' | 'name' | 'owner_user_id'>
  signal?: Pick<FeedbackSignal, 'id' | 'title' | 'summary'> | null
  signalId?: string | null
  feedbackIds?: string[]
  releaseSummary: string
  draftReleaseNote?: boolean
  actorUserId?: string | null
}): Promise<CloseLoopResult> {
  const now = new Date().toISOString()
  const signalId = input.signal?.id || input.signalId || null
  const isPersistedSignal = Boolean(signalId && !signalId.startsWith('live-'))
  const summary = input.releaseSummary.trim().slice(0, 1800)

  let signalTitle = input.signal?.title || 'Product update'
  if (isPersistedSignal && signalId) {
    const { data: updatedSig } = await input.admin
      .from('feedback_signals')
      .update({ status: 'shipped', shipped_at: now, updated_at: now })
      .eq('id', signalId)
      .eq('project_id', input.project.id)
      .select('id, title')
      .maybeSingle()
    if (updatedSig?.title) signalTitle = updatedSig.title
  }

  // Fetch target feedback items before updating so we preserve oldStatus & requester emails
  let targetItems: Array<Pick<Feedback, 'id' | 'message' | 'status' | 'email' | 'is_public'>> = []
  if (isPersistedSignal && signalId) {
    const { data } = await input.admin
      .from('feedback')
      .select('id, message, status, email, is_public')
      .eq('signal_id', signalId)
      .eq('project_id', input.project.id)
      .limit(100)
    targetItems = (data || []) as typeof targetItems
  }

  if (Array.isArray(input.feedbackIds) && input.feedbackIds.length > 0) {
    const { data } = await input.admin
      .from('feedback')
      .select('id, message, status, email, is_public')
      .in('id', input.feedbackIds)
      .eq('project_id', input.project.id)
      .limit(100)
    const seen = new Set(targetItems.map((i) => i.id))
    for (const row of (data || []) as typeof targetItems) {
      if (!seen.has(row.id)) targetItems.push(row)
    }
  }

  const closedFeedbackIds = targetItems.map((item) => item.id)
  if (!input.signal?.title && (!isPersistedSignal || signalTitle === 'Product update') && targetItems[0]?.message) {
    const firstLine = targetItems[0].message.split('\n')[0].replace(/\s+/g, ' ').trim()
    if (firstLine) {
      signalTitle = firstLine.length <= 72 ? firstLine : `${firstLine.slice(0, 69).replace(/\s+\S*$/, '')}...`
    }
  }
  if (closedFeedbackIds.length > 0) {
    await input.admin
      .from('feedback')
      .update({ status: 'closed', resolved_at: now, updated_at: now })
      .in('id', closedFeedbackIds)
      .eq('project_id', input.project.id)
  }

  let publicReplyPosted = false
  const publicTargetIds = targetItems.filter((item) => item.is_public).slice(0, 10).map((item) => item.id)
  const replyIds = publicTargetIds.length > 0 ? publicTargetIds : closedFeedbackIds.slice(0, 1)
  if (replyIds.length > 0 && summary) {
    const { error: noteErr } = await input.admin.from('feedback_notes').insert(
      replyIds.map((fid) => ({
        feedback_id: fid,
        user_id: input.actorUserId || input.project.owner_user_id,
        content: `Shipped: ${summary}`,
        is_public: true,
      })),
    )
    publicReplyPosted = !noteErr
  }

  let draftedReleaseNoteId: string | null = null
  if (input.draftReleaseNote) {
    const safeTitle = `Shipped: ${signalTitle}`.trim().slice(0, 120)
    const safeSummary = (summary || `Shipped ${signalTitle}`).trim().slice(0, 280)
    const { data: draft, error: draftErr } = await input.admin
      .from('product_updates')
      .insert({
        project_id: input.project.id,
        title: safeTitle,
        summary: safeSummary,
        highlights: [],
        status: 'draft',
        is_enabled: true,
        ctas: [],
        created_by: input.actorUserId || input.project.owner_user_id,
        created_at: now,
        updated_at: now,
      })
      .select('id')
      .maybeSingle()
    if (draftErr) {
      console.error('[closed-loop] Failed to draft release note:', draftErr.message)
    }
    draftedReleaseNoteId = draft?.id || null
  }

  // Safe voter & requester notifications (Pro-entitled on the server, deduplicated to <=1 email per human)
  let boardNotificationsSent = 0
  let boardUrl: string | null = null
  const { data: board } = await input.admin
    .from('public_board_settings')
    .select('id, slug, title, display_name, enabled')
    .eq('project_id', input.project.id)
    .maybeSingle()

  if (board?.enabled && board.slug) {
    boardUrl = `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/p/${board.slug}`
  }

  const requesterEmails = Array.from(
    new Set(
      targetItems
        .filter((item) => item.status !== 'closed')
        .map((item) => item.email?.trim().toLowerCase())
        .filter((email): email is string => Boolean(email)),
    ),
  )

  const requesterResult = await notifyRequestersOfShippedFeedback({
    projectOwnerUserId: input.project.owner_user_id,
    projectName: input.project.name,
    title: signalTitle,
    releaseSummary: summary,
    recipientEmails: requesterEmails,
    boardUrl,
  })

  if (board?.enabled && board.slug) {
    // Send at most ONE board-follower status notification per shipped signal (preventing N-item spam bursts)
    const primaryPublicItem = targetItems.find((item) => item.is_public && item.status !== 'closed')
    if (primaryPublicItem) {
      const boardRes = await notifyPublicBoardSubscribersOfStatusChange({
        board: {
          id: board.id,
          slug: board.slug,
          title: board.title,
          display_name: board.display_name,
        },
        feedback: { id: primaryPublicItem.id, message: signalTitle || primaryPublicItem.message, status: 'closed' },
        oldStatus: primaryPublicItem.status,
        newStatus: 'shipped',
        actorUserId: input.actorUserId || input.project.owner_user_id,
        excludeEmails: new Set(requesterEmails),
      })
      boardNotificationsSent += boardRes.sent
    }
  }

  return {
    closedFeedbackIds,
    draftedReleaseNoteId,
    publicReplyPosted,
    boardNotificationsSent,
    requesterNotificationsSent: requesterResult.sent,
    notificationsGatedByPlan: requesterResult.gated,
  }
}
