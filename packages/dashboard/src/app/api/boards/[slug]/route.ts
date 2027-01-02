import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase, getRequestUser } from '@/lib/supabase-server'
import { evaluateBoardViewerAccess } from '@/lib/board-access'
import { getUserEntitlementsOnly } from '@/lib/billing'
import { isBoardPubliclyAccessible, parseBoardBranding } from '@/lib/public-board'
import { sanitizeCustomBoardCss } from '@/lib/board-custom-css'
import { checkRateLimit } from '@/lib/rate-limit'
import {
  BOARD_READ_IP_LIMIT,
  BOARD_READ_IP_WINDOW_MINUTES,
} from '@/lib/board-anti-abuse'

function safeCustomCss(css: string | null | undefined): string | null {
  try {
    return sanitizeCustomBoardCss(css)
  } catch {
    return null
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  const rate = await checkRateLimit(
    req,
    'board-read',
    BOARD_READ_IP_LIMIT,
    BOARD_READ_IP_WINDOW_MINUTES,
    slug,
  )
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a minute.' },
      { status: 429, headers: { 'Retry-After': '60' } },
    )
  }

  const [admin, viewerUser] = await Promise.all([
    createAdminSupabase(),
    getRequestUser(),
  ])

  // Get board settings
  const { data: board, error: boardError } = await admin
    .from('public_board_settings')
    .select('*')
    .eq('slug', slug)
    .eq('enabled', true)
    .single()

  if (boardError || !board || !isBoardPubliclyAccessible(board)) {
    return NextResponse.json({ error: 'Board not found' }, { status: 404 })
  }

  const { data: projectInfo } = await admin
    .from('projects')
    .select('owner_user_id, plan_frozen_at')
    .eq('id', board.project_id)
    .maybeSingle()

  const ownerUserId = projectInfo?.owner_user_id || null
  const access = await evaluateBoardViewerAccess({
    admin,
    board: board as Record<string, unknown> & { id?: string; project_id?: string; slug: string },
    getCookie: (name) => req.cookies.get(name)?.value,
    viewerUser,
    ownerUserId,
  })
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.reason === 'locked' ? 'Private board authentication required' : 'Board not found' },
      { status: access.reason === 'locked' ? 403 : 404 },
    )
  }
  if (projectInfo?.plan_frozen_at && !access.isOwner) {
    return NextResponse.json({ error: 'Board not found' }, { status: 404 })
  }
  const [branding, ownerBilling] = await Promise.all([
    Promise.resolve(parseBoardBranding(board)),
    ownerUserId ? getUserEntitlementsOnly(ownerUserId) : Promise.resolve(null),
  ])
  const canCustomBrand = Boolean(ownerBilling?.entitlements.customBranding)

  // Get public feedback for this project (capped at 100)
  const { data: feedback, error: feedbackError } = await admin
    .from('feedback')
    .select('id, message, type, status, vote_count, created_at')
    .eq('project_id', board.project_id)
    .eq('is_public', true)
    .eq('is_archived', false)
    .in('type', board.show_types || ['idea', 'bug'])
    .order('vote_count', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(100)

  if (feedbackError) {
    return NextResponse.json({ error: 'Failed to load feedback' }, { status: 500 })
  }

  const safeFeedback = feedback || []

  // Get public admin comments
  const feedbackIds = safeFeedback.map((f) => f.id)
  let comments: { id: string; feedback_id: string; content: string; created_at: string }[] = []
  if (feedbackIds.length > 0) {
    const { data: notesData } = await admin
      .from('feedback_notes')
      .select('id, feedback_id, content, created_at')
      .eq('is_public', true)
      .in('feedback_id', feedbackIds)
      .order('created_at', { ascending: true })
    comments = notesData || []
  }

  return NextResponse.json({
    board: {
      title: board.title,
      description: board.description,
      slug: board.slug,
      allow_submissions: board.allow_submissions,
      require_email_to_vote: Boolean(board.require_email_to_vote),
      show_types: board.show_types,
      branding,
      custom_css: canCustomBrand ? safeCustomCss(board.custom_css) : null,
      display_name: board.display_name || null,
    },
    feedback: safeFeedback,
    comments,
  })
}
