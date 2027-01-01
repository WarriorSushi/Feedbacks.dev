import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { buildAgentFixPacket } from '@/lib/signals-engine'
import type { Feedback, FeedbackSignal } from '@/lib/types'

type RouteParams = { params: Promise<{ id: string }> }

const FEEDBACK_SIGNAL_COLUMNS =
  'id, project_id, title, summary, category, status, priority, feedback_count, vote_count, total_mrr_cents, impact_score, keywords, external_issue_provider, external_issue_id, external_issue_url, shipped_at, created_at, updated_at'
const FEEDBACK_FIX_PACKET_COLUMNS =
  'id, project_id, message, url, type, priority, status, metadata, vote_count, structured_data, telemetry, customer_mrr_cents, customer_plan, customer_company, signal_id, created_at'

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const { project, admin } = result
    const { searchParams } = new URL(request.url)
    const feedbackId = searchParams.get('feedbackId')?.trim()
    const signalId = searchParams.get('signalId')?.trim()

    let signal: FeedbackSignal | null = null
    let items: Feedback[] = []

    if (signalId && !signalId.startsWith('live-')) {
      const [{ data: sig }, { data: linked }] = await Promise.all([
        admin.from('feedback_signals').select(FEEDBACK_SIGNAL_COLUMNS).eq('id', signalId).eq('project_id', project.id).maybeSingle(),
        admin.from('feedback').select(FEEDBACK_FIX_PACKET_COLUMNS).eq('signal_id', signalId).eq('project_id', project.id).limit(20),
      ])
      signal = (sig as unknown as FeedbackSignal | null) || null
      items = (linked || []) as unknown as Feedback[]
    } else if (feedbackId) {
      const { data: item } = await admin
        .from('feedback')
        .select(FEEDBACK_FIX_PACKET_COLUMNS)
        .eq('id', feedbackId)
        .eq('project_id', project.id)
        .maybeSingle()
      if (item) items = [item as unknown as Feedback]
    }

    if (items.length === 0) {
      return NextResponse.json({ error: 'No matching feedback or signal found' }, { status: 404 })
    }

    const packet = buildAgentFixPacket({
      projectName: project.name,
      signal,
      items,
    })

    return NextResponse.json(packet)
  } catch {
    return NextResponse.json({ error: 'Failed to build agent fix packet' }, { status: 500 })
  }
}
