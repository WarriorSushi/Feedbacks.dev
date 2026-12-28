import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { readJsonBody } from '@/lib/api-request'
import { closeFeedbackLoop } from '@/lib/closed-loop'
import {
  buildAgentFixPacket,
  clusterFeedbackDeterministic,
  computeImpactScore,
} from '@/lib/signals-engine'
import type { Feedback, FeedbackPriority, FeedbackSignal } from '@/lib/types'

type RouteParams = { params: Promise<{ id: string }> }

/**
 * Optional provider-agnostic LLM title/summary synthesis (Gemini or OpenAI).
 * Falls back transparently to deterministic synthesis if no AI key is configured.
 */
async function enhanceClustersWithAi(
  clusters: ReturnType<typeof clusterFeedbackDeterministic>,
): Promise<ReturnType<typeof clusterFeedbackDeterministic>> {
  const geminiKey = process.env.GEMINI_API_KEY
  const openaiKey = process.env.OPENAI_API_KEY
  if (!geminiKey && !openaiKey) return clusters
  if (clusters.length === 0) return clusters

  const top = clusters.slice(0, 12)
  const prompt = `You are a YC product engineer. For each feedback cluster below, produce a crisp 4-8 word engineering title and a 1-sentence executive summary. Return strict JSON array matching the same length: [{"title":"...","summary":"..."}].\n\nClusters:\n${JSON.stringify(
    top.map((c) => ({ category: c.category, reports: c.feedbackCount, mrrUsd: Math.round(c.totalMrrCents / 100), raw: c.title, keywords: c.keywords })),
  )}`

  try {
    let text = ''
    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
          signal: AbortSignal.timeout(10_000),
        },
      )
      if (res.ok) {
        const data = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }
        text = data.candidates?.[0]?.content?.parts?.[0]?.text || ''
      }
    } else if (openaiKey) {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.2,
        }),
        signal: AbortSignal.timeout(10_000),
      })
      if (res.ok) {
        const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> }
        text = data.choices?.[0]?.message?.content || ''
      }
    }

    if (text) {
      const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim()
      const parsed = JSON.parse(cleaned) as Array<{ title?: string; summary?: string }>
      if (Array.isArray(parsed)) {
        return clusters.map((c, idx) => {
          const enhanced = parsed[idx]
          if (!enhanced) return c
          return {
            ...c,
            title: typeof enhanced.title === 'string' && enhanced.title.trim().length >= 3 ? enhanced.title.trim().slice(0, 140) : c.title,
            summary: typeof enhanced.summary === 'string' && enhanced.summary.trim().length >= 6 ? enhanced.summary.trim().slice(0, 320) : c.summary,
          }
        })
      }
    }
  } catch {
    // Graceful fallback to deterministic clusters
  }

  return clusters
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const { project, admin } = result

    const [{ data: feedbackRows }, { data: persistedSignals, error: signalsErr }] = await Promise.all([
      admin
        .from('feedback')
        .select('*')
        .eq('project_id', project.id)
        .eq('is_archived', false)
        .order('created_at', { ascending: false })
        .limit(300),
      admin
        .from('feedback_signals')
        .select('*')
        .eq('project_id', project.id)
        .order('impact_score', { ascending: false })
        .limit(60),
    ])

    const items = (feedbackRows || []) as Feedback[]
    const itemsById = new Map(items.map((f) => [f.id, f]))

    if (!signalsErr && persistedSignals && persistedSignals.length > 0) {
      const signals = (persistedSignals as FeedbackSignal[]).map((sig) => {
        const linked = items.filter((f) => f.signal_id === sig.id)
        const packet = linked.length > 0
          ? buildAgentFixPacket({ projectName: project.name, signal: sig, items: linked })
          : null
        return {
          ...sig,
          linked_items: linked.slice(0, 8),
          fix_spec_markdown: packet?.markdownSpec || null,
        }
      })

      return NextResponse.json({
        source: 'persisted',
        ai_enabled: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
        signals,
        metrics: {
          totalSignals: signals.length,
          totalMrrCents: signals.reduce((s, x) => s + (x.total_mrr_cents || 0), 0),
          highPriorityBugs: signals.filter((s) => s.category === 'bug' && s.status !== 'shipped' && s.status !== 'closed').length,
          shippedCount: signals.filter((s) => s.status === 'shipped').length,
        },
      })
    }

    // Live deterministic synthesis so the UI always shines immediately
    const liveClusters = clusterFeedbackDeterministic(items).slice(0, 40)
    const signals = liveClusters.map((c, index) => {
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

    return NextResponse.json({
      source: 'live',
      ai_enabled: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
      signals,
      metrics: {
        totalSignals: signals.length,
        totalMrrCents: signals.reduce((s, x) => s + (x.total_mrr_cents || 0), 0),
        highPriorityBugs: signals.filter((s) => s.category === 'bug' && s.status !== 'shipped' && s.status !== 'closed').length,
        shippedCount: signals.filter((s) => s.status === 'shipped').length,
      },
    })
  } catch {
    return NextResponse.json({ error: 'Failed to load signals' }, { status: 500 })
  }
}

