import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase, getRequestUser } from '@/lib/supabase-server'
import { evaluateBoardViewerAccess } from '@/lib/board-access'
import { buildSuggestionEntries } from '@/lib/board-submissions'
import { isBoardPubliclyAccessible } from '@/lib/public-board'
import { checkRateLimit } from '@/lib/rate-limit'
import {
  BOARD_SUGGESTIONS_IP_LIMIT,
  BOARD_SUGGESTIONS_IP_WINDOW_MINUTES,
} from '@/lib/board-anti-abuse'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params
  const rate = await checkRateLimit(
    request,
    'board-suggestions',
    BOARD_SUGGESTIONS_IP_LIMIT,
    BOARD_SUGGESTIONS_IP_WINDOW_MINUTES,
    slug,
  )
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a minute.' },
      { status: 429, headers: { 'Retry-After': '60' } },
    )
  }

  const query = request.nextUrl.searchParams.get('q')?.trim()
  if (!query || query.length < 3) {
    return NextResponse.json({ suggestions: [] })
  }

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

  const [viewerUser, { data: projectRow }] = await Promise.all([
    getRequestUser(),
    admin.from('projects').select('plan_frozen_at').eq('id', board.project_id).maybeSingle(),
  ])
  const access = await evaluateBoardViewerAccess({
    admin,
    board: board as Record<string, unknown> & { id?: string; project_id?: string; slug: string },
    getCookie: (name) => request.cookies.get(name)?.value,
    viewerUser,
  })
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.reason === 'locked' ? 'Private board authentication required' : 'Board not found' },
      { status: access.reason === 'locked' ? 403 : 404 },
    )
  }
  if (projectRow?.plan_frozen_at && !access.isOwner) {
    return NextResponse.json({ error: 'Board not found' }, { status: 404 })
  }

  const { data: feedback } = await admin
    .from('feedback')
    .select('id, message, status, vote_count')
    .eq('project_id', board.project_id)
    .eq('is_public', true)
    .eq('is_archived', false)
    .limit(25)

  return NextResponse.json({
    suggestions: buildSuggestionEntries(query, feedback || []),
  })
}
