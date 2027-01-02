import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase, getRequestUser } from '@/lib/supabase-server'
import { evaluateBoardViewerAccess, getVerifiedBoardVoterEmail } from '@/lib/board-access'
import { checkRateLimit, checkScopedRateLimit } from '@/lib/rate-limit'
import {
  BOARD_VOTE_GLOBAL_LIMIT,
  BOARD_VOTE_GLOBAL_WINDOW_SECONDS,
  BOARD_VOTE_ITEM_IP_LIMIT,
  BOARD_VOTE_ITEM_IP_WINDOW_MINUTES,
} from '@/lib/board-anti-abuse'
import { isBoardPubliclyAccessible } from '@/lib/public-board'
import { getPrivacySalt } from '@/lib/privacy-salts'
import { readJsonBody } from '@/lib/api-request'
import { getOrCreateVoterDevice, getVoterIdentifier, VOTER_COOKIE } from '@/lib/voter-device'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  const admin = await createAdminSupabase()

  // Rate limit votes: 30 per minute
  const { allowed } = await checkRateLimit(req, 'vote', 30, 1, slug)
  if (!allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Try again in a minute.' },
      { status: 429, headers: { 'Retry-After': '60' } },
    )
  }

  let salt: string
  try {
    salt = getPrivacySalt('VOTE_HMAC_SECRET', '_feedbacks_vote_salt')
  } catch {
    return NextResponse.json({ error: 'Vote hashing is not configured' }, { status: 500 })
  }
  const voterDevice = await getOrCreateVoterDevice(req, salt)

  // Validate board exists
  const { data: board } = await admin
    .from('public_board_settings')
    .select('*')
    .eq('slug', slug)
    .eq('enabled', true)
    .single()

  if (!board || !isBoardPubliclyAccessible(board)) {
    return NextResponse.json({ error: 'Board not found' }, { status: 404 })
  }

  const globalVoteRate = await checkScopedRateLimit({
    request: req,
    admin,
    route: 'board-vote-global',
    scopeKey: board.project_id,
    limit: BOARD_VOTE_GLOBAL_LIMIT,
    windowSeconds: BOARD_VOTE_GLOBAL_WINDOW_SECONDS,
  })
  if (!globalVoteRate.allowed) {
    return NextResponse.json(
      { error: 'Too many votes on this board right now. Please try again in a minute.' },
      { status: 429, headers: { 'Retry-After': String(BOARD_VOTE_GLOBAL_WINDOW_SECONDS) } },
    )
  }

  const [viewerUser, { data: projectRow }] = await Promise.all([
    getRequestUser(),
    admin.from('projects').select('plan_frozen_at').eq('id', board.project_id).maybeSingle(),
  ])
  if (projectRow?.plan_frozen_at) {
    return NextResponse.json({ error: 'This board is temporarily frozen.' }, { status: 403 })
  }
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

  const verifiedVoter = getVerifiedBoardVoterEmail({
    boardSlug: slug,
    getCookie: (name) => req.cookies.get(name)?.value,
    viewerUser,
  })
  if (board.require_email_to_vote === true && !verifiedVoter.email && !access.isOwner) {
    return NextResponse.json(
      {
        code: 'email_verification_required',
        error: 'Quickly verify your email to vote on this board.',
      },
      { status: 401 },
    )
  }

  const voterIdentifier = await getVoterIdentifier(
    verifiedVoter.email ? `email:${verifiedVoter.email}` : voterDevice.id,
    slug,
    salt,
  )

  const bodyResult = await readJsonBody<{ feedback_id?: string }>(req)
  if (!bodyResult.ok) return bodyResult.response
  const body = bodyResult.data
  const { feedback_id } = body

  if (!feedback_id) {
    return NextResponse.json({ error: 'feedback_id required' }, { status: 400 })
  }

  // Defeat cookie-clearing vote stuffing from a single IP against one item.
  const itemIpRate = await checkRateLimit(
    req,
    'vote-item',
    BOARD_VOTE_ITEM_IP_LIMIT,
    BOARD_VOTE_ITEM_IP_WINDOW_MINUTES,
    `${slug}:${feedback_id}`,
  )
  if (!itemIpRate.allowed) {
    return NextResponse.json(
      { error: 'Too many vote changes on this item. Try again later.' },
      { status: 429, headers: { 'Retry-After': '3600' } },
    )
  }

  // Verify feedback belongs to this project and is public
  const { data: feedback } = await admin
    .from('feedback')
    .select('id, project_id, is_public, metadata')
    .eq('id', feedback_id)
    .eq('project_id', board.project_id)
    .eq('is_public', true)
    .single()

  if (!feedback) {
    return NextResponse.json({ error: 'Feedback not found' }, { status: 404 })
  }

  const importedVotes = (() => {
    const meta = feedback.metadata && typeof feedback.metadata === 'object' && !Array.isArray(feedback.metadata)
      ? (feedback.metadata as Record<string, unknown>)
      : null
    const raw = Number(meta?.imported_votes ?? 0)
    return Number.isFinite(raw) && raw > 0 ? Math.trunc(raw) : 0
  })()

  const syncImportedVotesFloor = async () => {
    if (importedVotes <= 0) return
    const { count } = await admin
      .from('votes')
      .select('id', { count: 'exact', head: true })
      .eq('feedback_id', feedback_id)
    await admin
      .from('feedback')
      .update({ vote_count: importedVotes + (count || 0) })
      .eq('id', feedback_id)
  }

  // Check if already voted
  const { data: existingVote } = await admin
    .from('votes')
    .select('id')
    .eq('feedback_id', feedback_id)
    .eq('voter_identifier', voterIdentifier)
    .single()

  if (existingVote) {
    // Remove vote (toggle off)
    await admin.from('votes').delete().eq('id', existingVote.id)
    await syncImportedVotesFloor()
    const response = NextResponse.json({ voted: false })
    if (voterDevice.isNew) {
      response.cookies.set(VOTER_COOKIE.name, voterDevice.cookieValue, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: VOTER_COOKIE.maxAge,
      })
    }
    return response
  }

  // Insert upvote
  const { error } = await admin.from('votes').insert({
    feedback_id,
    voter_identifier: voterIdentifier,
    vote_type: 'up',
  })

  if (error) {
    if (error.code === '23505') {
      const response = NextResponse.json({ voted: true, duplicate: true })
      if (voterDevice.isNew) {
        response.cookies.set(VOTER_COOKIE.name, voterDevice.cookieValue, {
          httpOnly: true,
          sameSite: 'lax',
          secure: process.env.NODE_ENV === 'production',
          path: '/',
          maxAge: VOTER_COOKIE.maxAge,
        })
      }
      return response
    }
    return NextResponse.json({ error: 'Failed to vote' }, { status: 500 })
  }

  await syncImportedVotesFloor()
  const response = NextResponse.json({ voted: true })
  if (voterDevice.isNew) {
    response.cookies.set(VOTER_COOKIE.name, voterDevice.cookieValue, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: VOTER_COOKIE.maxAge,
    })
  }
  return response
}