export async function POST(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const { project, admin } = result
    const { data: feedbackRows } = await admin
      .from('feedback')
      .select('*')
      .eq('project_id', project.id)
      .eq('is_archived', false)
      .order('created_at', { ascending: false })
      .limit(300)

    const items = (feedbackRows || []) as Feedback[]
    const baseClusters = clusterFeedbackDeterministic(items).slice(0, 30)
    const clusters = await enhanceClustersWithAi(baseClusters)

    const now = new Date().toISOString()
    const createdSignals: FeedbackSignal[] = []

    // Clear old unshipped auto-signals and persist fresh clusters if feedback_signals table exists
    const probe = await admin.from('feedback_signals').select('id').eq('project_id', project.id).limit(1)
    if (!probe.error) {
      await admin.from('feedback_signals').delete().eq('project_id', project.id).neq('status', 'shipped')

      for (const cluster of clusters) {
        const { data: inserted } = await admin
          .from('feedback_signals')
          .insert({
            project_id: project.id,
            title: cluster.title,
            summary: cluster.summary,
            category: cluster.category,
            status: 'open',
            priority: cluster.priority,
            feedback_count: cluster.feedbackCount,
            vote_count: cluster.voteCount,
            total_mrr_cents: cluster.totalMrrCents,
            impact_score: cluster.impactScore,
            keywords: cluster.keywords,
            created_at: now,
            updated_at: now,
          })
          .select('*')
          .single()

        if (inserted) {
          createdSignals.push(inserted as FeedbackSignal)
          if (cluster.itemIds.length > 0) {
            await admin
              .from('feedback')
              .update({ signal_id: inserted.id })
              .in('id', cluster.itemIds)
              .eq('project_id', project.id)
          }
        }
      }
    }

    return NextResponse.json({
      synthesized: true,
      persisted: createdSignals.length > 0,
      count: createdSignals.length || clusters.length,
    })
  } catch {
    return NextResponse.json({ error: 'Failed to synthesize signals' }, { status: 500 })
  }
}

type PatchSignalBody = {
  signal_id?: string
  status?: 'open' | 'planned' | 'in_progress' | 'shipped' | 'closed'
  priority?: FeedbackPriority
  external_issue_provider?: 'github' | 'linear' | null
  external_issue_id?: string | null
  external_issue_url?: string | null
  draft_release_note?: boolean
  release_summary?: string
  feedback_ids?: string[]
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const { project, user, admin } = result
    const bodyResult = await readJsonBody<PatchSignalBody>(request)
    if (!bodyResult.ok) return bodyResult.response
    const body = bodyResult.data
    const now = new Date().toISOString()

    // Support both persisted signals and synthetic live signals (via feedback_ids)
    const isSynthetic = !body.signal_id || body.signal_id.startsWith('live-')
    let updatedTitle = 'Product update'

    if (!isSynthetic && body.signal_id) {
      const updates: Record<string, unknown> = { updated_at: now }
      if (body.status) {
        updates.status = body.status
        if (body.status === 'shipped') updates.shipped_at = now
      }
      if (body.priority) updates.priority = body.priority
      if (body.external_issue_provider !== undefined) updates.external_issue_provider = body.external_issue_provider
      if (body.external_issue_id !== undefined) updates.external_issue_id = body.external_issue_id
      if (body.external_issue_url !== undefined) updates.external_issue_url = body.external_issue_url

      const { data: sig } = await admin
        .from('feedback_signals')
        .update(updates)
        .eq('id', body.signal_id)
        .eq('project_id', project.id)
        .select('*')
        .maybeSingle()

      if (sig) {
        updatedTitle = (sig as FeedbackSignal).title
        const nextImpact = computeImpactScore({
          feedbackCount: sig.feedback_count || 1,
          voteCount: sig.vote_count || 0,
          totalMrrCents: sig.total_mrr_cents || 0,
          priority: (sig.priority || 'medium') as FeedbackPriority,
          lastActivityIso: now,
        })
        await admin.from('feedback_signals').update({ impact_score: nextImpact }).eq('id', sig.id)
      }
    }

    // Closed-loop ship path: mark closed, post public reply, auto-draft release note, notify subscribers safely
    if (body.status === 'shipped') {
      const summary = body.release_summary?.trim() || `We just shipped: ${updatedTitle}. Thanks to everyone who reported and upvoted this!`
      const loopResult = await closeFeedbackLoop({
        admin,
        project,
        signalId: isSynthetic ? null : body.signal_id || null,
        signal: { id: isSynthetic ? '' : body.signal_id || '', title: updatedTitle, summary },
        feedbackIds: body.feedback_ids,
        releaseSummary: summary,
        draftReleaseNote: body.draft_release_note !== false,
        actorUserId: user.id,
      })

      return NextResponse.json({
        updated: true,
        drafted_release_note_id: loopResult.draftedReleaseNoteId,
        closed_feedback_count: loopResult.closedFeedbackIds.length,
        notifications_sent: loopResult.boardNotificationsSent + loopResult.requesterNotificationsSent,
        notifications_gated_by_plan: loopResult.notificationsGatedByPlan,
      })
    }

    // Non-ship status cascade to linked feedback items
    if (body.status) {
      const mappedFeedbackStatus =
        body.status === 'closed'
          ? 'closed'
          : body.status === 'in_progress'
            ? 'in_progress'
            : body.status === 'planned'
              ? 'planned'
              : 'reviewed'

      const fbUpdate: Record<string, unknown> = {
        status: mappedFeedbackStatus,
        updated_at: now,
        ...(mappedFeedbackStatus === 'closed' ? { resolved_at: now } : {}),
      }

      if (!isSynthetic && body.signal_id) {
        await admin.from('feedback').update(fbUpdate).eq('signal_id', body.signal_id).eq('project_id', project.id)
      } else if (Array.isArray(body.feedback_ids) && body.feedback_ids.length > 0) {
        await admin.from('feedback').update(fbUpdate).in('id', body.feedback_ids).eq('project_id', project.id)
      }
    }

    return NextResponse.json({
      updated: true,
      drafted_release_note_id: null,
    })
  } catch {
    return NextResponse.json({ error: 'Failed to update signal' }, { status: 500 })
  }
}
