import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase, getRequestUser } from '@/lib/supabase-server'
import { evaluateBoardViewerAccess } from '@/lib/board-access'
import { isBoardPubliclyAccessible } from '@/lib/public-board'
import { readJsonBody } from '@/lib/api-request'
import { checkRateLimit, checkScopedRateLimit } from '@/lib/rate-limit'
import {
  BOARD_VOTER_OTP_SEND_BOARD_LIMIT,
  BOARD_VOTER_OTP_SEND_EMAIL_LIMIT,
  BOARD_VOTER_OTP_VERIFY_EMAIL_LIMIT,
  BOARD_VOTER_OTP_WINDOW_SECONDS,
} from '@/lib/board-anti-abuse'
import { isEmailEnabled } from '@/lib/env'
import { escapeEmailHtml, sendResendEmail } from '@/lib/notifications'
import { subscribeEmailToProjectBoard } from '@/lib/changelog-broadcast'
import {
  boardVoterCookieName,
  createVoterVerifyChallenge,
  resolveSharedCookieDomain,
  signBoardCookiePayload,
  verifyVoterVerifyChallenge,
} from '@/lib/jwt-sso'

type RouteParams = { params: Promise<{ slug: string }> }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const VERIFIED_COOKIE_TTL_SECONDS = 30 * 24 * 3600

