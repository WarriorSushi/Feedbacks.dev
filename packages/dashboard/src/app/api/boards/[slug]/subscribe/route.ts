import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase, getRequestUser } from '@/lib/supabase-server'
import { evaluateBoardViewerAccess } from '@/lib/board-access'
import { readJsonBody } from '@/lib/api-request'
import { checkRateLimit, checkScopedRateLimit } from '@/lib/rate-limit'
import {
  BOARD_SUBSCRIBE_GLOBAL_LIMIT,
  BOARD_SUBSCRIBE_GLOBAL_WINDOW_SECONDS,
} from '@/lib/board-anti-abuse'
import { subscribeEmailToProjectBoard } from '@/lib/changelog-broadcast'
import { hasE2EBypass } from '@/lib/e2e'
import { verifyPublicBoardCaptcha } from '@/lib/captcha'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params
  const rate = await checkRateLimit(request, 'board-email-subscribe', 10, 1, slug)
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Too many requests. Please wait a minute.' }, { status: 429 })
  }

  const bodyResult = await readJsonBody<{ email?: string; hp?: string; captchaToken?: string }>(request)
  if (!bodyResult.ok) return bodyResult.response
  if (bodyResult.data.hp) {
    return NextResponse.json({ subscribed: true })
  }

  if (!hasE2EBypass(request)) {
    const captchaCheck = await verifyPublicBoardCaptcha({
      request,
      token: bodyResult.data.captchaToken,
      expectedAction: 'board_subscribe',
    })
    if (!captchaCheck.ok) {
      const status = captchaCheck.reason === 'unavailable' || captchaCheck.reason === 'misconfigured' ? 503 : 400
      return NextResponse.json(
        { error: 'Please complete the bot check and try subscribing again.' },
        { status },
      )
    }
  }

  const email = typeof bodyResult.data.email === 'string' ? bodyResult.data.email.trim().toLowerCase() : ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
  }

  const admin = await createAdminSupabase()
  const { data: board } = await admin
    .from('public_board_settings')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()

  if (!board || !board.enabled || board.visibility === 'private') {
    return NextResponse.json({ error: 'Public board not found.' }, { status: 404 })
  }

  const viewerUser = await getRequestUser()
  const access = await evaluateBoardViewerAccess({
    admin,
    board: board as Record<string, unknown> & { id?: string; project_id?: string; slug: string },
    getCookie: (name) => request.cookies.get(name)?.value,
    viewerUser,
  })
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.reason === 'locked' ? 'Private board authentication required.' : 'Public board not found.' },
      { status: access.reason === 'locked' ? 403 : 404 },
    )
  }

  const { data: project } = await admin
    .from('projects')
    .select('id, plan_frozen_at')
    .eq('id', board.project_id)
    .maybeSingle()

  if (!project || project.plan_frozen_at) {
    return NextResponse.json({ error: 'This board is currently paused.' }, { status: 403 })
  }

  const globalSubRate = await checkScopedRateLimit({
    request,
    admin,
    route: 'board-subscribe-global',
    scopeKey: board.project_id,
    limit: BOARD_SUBSCRIBE_GLOBAL_LIMIT,
    windowSeconds: BOARD_SUBSCRIBE_GLOBAL_WINDOW_SECONDS,
  })
  if (!globalSubRate.allowed) {
    return NextResponse.json(
      { error: 'Too many subscription requests right now. Please try again in a few minutes.' },
      { status: 429, headers: { 'Retry-After': String(BOARD_SUBSCRIBE_GLOBAL_WINDOW_SECONDS) } },
    )
  }

  const sub = await subscribeEmailToProjectBoard({
    admin,
    projectId: board.project_id,
    email,
    source: 'public_board',
  })

  if (!sub.ok) {
    return NextResponse.json({ error: 'Unable to subscribe right now.' }, { status: 400 })
  }

  return NextResponse.json({
    subscribed: true,
    alreadySubscribed: Boolean(sub.alreadySubscribed),
  })
}
