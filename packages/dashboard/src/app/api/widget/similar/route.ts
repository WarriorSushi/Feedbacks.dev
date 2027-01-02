import { createHash } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { getPublicProjectLookup } from '@/lib/project-api-keys'
import { isWidgetRequestOriginAllowed } from '@/lib/origin-allowlist'
import { publicEnv } from '@/lib/public-env'
import { checkRateLimit } from '@/lib/rate-limit'
import { extractClientIp } from '@/lib/client-ip'
import { readJsonBody } from '@/lib/api-request'
import { computeTextSimilarity } from '@/lib/signals-engine'
import { isBoardPubliclyAccessible } from '@/lib/public-board'
import { isRestrictedBoardAccessMode, loadBoardAccessConfig } from '@/lib/board-access'
import type { Project } from '@/lib/types'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function buildWidgetVoterId(request: NextRequest, projectId: string): string {
  const ip = extractClientIp(request) || 'unknown'
  const ua = (request.headers.get('user-agent') || '').slice(0, 120)
  const salt = process.env.VOTE_HMAC_SECRET || process.env.RATE_LIMIT_HMAC_SECRET || 'widget-vote'
  const digest = createHash('sha256').update(`${salt}\n${projectId}\n${ip}\n${ua}`).digest('hex').slice(0, 32)
  return `widget:${digest}`
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

/**
 * Instant duplicate deflection for widgets & public boards:
 * Returns top 3 matching PUBLIC open items for a project as the user types.
 * Accepts either `apiKey` (widget) or `slug` (public board).
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const apiKey = searchParams.get('apiKey')?.trim() || ''
    const slug = searchParams.get('slug')?.trim() || ''
    const q = (searchParams.get('q')?.trim() || '').slice(0, 200)

    if ((!apiKey && !slug) || q.length < 4) {
      return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
    }

    const rateScope = apiKey ? `key:${apiKey.slice(0, 24)}` : `slug:${slug.slice(0, 64)}`
    const { allowed } = await checkRateLimit(request, 'widget-similar', 45, 1, rateScope)
    if (!allowed) {
      return NextResponse.json(
        { matches: [] },
        { status: 429, headers: { ...CORS_HEADERS, 'Retry-After': '60' } },
      )
    }

    const admin = await createAdminSupabase()
    let projectId: string | null = null
    let boardSlug: string | null = null

    if (apiKey) {
      const lookup = await getPublicProjectLookup(apiKey)
      if (!lookup) {
        return NextResponse.json({ matches: [] }, { status: 401, headers: CORS_HEADERS })
      }

      const { data: project } = await admin
        .from('projects')
        .select('id, settings, plan_frozen_at')
        .eq(lookup.column, lookup.value)
        .maybeSingle()

      if (!project || project.plan_frozen_at) {
        return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
      }

      const originAllowed = isWidgetRequestOriginAllowed(
        request,
        (project as Project).settings?.widget_origin_restriction,
        { trustedOrigins: [publicEnv.NEXT_PUBLIC_APP_ORIGIN] },
      )
      if (!originAllowed) {
        return NextResponse.json({ matches: [] }, { status: 403, headers: CORS_HEADERS })
      }

      const { data: board } = await admin
        .from('public_board_settings')
        .select('id, slug, enabled, visibility')
        .eq('project_id', project.id)
        .maybeSingle()

      if (!board?.enabled || !isBoardPubliclyAccessible(board)) {
        return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
      }
      const accessCfg = await loadBoardAccessConfig(admin, board as unknown as Record<string, unknown>)
      if (isRestrictedBoardAccessMode(accessCfg.accessMode)) {
        return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
      }

      projectId = project.id
      boardSlug = board.slug
    } else if (slug) {
      const { data: board } = await admin
        .from('public_board_settings')
        .select('id, project_id, slug, enabled, visibility')
        .eq('slug', slug)
        .eq('enabled', true)
        .maybeSingle()

      if (!board?.project_id || !isBoardPubliclyAccessible(board)) {
        return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
      }
      const accessCfg = await loadBoardAccessConfig(admin, board as unknown as Record<string, unknown>)
      if (isRestrictedBoardAccessMode(accessCfg.accessMode)) {
        return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
      }

      const { data: project } = await admin
        .from('projects')
        .select('id, plan_frozen_at')
        .eq('id', board.project_id)
        .maybeSingle()

      if (!project || project.plan_frozen_at) {
        return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
      }

      projectId = project.id
      boardSlug = board.slug
    }

    if (!projectId || !boardSlug) {
      return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
    }

    const { data: publicItems } = await admin
      .from('feedback')
      .select('id, message, type, status, vote_count')
      .eq('project_id', projectId)
      .eq('is_public', true)
      .eq('is_archived', false)
      .neq('status', 'closed')
      .order('vote_count', { ascending: false, nullsFirst: false })
      .limit(120)

    const matches = ((publicItems || []) as Array<{
      id: string
      message: string
      type: string | null
      status: string
      vote_count: number | null
    }>)
      .map((item) => ({
        ...item,
        vote_count: item.vote_count ?? 0,
        similarity: computeTextSimilarity(q, item.message),
      }))
      .filter((item) => item.similarity >= 0.22)
      .sort((a, b) => b.similarity - a.similarity || b.vote_count - a.vote_count)
      .slice(0, 3)
      .map(({ id, message, type, status, vote_count }) => ({
        id,
        message: message.slice(0, 140),
        type,
        status,
        vote_count,
        board_slug: boardSlug,
      }))

    return NextResponse.json({ matches }, { headers: CORS_HEADERS })
  } catch {
    return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
  }
}

type WidgetUpvoteBody = {
  apiKey?: string
  feedbackId?: string
  customer?: unknown
}

/**
 * 1-click "+1 Me too" duplicate deflection upvote from inside the embeddable widget.
 * Enforces origin allowlist, enabled public board, and per-voter deduplication via public.votes.
 * Unauthenticated widget upvotes intentionally do not mutate customer_mrr_cents.
 */
export async function POST(request: NextRequest) {
  try {
    const { allowed } = await checkRateLimit(request, 'widget-similar-vote', 30, 1)
    if (!allowed) {
      return NextResponse.json(
        { error: 'Too many requests' },
        { status: 429, headers: { ...CORS_HEADERS, 'Retry-After': '60' } },
      )
    }

    const bodyResult = await readJsonBody<WidgetUpvoteBody>(request)
    if (!bodyResult.ok) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400, headers: CORS_HEADERS })
    }

    const apiKey = typeof bodyResult.data.apiKey === 'string' ? bodyResult.data.apiKey.trim() : ''
    const feedbackId = typeof bodyResult.data.feedbackId === 'string' ? bodyResult.data.feedbackId.trim() : ''
    if (!apiKey || !feedbackId || !UUID_RE.test(feedbackId)) {
      return NextResponse.json({ error: 'Valid apiKey and feedbackId are required' }, { status: 400, headers: CORS_HEADERS })
    }

    const lookup = await getPublicProjectLookup(apiKey)
    if (!lookup) {
      return NextResponse.json({ error: 'Invalid project key' }, { status: 401, headers: CORS_HEADERS })
    }

    const admin = await createAdminSupabase()
    const { data: project } = await admin
      .from('projects')
      .select('id, settings, plan_frozen_at')
      .eq(lookup.column, lookup.value)
      .maybeSingle()

    if (!project || project.plan_frozen_at) {
      return NextResponse.json({ error: 'Project unavailable' }, { status: 403, headers: CORS_HEADERS })
    }

    const originAllowed = isWidgetRequestOriginAllowed(
      request,
      (project as Project).settings?.widget_origin_restriction,
      { trustedOrigins: [publicEnv.NEXT_PUBLIC_APP_ORIGIN] },
    )
    if (!originAllowed) {
      return NextResponse.json({ error: 'Origin not allowed' }, { status: 403, headers: CORS_HEADERS })
    }

    const projectRate = await checkRateLimit(request, 'widget-similar-vote-project', 30, 1, project.id)
    if (!projectRate.allowed) {
      return NextResponse.json(
        { error: 'Too many requests' },
        { status: 429, headers: { ...CORS_HEADERS, 'Retry-After': '60' } },
      )
    }

    const [{ data: board }, { data: item }] = await Promise.all([
      admin
        .from('public_board_settings')
        .select('id, slug, enabled, visibility, branding')
        .eq('project_id', project.id)
        .maybeSingle(),
      admin
        .from('feedback')
        .select('id, vote_count, metadata')
        .eq('id', feedbackId)
        .eq('project_id', project.id)
        .eq('is_public', true)
        .eq('is_archived', false)
        .neq('status', 'closed')
        .maybeSingle(),
    ])

    if (!board?.enabled || !isBoardPubliclyAccessible(board)) {
      return NextResponse.json({ error: 'Public voting board is not enabled' }, { status: 403, headers: CORS_HEADERS })
    }
    const postAccessCfg = await loadBoardAccessConfig(admin, board as unknown as Record<string, unknown>)
    if (isRestrictedBoardAccessMode(postAccessCfg.accessMode)) {
      return NextResponse.json({ error: 'Public voting board requires authentication' }, { status: 403, headers: CORS_HEADERS })
    }

    if (!item) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404, headers: CORS_HEADERS })
    }

    const voterId = buildWidgetVoterId(request, project.id)
    const { data: existingVote } = await admin
      .from('votes')
      .select('id')
      .eq('feedback_id', item.id)
      .eq('voter_identifier', voterId)
      .maybeSingle()

    if (existingVote) {
      return NextResponse.json(
        { voted: true, duplicate: true, vote_count: item.vote_count ?? 0 },
        { headers: CORS_HEADERS },
      )
    }

    const { error: voteInsertErr } = await admin.from('votes').insert({
      feedback_id: item.id,
      voter_identifier: voterId,
      vote_type: 'up',
    })

    if (voteInsertErr) {
      if (voteInsertErr.code === '23505') {
        return NextResponse.json(
          { voted: true, duplicate: true, vote_count: item.vote_count ?? 0 },
          { headers: CORS_HEADERS },
        )
      }
      return NextResponse.json({ error: 'Could not record vote' }, { status: 500, headers: CORS_HEADERS })
    }

    // Re-read authoritative vote_count maintained by trigger_update_vote_count
    const { data: refreshedItem } = await admin
      .from('feedback')
      .select('vote_count')
      .eq('id', item.id)
      .maybeSingle()

    const nextVotes = refreshedItem?.vote_count ?? (item.vote_count ?? 0) + 1
    return NextResponse.json({ voted: true, vote_count: nextVotes }, { headers: CORS_HEADERS })
  } catch {
    return NextResponse.json({ error: 'Could not record vote' }, { status: 500, headers: CORS_HEADERS })
  }
}
