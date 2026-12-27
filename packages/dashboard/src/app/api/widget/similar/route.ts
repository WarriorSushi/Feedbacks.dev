import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { getPublicProjectLookup } from '@/lib/project-api-keys'
import { checkRateLimit } from '@/lib/rate-limit'
import { computeTextSimilarity } from '@/lib/signals-engine'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

/**
 * Instant duplicate deflection for widgets & public boards:
 * Returns top 3 matching PUBLIC open items for a project as the user types.
 */
export async function GET(request: NextRequest) {
  try {
    const { allowed } = await checkRateLimit(request, 'widget-similar', 45, 1)
    if (!allowed) {
      return NextResponse.json({ matches: [] }, { status: 429, headers: CORS_HEADERS })
    }

    const { searchParams } = new URL(request.url)
    const apiKey = searchParams.get('apiKey')?.trim() || ''
    const q = searchParams.get('q')?.trim() || ''

    if (!apiKey || q.length < 4) {
      return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
    }

    const lookup = await getPublicProjectLookup(apiKey)
    if (!lookup) {
      return NextResponse.json({ matches: [] }, { status: 401, headers: CORS_HEADERS })
    }

    const admin = await createAdminSupabase()
    const { data: project } = await admin
      .from('projects')
      .select('id, plan_frozen_at')
      .eq(lookup.column, lookup.value)
      .maybeSingle()

    if (!project || project.plan_frozen_at) {
      return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
    }

    // Only expose items that are explicitly public on an enabled board
    const { data: board } = await admin
      .from('public_board_settings')
      .select('slug, enabled')
      .eq('project_id', project.id)
      .maybeSingle()

    if (!board?.enabled) {
      return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
    }

    const { data: publicItems } = await admin
      .from('feedback')
      .select('id, message, type, status, vote_count')
      .eq('project_id', project.id)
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
        board_slug: board.slug,
      }))

    return NextResponse.json({ matches }, { headers: CORS_HEADERS })
  } catch {
    return NextResponse.json({ matches: [] }, { headers: CORS_HEADERS })
  }
}