export async function POST(request: NextRequest, { params }: RouteParams) {
  const { slug } = await params
  const ipRate = await checkRateLimit(request, 'board-verify-email', 10, 5, slug)
  if (!ipRate.allowed) {
    return NextResponse.json(
      { error: 'Too many verification attempts. Please wait a few minutes.' },
      { status: 429, headers: { 'Retry-After': '300' } },
    )
  }

  const bodyResult = await readJsonBody<{
    email?: string
    code?: string
    challengeToken?: string
    subscribeUpdates?: boolean
  }>(request, { maxBytes: 4_096 })
  if (!bodyResult.ok) return bodyResult.response

  const email = typeof bodyResult.data.email === 'string' ? bodyResult.data.email.trim().toLowerCase() : ''
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
  }

  const admin = await createAdminSupabase()
  const { data: board, error } = await admin
    .from('public_board_settings')
    .select('*')
    .eq('slug', slug)
    .eq('enabled', true)
    .maybeSingle()

  if (error || !board || !isBoardPubliclyAccessible(board)) {
    return NextResponse.json({ error: 'Board not found' }, { status: 404 })
  }

  const [viewerUser, { data: projectRow }] = await Promise.all([
    getRequestUser(),
    admin.from('projects').select('id, plan_frozen_at').eq('id', board.project_id).maybeSingle(),
  ])

  if (!projectRow || projectRow.plan_frozen_at) {
    return NextResponse.json({ error: 'This board is temporarily paused.' }, { status: 403 })
  }

  const access = await evaluateBoardViewerAccess({
    admin,
    board: board as Record<string, unknown> & { id?: string; project_id?: string; slug: string },
    getCookie: (name) => request.cookies.get(name)?.value,
    viewerUser,
  })
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.reason === 'locked' ? 'Private board authentication required.' : 'Board not found' },
      { status: access.reason === 'locked' ? 403 : 404 },
    )
  }

  const buildVerifiedResponse = async (verifiedEmail: string) => {
    if (bodyResult.data.subscribeUpdates === true) {
      try {
        await subscribeEmailToProjectBoard({
          admin,
          projectId: board.project_id,
          email: verifiedEmail,
          source: 'public_board',
        })
      } catch {
        // Subscription preference must not block voter verification
      }
    }

    const cookieVal = signBoardCookiePayload(
      {
        purpose: 'verified_voter',
        slug: board.slug,
        email: verifiedEmail,
        verified: true,
      },
      VERIFIED_COOKIE_TTL_SECONDS,
    )
    const cookieDomain = resolveSharedCookieDomain(request.nextUrl.hostname)
    const response = NextResponse.json({
      ok: true,
      step: 'verified',
      email: verifiedEmail,
    })
    response.headers.set('Cache-Control', 'private, no-store')
    response.cookies.set(boardVoterCookieName(board.slug), cookieVal, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: VERIFIED_COOKIE_TTL_SECONDS,
      ...(cookieDomain ? { domain: cookieDomain } : {}),
    })
    return response
  }

  // Fast path: already signed into a confirmed feedbacks.dev account with matching email
  if (
    viewerUser?.email &&
    viewerUser.email_confirmed_at &&
    viewerUser.email.trim().toLowerCase() === email
  ) {
    return buildVerifiedResponse(email)
  }

  const code = typeof bodyResult.data.code === 'string' ? bodyResult.data.code.trim() : ''
  const challengeToken = typeof bodyResult.data.challengeToken === 'string'
    ? bodyResult.data.challengeToken.trim()
    : ''

  if (!code || !challengeToken) {
    if (!isEmailEnabled()) {
      return NextResponse.json(
        { error: 'Email verification is unavailable right now. Continue with Google or GitHub instead.' },
        { status: 503 },
      )
    }

    const [globalEmailRate, globalBoardRate] = await Promise.all([
      checkScopedRateLimit({
        request,
        admin,
        route: 'board-voter-otp-send-email',
        scopeKey: `${board.slug}:${email}`,
        limit: BOARD_VOTER_OTP_SEND_EMAIL_LIMIT,
        windowSeconds: BOARD_VOTER_OTP_WINDOW_SECONDS,
      }),
      checkScopedRateLimit({
        request,
        admin,
        route: 'board-voter-otp-send-board',
        scopeKey: board.id,
        limit: BOARD_VOTER_OTP_SEND_BOARD_LIMIT,
        windowSeconds: BOARD_VOTER_OTP_WINDOW_SECONDS,
      }),
    ])
    if (!globalEmailRate.allowed || !globalBoardRate.allowed) {
      return NextResponse.json(
        { error: 'A verification code was sent recently. Check your inbox or wait a few minutes.' },
        { status: 429, headers: { 'Retry-After': String(BOARD_VOTER_OTP_WINDOW_SECONDS) } },
      )
    }

    const challenge = createVoterVerifyChallenge(board.slug, email, BOARD_VOTER_OTP_WINDOW_SECONDS)
    const boardLabel = board.display_name || board.title || board.slug
    const safeBoardLabel = escapeEmailHtml(boardLabel)
    const emailSubject = `${challenge.code} is your ${boardLabel} verification code`

    await sendResendEmail({
      to: email,
      subject: emailSubject,
      category: 'service',
      html: `<h1 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#171923;">Confirm your email for ${safeBoardLabel}</h1><p style="margin:0 0 16px;">Enter this 6-digit code to finish voting or posting on <strong>${safeBoardLabel}</strong>:</p><p style="font-family:monospace;font-size:24px;font-weight:700;letter-spacing:0.18em;padding:12px 16px;background:#F2F1EC;border:1px solid #D5D4CB;display:inline-block;margin:0 0 16px;">${challenge.code}</p><p style="color:#585D6E;font-size:13px;margin:0;">This code expires in 10 minutes. We remember this browser for 30 days so you only do this once.</p>`,
      text: `Your ${boardLabel} verification code is ${challenge.code}. It expires in 10 minutes.`,
    })

    return NextResponse.json({
      ok: true,
      step: 'verify_code',
      challengeToken: challenge.challengeToken,
    })
  }

  const verifyRate = await checkScopedRateLimit({
    request,
    admin,
    route: 'board-voter-otp-verify',
    scopeKey: `${board.slug}:${email}`,
    limit: BOARD_VOTER_OTP_VERIFY_EMAIL_LIMIT,
    windowSeconds: BOARD_VOTER_OTP_WINDOW_SECONDS,
  })
  if (!verifyRate.allowed) {
    return NextResponse.json(
      { error: 'Too many invalid code attempts. Request a new code in a few minutes.' },
      { status: 429, headers: { 'Retry-After': String(BOARD_VOTER_OTP_WINDOW_SECONDS) } },
    )
  }

  if (!verifyVoterVerifyChallenge(board.slug, email, code, challengeToken)) {
    return NextResponse.json(
      { error: 'Invalid or expired 6-digit code.' },
      { status: 401 },
    )
  }

  return buildVerifiedResponse(email)
}
