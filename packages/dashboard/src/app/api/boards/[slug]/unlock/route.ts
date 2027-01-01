import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { readJsonBody } from '@/lib/api-request'
import { checkRateLimit } from '@/lib/rate-limit'
import {
  boardUnlockCookieName,
  isEmailDomainAllowed,
  signBoardCookiePayload,
  verifyBoardPassword,
} from '@/lib/jwt-sso'

type RouteParams = { params: Promise<{ slug: string }> }

export async function POST(request: NextRequest, { params }: RouteParams) {
  const { slug } = await params
  const rate = await checkRateLimit(request, `board-unlock-${slug}`, 15, 1)
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Too many attempts. Please wait a minute.' }, { status: 429 })
  }

  const bodyResult = await readJsonBody<{ password?: string; email?: string }>(request, { maxBytes: 4_096 })
  if (!bodyResult.ok) return bodyResult.response

  const admin = await createAdminSupabase()
  const { data: board, error } = await admin
    .from('public_board_settings')
    .select('id, slug, access_mode, access_password_hash, allowed_email_domains, enabled')
    .eq('slug', slug)
    .eq('enabled', true)
    .maybeSingle()

  if (error || !board) {
    return NextResponse.json({ error: 'Board not found' }, { status: 404 })
  }

  if (board.access_mode === 'password') {
    const candidate = bodyResult.data.password || ''
    if (!verifyBoardPassword(candidate, board.access_password_hash)) {
      return NextResponse.json({ error: 'Incorrect board password.' }, { status: 401 })
    }
  } else if (board.access_mode === 'domain_allowlist') {
    const email = (bodyResult.data.email || '').trim().toLowerCase()
    const allowed = Array.isArray(board.allowed_email_domains) ? board.allowed_email_domains : []
    if (!isEmailDomainAllowed(email, allowed)) {
      return NextResponse.json({ error: 'Your email domain is not allowed on this private board.' }, { status: 403 })
    }
  } else {
    return NextResponse.json({ ok: true })
  }

  const cookieVal = signBoardCookiePayload({
    slug: board.slug,
    mode: board.access_mode,
    email: bodyResult.data.email?.trim().toLowerCase() || undefined,
  }, 7 * 24 * 3600)

  const response = NextResponse.json({ ok: true })
  response.cookies.set(boardUnlockCookieName(board.slug), cookieVal, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 24 * 3600,
  })
  return response
}
