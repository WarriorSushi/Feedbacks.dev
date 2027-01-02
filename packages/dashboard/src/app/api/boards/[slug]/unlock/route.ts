import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase, getRequestUser } from '@/lib/supabase-server'
import { readJsonBody } from '@/lib/api-request'
import { checkRateLimit } from '@/lib/rate-limit'
import { isEmailEnabled } from '@/lib/env'
import { escapeEmailHtml, sendResendEmail } from '@/lib/notifications'
import { renderBrandedEmail } from '@/lib/notification-html'
import {
  boardPasswordFingerprint,
  boardUnlockCookieName,
  createDomainUnlockChallenge,
  isEmailDomainAllowed,
  resolveSharedCookieDomain,
  signBoardCookiePayload,
  verifyBoardPassword,
  verifyDomainUnlockChallenge,
} from '@/lib/jwt-sso'

type RouteParams = { params: Promise<{ slug: string }> }

export async function POST(request: NextRequest, { params }: RouteParams) {
  const { slug } = await params
  const rate = await checkRateLimit(request, `board-unlock-${slug}`, 12, 1)
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Too many attempts. Please wait a minute.' }, { status: 429 })
  }

  const bodyResult = await readJsonBody<{
    password?: string
    email?: string
    code?: string
    challengeToken?: string
  }>(request, { maxBytes: 4_096 })
  if (!bodyResult.ok) return bodyResult.response

  const admin = await createAdminSupabase()
  const { data: board, error } = await admin
    .from('public_board_settings')
    .select('id, slug, title, display_name, access_mode, access_password_hash, allowed_email_domains, enabled')
    .eq('slug', slug)
    .eq('enabled', true)
    .maybeSingle()

  if (error || !board) {
    return NextResponse.json({ error: 'Board not found' }, { status: 404 })
  }

  let cookiePayload: Record<string, unknown>

  if (board.access_mode === 'password') {
    const candidate = bodyResult.data.password || ''
    if (!verifyBoardPassword(candidate, board.access_password_hash)) {
      return NextResponse.json({ error: 'Incorrect board password.' }, { status: 401 })
    }
    cookiePayload = {
      slug: board.slug,
      mode: 'password',
      pwdFp: boardPasswordFingerprint(board.access_password_hash),
    }
  } else if (board.access_mode === 'domain_allowlist') {
    const email = (bodyResult.data.email || '').trim().toLowerCase()
    const allowed = Array.isArray(board.allowed_email_domains) ? board.allowed_email_domains : []
    if (!isEmailDomainAllowed(email, allowed)) {
      return NextResponse.json({ error: 'Your email domain is not allowed on this private board.' }, { status: 403 })
    }

    // Fast path: if viewer is already signed into feedbacks.dev with a confirmed matching email, unlock immediately
    const user = await getRequestUser()
    const sessionVerified = Boolean(
      user?.email &&
      user.email_confirmed_at &&
      user.email.trim().toLowerCase() === email,
    )

    if (!sessionVerified) {
      const code = (bodyResult.data.code || '').trim()
      const challengeToken = (bodyResult.data.challengeToken || '').trim()

      if (!code || !challengeToken) {
        if (!isEmailEnabled()) {
          return NextResponse.json(
            {
              error: 'Sign in with your verified work account or use your organization SSO link to access this board.',
            },
            { status: 503 },
          )
        }

        const otpRate = await checkRateLimit(request, `board-otp-${slug}`, 5, 5, email)
        if (!otpRate.allowed) {
          return NextResponse.json(
            { error: 'Verification code already sent recently. Check your inbox or wait a few minutes.' },
            { status: 429 },
          )
        }

        const challenge = createDomainUnlockChallenge(board.slug, email, 600)
        const boardLabel = board.display_name || board.title || board.slug
        const safeBoardLabel = escapeEmailHtml(boardLabel)

        const appOrigin = (process.env.NEXT_PUBLIC_APP_ORIGIN || 'https://app.feedbacks.dev').replace(/\/+$/, '')
        const emailSubject = `${challenge.code} is your ${boardLabel} verification code`
        await sendResendEmail({
          to: email,
          subject: emailSubject,
          category: 'service',
          html: renderBrandedEmail({
            subject: emailSubject,
            appOrigin,
            contentHtml: `<h1 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#171923;">Verify access to ${safeBoardLabel}</h1><p style="margin:0 0 16px;">Enter this 6-digit verification code to unlock the private <strong>${safeBoardLabel}</strong> board:</p><p style="font-family:monospace;font-size:24px;font-weight:700;letter-spacing:0.18em;padding:12px 16px;background:#F2F1EC;border:1px solid #D5D4CB;display:inline-block;margin:0 0 16px;">${challenge.code}</p><p style="color:#585D6E;font-size:13px;margin:0;">This code expires in 10 minutes. If you did not request access, you can ignore this email.</p>`,
          }),
          text: `Your ${boardLabel} verification code is ${challenge.code}. It expires in 10 minutes.`,
        })

        return NextResponse.json({
          ok: true,
          step: 'verify_code',
          challengeToken: challenge.challengeToken,
        })
      }

      if (!verifyDomainUnlockChallenge(board.slug, email, code, challengeToken)) {
        return NextResponse.json(
          { error: 'Invalid or expired 6-digit verification code.' },
          { status: 401 },
        )
      }
    }

    cookiePayload = {
      slug: board.slug,
      mode: 'domain_allowlist',
      email,
    }
  } else {
    return NextResponse.json({ error: 'This board requires SSO authentication.' }, { status: 403 })
  }

  const cookieVal = signBoardCookiePayload(cookiePayload, 7 * 24 * 3600)
  const cookieDomain = resolveSharedCookieDomain(request.nextUrl.hostname)

  const response = NextResponse.json({ ok: true, step: 'unlocked' })
  response.headers.set('Cache-Control', 'private, no-store')
  response.cookies.set(boardUnlockCookieName(board.slug), cookieVal, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 24 * 3600,
    ...(cookieDomain ? { domain: cookieDomain } : {}),
  })
  return response
}
