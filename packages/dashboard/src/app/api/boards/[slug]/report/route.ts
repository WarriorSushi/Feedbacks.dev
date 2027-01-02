import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase-server'
import { checkRateLimit, checkScopedRateLimit } from '@/lib/rate-limit'
import {
  BOARD_REPORT_GLOBAL_LIMIT,
  BOARD_REPORT_GLOBAL_WINDOW_SECONDS,
} from '@/lib/board-anti-abuse'
import { extractClientIp } from '@/lib/client-ip'
import { readJsonBody } from '@/lib/api-request'
import { isBoardPubliclyAccessible } from '@/lib/public-board'
import { getPrivacySalt } from '@/lib/privacy-salts'
import { hasE2EBypass } from '@/lib/e2e'
import { verifyPublicBoardCaptcha } from '@/lib/captcha'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function buildReporterIdentifier(request: NextRequest, userId: string | null) {
  if (userId) return `user:${userId}`

  const ip = extractClientIp(request) || 'anonymous'

  const encoded = new TextEncoder().encode(`${ip}:${getPrivacySalt('BOARD_REPORT_SALT', '_feedbacks_board_report')}`)
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded)
  return Array.from(new Uint8Array(hashBuffer))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params
  const { allowed } = await checkRateLimit(request, 'board-report', 10, 10, slug)
  if (!allowed) {
    return NextResponse.json(
      { error: 'Too many reports. Try again later.' },
      { status: 429, headers: { 'Retry-After': '600' } },
    )
  }

  const bodyResult = await readJsonBody<{
    reason?: string
    details?: string
    feedback_id?: string
    email?: string
    captchaToken?: string
  }>(request)
  if (!bodyResult.ok) return bodyResult.response
  const body = bodyResult.data
  const reason = typeof body.reason === 'string' ? body.reason.trim() : ''
  const details = typeof body.details === 'string' ? body.details.trim() : ''
  const feedbackId = typeof body.feedback_id === 'string' ? body.feedback_id : null
  const reporterEmail = typeof body.email === 'string' ? body.email.trim() : ''

  if (!hasE2EBypass(request)) {
    const captchaCheck = await verifyPublicBoardCaptcha({
      request,
      token: body.captchaToken,
      expectedAction: 'board_report',
    })
    if (!captchaCheck.ok) {
      const status = captchaCheck.reason === 'unavailable' || captchaCheck.reason === 'misconfigured' ? 503 : 400
      return NextResponse.json(
        { error: 'Please complete the bot check and try again.' },
        { status },
      )
    }
  }

  if (!reason || reason.length > 160) {
    return NextResponse.json({
      error: 'Review the highlighted report reason.',
      fieldErrors: { reason: ['Share a short reason between 1 and 160 characters.'] },
    }, { status: 400 })
  }

  if (details.length > 2000) {
    return NextResponse.json({
      error: 'Review the highlighted report details.',
      fieldErrors: { details: ['Keep report details under 2,000 characters.'] },
    }, { status: 400 })
  }

  if (reporterEmail && !EMAIL_RE.test(reporterEmail)) {
    return NextResponse.json({
      error: 'Review the highlighted email address.',
      fieldErrors: { email: ['Enter a valid email address or leave it blank.'] },
    }, { status: 400 })
  }

  const supabase = await createServerSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  const admin = await createAdminSupabase()

  const { data: board } = await admin
    .from('public_board_settings')
    .select('*')
    .eq('slug', slug)
    .eq('enabled', true)
    .single()

  if (!board || !isBoardPubliclyAccessible(board)) {
    return NextResponse.json({ error: 'Board not found' }, { status: 404 })
  }

  const { evaluateBoardViewerAccess } = await import('@/lib/board-access')
  const [{ data: projectRow }, access] = await Promise.all([
    admin.from('projects').select('plan_frozen_at').eq('id', board.project_id).maybeSingle(),
    evaluateBoardViewerAccess({
      admin,
      board: board as Record<string, unknown> & { id?: string; project_id?: string; slug: string },
      getCookie: (name) => request.cookies.get(name)?.value,
      viewerUser: user,
    }),
  ])
  if (projectRow?.plan_frozen_at) {
    return NextResponse.json({ error: 'This board is temporarily frozen.' }, { status: 403 })
  }
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.reason === 'locked' ? 'Private board authentication required' : 'Board not found' },
      { status: access.reason === 'locked' ? 403 : 404 },
    )
  }

  const globalReportRate = await checkScopedRateLimit({
    request,
    admin,
    route: 'board-report-global',
    scopeKey: board.project_id,
    limit: BOARD_REPORT_GLOBAL_LIMIT,
    windowSeconds: BOARD_REPORT_GLOBAL_WINDOW_SECONDS,
  })
  if (!globalReportRate.allowed) {
    return NextResponse.json(
      { error: 'Too many reports on this board right now. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(BOARD_REPORT_GLOBAL_WINDOW_SECONDS) } },
    )
  }

  let targetType: 'board' | 'feedback' = 'board'
  if (feedbackId) {
    const { data: feedback } = await admin
      .from('feedback')
      .select('id')
      .eq('id', feedbackId)
      .eq('project_id', board.project_id)
      .eq('is_public', true)
      .single()

    if (!feedback) {
      return NextResponse.json({ error: 'Feedback not found' }, { status: 404 })
    }

    targetType = 'feedback'
  }

  let reporterIdentifier: string
  try {
    reporterIdentifier = await buildReporterIdentifier(request, user?.id || null)
  } catch {
    return NextResponse.json({ error: 'Report hashing is not configured' }, { status: 500 })
  }
  const { data: existing } = await admin
    .from('board_reports')
    .select('id')
    .eq('board_id', board.id)
    .eq('feedback_id', feedbackId)
    .eq('reporter_identifier', reporterIdentifier)
    .eq('status', 'open')
    .maybeSingle()

  if (existing) {
    return NextResponse.json({ success: true, reportId: existing.id })
  }

  const { data: report, error } = await admin
    .from('board_reports')
    .insert({
      board_id: board.id,
      project_id: board.project_id,
      feedback_id: feedbackId,
      user_id: user?.id || null,
      reporter_identifier: reporterIdentifier,
      reporter_email: reporterEmail || null,
      target_type: targetType,
      reason,
      details: details || null,
      status: 'open',
    })
    .select('id')
    .single()

  if (error || !report) {
    return NextResponse.json({ code: 'report_save_failed', error: 'Could not save this report right now.' }, { status: 500 })
  }

  return NextResponse.json({ success: true, reportId: report.id }, { status: 201 })
}
