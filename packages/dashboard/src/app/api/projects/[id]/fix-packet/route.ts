import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { buildAgentFixPacket } from '@/lib/signals-engine'
import type { Feedback, FeedbackSignal } from '@/lib/types'

type RouteParams = { params: Promise<{ id: string }> }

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
        admin.from('feedback_signals').select('*').eq('id', signalId).eq('project_id', project.id).maybeSingle(),
        admin.from('feedback').select('*').eq('signal_id', signalId).eq('project_id', project.id).limit(20),
      ])
      signal = (sig as FeedbackSignal | null) || null
      items = (linked || []) as Feedback[]
    } else if (feedbackId) {
      const { data: item } = await admin
        .from('feedback')
        .select('*')
        .eq('id', feedbackId)
        .eq('project_id', project.id)
        .maybeSingle()
      if (item) items = [item as Feedback]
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
