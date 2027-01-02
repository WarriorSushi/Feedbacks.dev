import { after, NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase, getRequestUser } from '@/lib/supabase-server'
import { evaluateBoardViewerAccess, resolveVerifiedBoardSubmitterEmail } from '@/lib/board-access'
import { assertCanReceiveFeedback, getUserEntitlementsOnly } from '@/lib/billing'
import { hasE2EBypass } from '@/lib/e2e'
import { notifyProjectOwnerOfNewFeedback } from '@/lib/notifications'
import { checkRateLimit, checkScopedRateLimit, evaluateSignalAutoClusterGuard } from '@/lib/rate-limit'
import { extractClientIp } from '@/lib/client-ip'
import {
  BOARD_SUBMIT_GLOBAL_LIMIT,
  BOARD_SUBMIT_GLOBAL_WINDOW_SECONDS,
  BOARD_SUBMIT_IP_LIMIT,
  BOARD_SUBMIT_IP_WINDOW_MINUTES,
  BOARD_WEBHOOK_INSTANT_LIMIT,
  BOARD_WEBHOOK_INSTANT_WINDOW_SECONDS,
  buildSignalActorFingerprint,
} from '@/lib/board-anti-abuse'
import { buildSuggestionEntries, isLikelySpam, normalizeBoardMessageTitle } from '@/lib/board-submissions'
import { isBoardPubliclyAccessible, parseBoardBranding } from '@/lib/public-board'
import { readJsonBody } from '@/lib/api-request'
import { insertFeedbackWithAtomicQuota } from '@/lib/atomic-quota-writes'
import { verifyPublicBoardCaptcha } from '@/lib/captcha'
import { enqueueWebhookJobs, processWebhookJobs } from '@/lib/webhook-delivery'
import { enrichFeedbackMrrFromProviders, syncEndUserRecord } from '@/lib/mrr-enrichment'
import { computeImpactScore, findBestMatchingSignal } from '@/lib/signals-engine'
import type { Feedback, FeedbackPriority, WebhookConfig } from '@/lib/types'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  const admin = await createAdminSupabase()

  // Per-IP rate limit
  const { allowed } = await checkRateLimit(
    req,
    'board-submit',
    BOARD_SUBMIT_IP_LIMIT,
    BOARD_SUBMIT_IP_WINDOW_MINUTES,
    slug,
  )

  if (!allowed) {
    return NextResponse.json(
      { error: 'Too many submissions. Try again in a few minutes.' },
      { status: 429, headers: { 'Retry-After': '300' } },
    )
  }

  // Validate board
  const { data: board } = await admin
    .from('public_board_settings')
    .select('*')
    .eq('slug', slug)
    .eq('enabled', true)
    .single()

  if (!board || !isBoardPubliclyAccessible(board)) {
    return NextResponse.json({ error: 'Board not found' }, { status: 404 })
  }

  const viewerUser = await getRequestUser()
  const access = await evaluateBoardViewerAccess({
    admin,
    board: board as Record<string, unknown> & { id?: string; project_id?: string; slug: string },
    getCookie: (name) => req.cookies.get(name)?.value,
    viewerUser,
  })
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.reason === 'locked' ? 'Private board authentication required' : 'Board not found' },
      { status: access.reason === 'locked' ? 403 : 404 },
    )
  }

  if (!board.allow_submissions) {
    return NextResponse.json({ error: 'Submissions are disabled' }, { status: 403 })
  }

  // Global per-board velocity cap across all IPs (stops distributed botnet floods)
  const globalRate = await checkScopedRateLimit({
    request: req,
    admin,
    route: 'board-submit-global',
    scopeKey: board.project_id,
    limit: BOARD_SUBMIT_GLOBAL_LIMIT,
    windowSeconds: BOARD_SUBMIT_GLOBAL_WINDOW_SECONDS,
  })
  if (!globalRate.allowed) {
    return NextResponse.json(
      { error: 'This board is receiving unusually high traffic. Please try again in a few minutes.' },
      { status: 429, headers: { 'Retry-After': String(BOARD_SUBMIT_GLOBAL_WINDOW_SECONDS) } },
    )
  }

  const bodyResult = await readJsonBody<{
    message?: string
    type?: string
    email?: string
    hp?: string
    captchaToken?: string
  }>(req)
  if (!bodyResult.ok) return bodyResult.response
  const body = bodyResult.data
  const { message, type, email, hp, captchaToken } = body

  const { data: projectOwner } = await admin
    .from('projects')
    .select('id,name,owner_user_id,plan_frozen_at,webhooks')
    .eq('id', board.project_id)
    .single()

  const isE2ERequest = hasE2EBypass(req)
  if (!isE2ERequest) {
    if (projectOwner?.plan_frozen_at) {
      return NextResponse.json({ error: 'This project is frozen because the workspace is over its current plan limit.' }, { status: 403 })
    }
    const entitlement = projectOwner
      ? await assertCanReceiveFeedback(projectOwner.owner_user_id)
      : null

    if (entitlement && !entitlement.allowed) {
      return NextResponse.json({ error: entitlement.message, code: entitlement.code }, { status: 403 })
    }
  }

  if (typeof hp === 'string' && hp.trim().length > 0) {
    return NextResponse.json({ error: 'Submission rejected' }, { status: 400 })
  }

  if (!isE2ERequest) {
    const captchaCheck = await verifyPublicBoardCaptcha({
      request: req,
      token: captchaToken,
      expectedAction: 'board_submit',
    })
    if (!captchaCheck.ok) {
      const status = captchaCheck.reason === 'unavailable' || captchaCheck.reason === 'misconfigured' ? 503 : 400
      return NextResponse.json(
        { error: 'Please complete the bot check and try posting again.' },
        { status },
      )
    }
  }

  if (!message || typeof message !== 'string' || message.trim().length < 5) {
    return NextResponse.json({
      error: 'Review the highlighted request title.',
      fieldErrors: { title: ['Write at least 5 characters so the team knows what you need.'] },
    }, { status: 400 })
  }

  if (message.length > 2000) {
    return NextResponse.json({
      error: 'Review the highlighted request details.',
      fieldErrors: { details: ['Keep the title and details under 2,000 characters total.'] },
    }, { status: 400 })
  }

  // Validate email if provided
  const trimmedEmail = email?.trim() || null
  if (trimmedEmail && !EMAIL_RE.test(trimmedEmail)) {
    return NextResponse.json({
      error: 'Review the highlighted email address.',
      fieldErrors: { email: ['Enter a valid email address or leave it blank.'] },
    }, { status: 400 })
  }

  if (isLikelySpam(message)) {
    return NextResponse.json({
      error: 'Rewrite the highlighted request before posting.',
      fieldErrors: { title: ['This looks automated or overly repetitive. Rewrite it in your own words.'] },
    }, { status: 400 })
  }

  const allowedTypes = board.show_types || ['idea', 'bug']
  const feedbackType = allowedTypes.includes(type) ? type : allowedTypes[0]
  const normalizedTitle = normalizeBoardMessageTitle(message)

  const { data: existingFeedback } = await admin
    .from('feedback')
    .select('id, message, status, vote_count')
    .eq('project_id', board.project_id)
    .eq('is_public', true)
    .eq('is_archived', false)
    .order('vote_count', { ascending: false })
    .limit(25)

  const suggestions = buildSuggestionEntries(message, existingFeedback || [])
  const exactDuplicate = (existingFeedback || []).find(
    (entry) => normalizeBoardMessageTitle(entry.message) === normalizedTitle,
  )

  if (exactDuplicate) {
    return NextResponse.json({
      error: 'A very similar request already exists. Vote on it instead or rewrite your submission if this is meaningfully different.',
      suggestions,
    }, { status: 409 })
  }

  const verifiedIdentity = resolveVerifiedBoardSubmitterEmail({
    boardSlug: slug,
    getCookie: (name) => req.cookies.get(name)?.value,
    viewerUser,
    submittedEmail: trimmedEmail,
  })
  if (
    board.require_email_to_vote === true &&
    !verifiedIdentity.verifiedEmail &&
    !access.isOwner
  ) {
    return NextResponse.json(
      {
        code: 'email_verification_required',
        error: 'Quickly verify your email to post on this board.',
      },
      { status: 401 },
    )
  }
  const boardBranding = parseBoardBranding(board as Record<string, unknown>)
  const holdForModeration = Boolean(
    boardBranding.moderateAnonymousPosts &&
    !verifiedIdentity.verifiedEmail &&
    !access.isOwner,
  )
  const actorFingerprint = buildSignalActorFingerprint({
    ip: extractClientIp(req),
    email: verifiedIdentity.verifiedEmail || trimmedEmail,
  })

  const feedbackId = crypto.randomUUID()
  let write
  try {
    write = await insertFeedbackWithAtomicQuota({
      admin,
      bypassQuota: isE2ERequest,
      bypassPlanFreeze: isE2ERequest,
      feedback: {
        id: feedbackId,
        project_id: board.project_id,
        message: message.trim(),
        type: feedbackType,
        email: trimmedEmail || verifiedIdentity.verifiedEmail,
        url: null,
        user_agent: 'public-board',
        status: 'new',
        priority: 'low',
        tags: [],
        metadata: {
          source: 'public_board',
          ...(holdForModeration ? { moderation_status: 'pending_approval' } : {}),
          ...(verifiedIdentity.method ? { identity_verification: verifiedIdentity.method } : {}),
        },
        is_public: !holdForModeration,
        is_archived: false,
        vote_count: 0,
        read_at: null,
      },
    })
  } catch {
    return NextResponse.json({ error: 'Failed to submit' }, { status: 500 })
  }
  if (write.status === 'quota_reached') {
    return NextResponse.json({
      error: 'This project has reached its monthly feedback limit. Upgrade to Pro to continue collecting feedback.',
      code: 'feedback_quota_reached',
    }, { status: 403 })
  }
  if (write.status === 'project_frozen') {
    return NextResponse.json({ error: 'This project is frozen because the workspace is over its current plan limit.' }, { status: 403 })
  }
  if (write.status === 'project_not_found') {
    return NextResponse.json({ error: 'Board not found' }, { status: 404 })
  }
  if (write.status !== 'created') {
    return NextResponse.json({ error: 'Failed to submit' }, { status: 500 })
  }

  const nowIso = new Date().toISOString()
  const projectDisplayName = projectOwner?.name || board.title || board.display_name || slug

  if (projectOwner?.owner_user_id) {
    after(() => notifyProjectOwnerOfNewFeedback(
      { id: board.project_id, name: projectDisplayName, owner_user_id: projectOwner.owner_user_id },
      {
        message: message.trim(),
        type: feedbackType,
        email: trimmedEmail,
        url: null,
        rating: null,
        created_at: nowIso,
      },
    ))

    after(async () => {
      let effectiveMrrCents = 0
      let linkedSignalId: string | null = null

      // Verified-identity-only MRR linking: anonymous typed emails must NEVER inherit MRR or call Stripe/Dodo.
      if (verifiedIdentity.verifiedEmail) {
        try {
          const isJwtVerified = verifiedIdentity.method === 'jwt_sso'
          const synced = await syncEndUserRecord(admin, {
            projectId: board.project_id,
            externalId: isJwtVerified ? verifiedIdentity.ssoIdentity?.externalId || null : null,
            email: verifiedIdentity.verifiedEmail,
            name: isJwtVerified ? verifiedIdentity.ssoIdentity?.name || null : null,
            company: isJwtVerified ? verifiedIdentity.ssoIdentity?.company || null : null,
            plan: isJwtVerified ? verifiedIdentity.ssoIdentity?.plan || null : null,
            mrrCents: isJwtVerified ? verifiedIdentity.ssoIdentity?.mrrCents || 0 : 0,
            mrrExplicit: isJwtVerified && (verifiedIdentity.ssoIdentity?.mrrCents || 0) > 0,
            verified: isJwtVerified,
            mrrSource: isJwtVerified ? 'jwt' : null,
          })
          effectiveMrrCents = synced.effectiveMrrCents
          if (synced.endUserId || effectiveMrrCents > 0) {
            await admin
              .from('feedback')
              .update({
                ...(synced.endUserId ? { end_user_id: synced.endUserId } : {}),
                ...(effectiveMrrCents > 0 ? { customer_mrr_cents: effectiveMrrCents } : {}),
              })
              .eq('id', feedbackId)
              .eq('project_id', board.project_id)
          }
        } catch {
          // Best-effort verified end_user match
        }
      }

      try {
        const { entitlements } = await getUserEntitlementsOnly(projectOwner.owner_user_id)
        if (!holdForModeration && projectOwner.webhooks && entitlements.webhooks) {
          const instantWebhookCheck = await checkScopedRateLimit({
            request: req,
            admin,
            route: 'board-webhook-instant',
            scopeKey: board.project_id,
            limit: BOARD_WEBHOOK_INSTANT_LIMIT,
            windowSeconds: BOARD_WEBHOOK_INSTANT_WINDOW_SECONDS,
          })
          const jobIds = await enqueueWebhookJobs(
            projectOwner.webhooks as WebhookConfig,
            {
              id: feedbackId,
              project_id: board.project_id,
              message: message.trim(),
              type: feedbackType,
              email: trimmedEmail || verifiedIdentity.verifiedEmail,
              url: null,
              status: 'new',
              priority: 'low',
              tags: [],
              created_at: nowIso,
            } as Partial<Feedback>,
            { id: board.project_id, name: projectDisplayName },
            'feedback.new',
            entitlements.webhookEndpointLimit,
            { forceDigest: !instantWebhookCheck.allowed },
          )
          if (jobIds.length > 0) {
            await processWebhookJobs({ jobIds, limit: jobIds.length })
          }
        }

        if (!holdForModeration) {
          const { data: activeSignals } = await admin
            .from('feedback_signals')
            .select('id, title, summary, category, keywords, feedback_count, vote_count, total_mrr_cents, priority')
            .eq('project_id', board.project_id)
            .in('status', ['open', 'planned', 'in_progress'])
            .order('impact_score', { ascending: false })
            .limit(60)

          if (activeSignals && activeSignals.length > 0) {
            const incomingType = (feedbackType || '').toLowerCase()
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
              return sigCat === incomingType
            })

            if (compatibleSignals.length > 0) {
              const match = findBestMatchingSignal(message.trim(), compatibleSignals, 0.34)
              if (match) {
                const { data: linkedRow } = await admin
                  .from('feedback')
                  .update({ signal_id: match.signal.id, updated_at: new Date().toISOString() })
                  .eq('id', feedbackId)
                  .eq('project_id', board.project_id)
                  .is('signal_id', null)
                  .select('id')
                  .maybeSingle()

                if (linkedRow) {
                  linkedSignalId = match.signal.id
                  const signalGuard = await evaluateSignalAutoClusterGuard({
                    admin,
                    request: req,
                    signalId: match.signal.id,
                    actorFingerprint,
                  })
                  if (signalGuard.allowIncrement) {
                    const nextFeedbackCount = (match.signal.feedback_count || 0) + 1
                    const nextTotalMrrCents = (match.signal.total_mrr_cents || 0) + effectiveMrrCents
                    const nextImpact = computeImpactScore({
                      feedbackCount: nextFeedbackCount,
                      voteCount: match.signal.vote_count || 0,
                      totalMrrCents: nextTotalMrrCents,
                      priority: match.signal.priority || 'medium',
                      lastActivityIso: nowIso,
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
                      .eq('project_id', board.project_id)
                  }
                }
              }
            }
          }
        }

        if (
          verifiedIdentity.verifiedEmail &&
          entitlements.mrrEnrichment &&
          !(verifiedIdentity.method === 'jwt_sso' && (verifiedIdentity.ssoIdentity?.mrrCents || 0) > 0)
        ) {
          await enrichFeedbackMrrFromProviders({
            admin,
            projectId: board.project_id,
            feedbackId,
            signalId: linkedSignalId,
            email: verifiedIdentity.verifiedEmail,
          })
        }
      } catch {
        // Non-blocking fanout must never fail public board submissions
      }
    })
  }

  return NextResponse.json({
    id: feedbackId,
    success: true,
    ...(holdForModeration ? { pendingApproval: true } : {}),
    suggestions,
  })
}
