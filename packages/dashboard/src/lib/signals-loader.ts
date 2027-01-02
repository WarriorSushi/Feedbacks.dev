import {
  buildAgentFixPacket,
  clusterFeedbackDeterministic,
} from '@/lib/signals-engine'
import type { Feedback, FeedbackSignal } from '@/lib/types'

export const FEEDBACK_SIGNAL_COLUMNS =
  'id, project_id, title, summary, category, status, priority, feedback_count, vote_count, total_mrr_cents, impact_score, keywords, external_issue_provider, external_issue_id, external_issue_url, shipped_at, created_at, updated_at'

export interface EnrichedSignalPayload extends FeedbackSignal {
  linked_items: Feedback[]
  fix_spec_markdown: string | null
}

export interface ProjectSignalsResponse {
  source: 'persisted' | 'live'
  ai_enabled: boolean
  signals: EnrichedSignalPayload[]
  metrics: {
    totalSignals: number
    totalMrrCents: number
    highPriorityBugs: number
    shippedCount: number
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadProjectSignalsData(admin: any, project: { id: string; name: string }): Promise<ProjectSignalsResponse> {
  const [{ data: feedbackRows }, { data: persistedSignals, error: signalsErr }] = await Promise.all([
    admin
      .from('feedback')
      .select('id, project_id, message, email, url, type, rating, priority, status, tags, metadata, is_archived, is_public, vote_count, structured_data, telemetry, end_user_id, customer_mrr_cents, customer_plan, customer_company, signal_id, created_at, updated_at')
      .eq('project_id', project.id)
      .eq('is_archived', false)
      .order('created_at', { ascending: false })
      .limit(300),
    admin
      .from('feedback_signals')
      .select(FEEDBACK_SIGNAL_COLUMNS)
      .eq('project_id', project.id)
      .order('impact_score', { ascending: false })
      .limit(60),
  ])

  const items = (feedbackRows || []) as unknown as Feedback[]
  const itemsById = new Map(items.map((f) => [f.id, f]))
  const aiEnabled = Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY)

  if (!signalsErr && persistedSignals && persistedSignals.length > 0) {
    const itemsBySignalId = new Map<string, Feedback[]>()
    for (const item of items) {
      if (!item.signal_id) continue
      const bucket = itemsBySignalId.get(item.signal_id)
      if (bucket) bucket.push(item)
      else itemsBySignalId.set(item.signal_id, [item])
    }

    // Backfill linked feedback rows for older high-MRR signals outside the latest 300 feedbacks
    const missingSignalIds = (persistedSignals as FeedbackSignal[])
      .filter((sig) => (sig.feedback_count || 0) > 0 && !itemsBySignalId.has(sig.id))
      .map((sig) => sig.id)
      .slice(0, 40)

    if (missingSignalIds.length > 0) {
      const { data: backfilledRows } = await admin
        .from('feedback')
        .select('id, project_id, message, email, url, type, rating, priority, status, tags, metadata, is_archived, is_public, vote_count, structured_data, telemetry, end_user_id, customer_mrr_cents, customer_plan, customer_company, signal_id, created_at, updated_at')
        .eq('project_id', project.id)
        .eq('is_archived', false)
        .in('signal_id', missingSignalIds)
        .order('created_at', { ascending: false })
        .limit(200)

      for (const item of (backfilledRows || []) as unknown as Feedback[]) {
        if (!item.signal_id) continue
        const bucket = itemsBySignalId.get(item.signal_id)
        if (bucket) bucket.push(item)
        else itemsBySignalId.set(item.signal_id, [item])
      }
    }

    const signals: EnrichedSignalPayload[] = (persistedSignals as FeedbackSignal[]).map((sig) => {
      const linked = itemsBySignalId.get(sig.id) || []
      const packet = linked.length > 0
        ? buildAgentFixPacket({ projectName: project.name, signal: sig, items: linked })
        : null
      return {
        ...sig,
        linked_items: linked.slice(0, 8),
        fix_spec_markdown: packet?.markdownSpec || null,
      }
    })

    return {
      source: 'persisted',
      ai_enabled: aiEnabled,
      signals,
      metrics: {
        totalSignals: signals.length,
        totalMrrCents: signals.reduce((s, x) => s + (x.total_mrr_cents || 0), 0),
        highPriorityBugs: signals.filter((s) => s.category === 'bug' && s.status !== 'shipped' && s.status !== 'closed').length,
        shippedCount: signals.filter((s) => s.status === 'shipped').length,
      },
    }
  }

  const liveClusters = clusterFeedbackDeterministic(items).slice(0, 40)
  const signals: EnrichedSignalPayload[] = liveClusters.map((c, index) => {
    const linked = c.itemIds.map((fid) => itemsById.get(fid)).filter((f): f is Feedback => Boolean(f))
    const syntheticSignal: FeedbackSignal = {
      id: `live-${index}-${linked[0]?.id.slice(0, 8) || index}`,
      project_id: project.id,
      title: c.title,
      summary: c.summary,
      category: c.category,
      status: linked.every((f) => f.status === 'closed')
        ? 'shipped'
        : linked.some((f) => f.status === 'in_progress')
          ? 'in_progress'
          : linked.some((f) => f.status === 'planned')
            ? 'planned'
            : 'open',
      priority: c.priority,
      feedback_count: c.feedbackCount,
      vote_count: c.voteCount,
      total_mrr_cents: c.totalMrrCents,
      impact_score: c.impactScore,
      keywords: c.keywords,
      external_issue_provider: null,
      external_issue_id: null,
      external_issue_url: null,
      shipped_at: null,
      created_at: linked[0]?.created_at || new Date().toISOString(),
      updated_at: linked[0]?.updated_at || new Date().toISOString(),
    }

    const packet = buildAgentFixPacket({
      projectName: project.name,
      signal: syntheticSignal,
      items: linked,
    })

    return {
      ...syntheticSignal,
      linked_items: linked.slice(0, 8),
      fix_spec_markdown: packet.markdownSpec,
    }
  })

  return {
    source: 'live',
    ai_enabled: aiEnabled,
    signals,
    metrics: {
      totalSignals: signals.length,
      totalMrrCents: signals.reduce((s, x) => s + (x.total_mrr_cents || 0), 0),
      highPriorityBugs: signals.filter((s) => s.category === 'bug' && s.status !== 'shipped' && s.status !== 'closed').length,
      shippedCount: signals.filter((s) => s.status === 'shipped').length,
    },
  }
}
