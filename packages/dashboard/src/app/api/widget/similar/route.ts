import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { getPublicProjectLookup } from '@/lib/project-api-keys'
import { checkRateLimit } from '@/lib/rate-limit'
import { readJsonBody } from '@/lib/api-request'
import { computeTextSimilarity, sanitizeCustomerIdentify } from '@/lib/signals-engine'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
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
    const { allowed } = await checkRateLimit(request, 'widget-similar', 45, 1)
    if (!allowed) {
      return NextResponse.json({ matches: [] }, { status: 429, headers: CORS_HEADERS })
    }

    const { searchParams } = new URL(request.url)
    const apiKey = searchParams.get('apiKey')?.trim() || ''
    const slug = searchParams.get('slug')?.trim() || ''
    const q = searchParams.get('q')?.trim() || ''

    if ((!apiKey && !slug) || q.length < 4) {
      return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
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
        .select('id, plan_frozen_at')
        .eq(lookup.column, lookup.value)
        .maybeSingle()

      if (!project || project.plan_frozen_at) {
        return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
      }

      const { data: board } = await admin
        .from('public_board_settings')
        .select('slug, enabled')
        .eq('project_id', project.id)
        .maybeSingle()

      if (!board?.enabled) {
        return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
      }

      projectId = project.id
      boardSlug = board.slug
    } else if (slug) {
      const { data: board } = await admin
        .from('public_board_settings')
        .select('project_id, slug, enabled')
        .eq('slug', slug)
        .eq('enabled', true)
        .maybeSingle()

      if (!board?.project_id) {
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
      .order('vote_count', { ascending: false })
      .limit(120)

    const matches = ((publicItems || []) as Array<{
      id: string
      message: string
      type: string | null
      status: string
      vote_count: number
    }>)
      .map((item) => ({
        ...item,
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
 * Strictly validates that the target feedback item is public, open, and belongs to the project.
 */
export async function POST(request: NextRequest) {
  try {
    const { allowed } = await checkRateLimit(request, 'widget-similar-vote', 30, 1)
    if (!allowed) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: CORS_HEADERS })
    }

    const bodyResult = await readJsonBody<WidgetUpvoteBody>(request)
    if (!bodyResult.ok) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400, headers: CORS_HEADERS })
    }

    const apiKey = bodyResult.data.apiKey?.trim() || ''
    const feedbackId = bodyResult.data.feedbackId?.trim() || ''
    if (!apiKey || !feedbackId) {
      return NextResponse.json({ error: 'apiKey and feedbackId are required' }, { status: 400, headers: CORS_HEADERS })
    }

    const lookup = await getPublicProjectLookup(apiKey)
    if (!lookup) {
      return NextResponse.json({ error: 'Invalid project key' }, { status: 401, headers: CORS_HEADERS })
    }

    const admin = await createAdminSupabase()
    const { data: project } = await admin
      .from('projects')
      .select('id, plan_frozen_at')
      .eq(lookup.column, lookup.value)
      .maybeSingle()

    if (!project || project.plan_frozen_at) {
      return NextResponse.json({ error: 'Project unavailable' }, { status: 403, headers: CORS_HEADERS })
    }

    const { data: item } = await admin
      .from('feedback')
      .select('id, vote_count, customer_mrr_cents')
      .eq('id', feedbackId)
      .eq('project_id', project.id)
      .eq('is_public', true)
      .eq('is_archived', false)
      .neq('status', 'closed')
      .maybeSingle()

    if (!item) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404, headers: CORS_HEADERS })
    }

    const customer = sanitizeCustomerIdentify(bodyResult.data.customer)
    const nextVotes = (item.vote_count || 0) + 1
    const nextMrr = (item.customer_mrr_cents || 0) + (customer?.mrrCents || 0)

    await admin
      .from('feedback')
      .update({
        vote_count: nextVotes,
        ...(nextMrr > (item.customer_mrr_cents || 0) ? { customer_mrr_cents: nextMrr } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq('id', item.id)

    return NextResponse.json({ voted: true, vote_count: nextVotes }, { headers: CORS_HEADERS })
  } catch {
    return NextResponse.json({ error: 'Could not record vote' }, { status: 500, headers: CORS_HEADERS })
  }
}
