import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { readJsonBody } from '@/lib/api-request'
import { closeFeedbackLoop } from '@/lib/closed-loop'
import { checkRateLimit } from '@/lib/rate-limit'
import {
  buildAgentFixPacket,
  clusterFeedbackDeterministic,
  computeImpactScore,
} from '@/lib/signals-engine'
import type { Feedback, FeedbackPriority, FeedbackSignal } from '@/lib/types'

const VALID_SIGNAL_STATUSES = new Set(['open', 'planned', 'in_progress', 'shipped', 'closed'])
const VALID_PRIORITIES = new Set<FeedbackPriority>(['low', 'medium', 'high', 'critical'])
const VALID_ISSUE_PROVIDERS = new Set(['github', 'linear'])
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const FEEDBACK_SIGNAL_COLUMNS =
  'id, project_id, title, summary, category, status, priority, feedback_count, vote_count, total_mrr_cents, impact_score, keywords, external_issue_provider, external_issue_id, external_issue_url, shipped_at, created_at, updated_at'

function sanitizeHttpUrl(value: unknown): string | null | undefined {
  if (value === undefined) return undefined
  if (value === null || value === '') return null
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim().slice(0, 500)
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined
    return parsed.toString()
  } catch {
    return undefined
  }
}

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

    if (!signalsErr && persistedSignals && persistedSignals.length > 0) {
      const itemsBySignalId = new Map<string, Feedback[]>()
      for (const item of items) {
        if (!item.signal_id) continue
        const bucket = itemsBySignalId.get(item.signal_id)
        if (bucket) bucket.push(item)
        else itemsBySignalId.set(item.signal_id, [item])
      }
      const signals = (persistedSignals as FeedbackSignal[]).map((sig) => {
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

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const { project, admin } = result
    const rate = await checkRateLimit(request, 'signals-synthesize', 10, 5, project.id)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Signal clustering is rate-limited. Try again in a few minutes.' },
        { status: 429, headers: { 'Retry-After': '60' } },
      )
    }
    const [{ data: feedbackRows }, probe] = await Promise.all([
      admin
        .from('feedback')
        .select('id, message, type, priority, status, is_archived, vote_count, customer_mrr_cents, metadata, signal_id, created_at')
        .eq('project_id', project.id)
        .eq('is_archived', false)
        .neq('status', 'closed')
        .order('created_at', { ascending: false })
        .limit(300),
      // Preserve signals that are shipped or manually linked/triaged (never wipe external issue links).
      admin.from('feedback_signals').select('id, status, external_issue_id').eq('project_id', project.id),
    ])

    const allItems = (feedbackRows || []) as unknown as Feedback[]
    const protectedSignalIds = new Set<string>()
    const replaceableSignalIds: string[] = []
    if (!probe.error && probe.data) {
      for (const row of probe.data as Array<{ id: string; status: string; external_issue_id: string | null }>) {
        if (row.status !== 'open' || Boolean(row.external_issue_id)) {
          protectedSignalIds.add(row.id)
        } else {
          replaceableSignalIds.push(row.id)
        }
      }
    }

    const items = allItems.filter((item) => !item.signal_id || !protectedSignalIds.has(item.signal_id))
    const baseClusters = clusterFeedbackDeterministic(items).slice(0, 30)
    const clusters = await enhanceClustersWithAi(baseClusters)

    const now = new Date().toISOString()
    let createdCount = 0

    if (!probe.error) {
      if (replaceableSignalIds.length > 0) {
        await admin
          .from('feedback_signals')
          .delete()
          .eq('project_id', project.id)
          .in('id', replaceableSignalIds)
      }

      if (clusters.length > 0) {
        const rowsToInsert = clusters.map((cluster) => ({
          project_id: project.id,
          title: cluster.title,
          summary: cluster.summary,
          category: cluster.category,
          status: 'open' as const,
          priority: cluster.priority,
          feedback_count: cluster.feedbackCount,
          vote_count: cluster.voteCount,
          total_mrr_cents: cluster.totalMrrCents,
          impact_score: cluster.impactScore,
          keywords: cluster.keywords,
          created_at: now,
          updated_at: now,
        }))

        const { data: insertedRows } = await admin
          .from('feedback_signals')
          .insert(rowsToInsert)
          .select('id')

        if (insertedRows && insertedRows.length > 0) {
          createdCount = insertedRows.length
          await Promise.all(
            insertedRows.map((inserted, idx) => {
              const itemIds = clusters[idx]?.itemIds || []
              if (itemIds.length === 0) return Promise.resolve()
              return admin
                .from('feedback')
                .update({ signal_id: inserted.id })
                .in('id', itemIds)
                .eq('project_id', project.id)
            }),
          )
        }
      }
    }

    return NextResponse.json({
      synthesized: true,
      persisted: createdCount > 0,
      count: createdCount || clusters.length,
    })
  } catch {
    return NextResponse.json({ error: 'Failed to synthesize signals' }, { status: 500 })
  }
}

type PatchSignalBody = {
  action?: 'merge'
  target_signal_id?: string
  signal_id?: string
  title?: string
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

    if (body.status !== undefined && !VALID_SIGNAL_STATUSES.has(body.status)) {
      return NextResponse.json({ error: 'Invalid signal status' }, { status: 400 })
    }
    if (body.priority !== undefined && !VALID_PRIORITIES.has(body.priority)) {
      return NextResponse.json({ error: 'Invalid signal priority' }, { status: 400 })
    }
    if (
      body.external_issue_provider !== undefined
      && body.external_issue_provider !== null
      && !VALID_ISSUE_PROVIDERS.has(body.external_issue_provider)
    ) {
      return NextResponse.json({ error: 'External issue provider must be github or linear' }, { status: 400 })
    }
    const sanitizedIssueUrl = sanitizeHttpUrl(body.external_issue_url)
    if (body.external_issue_url !== undefined && body.external_issue_url !== null && body.external_issue_url !== '' && sanitizedIssueUrl === undefined) {
      return NextResponse.json({ error: 'External issue URL must be a valid http(s) URL' }, { status: 400 })
    }
    const sanitizedIssueId = body.external_issue_id === undefined
      ? undefined
      : body.external_issue_id === null
        ? null
        : typeof body.external_issue_id === 'string'
          ? body.external_issue_id.trim().slice(0, 160) || null
          : undefined
    const validatedFeedbackIds = Array.isArray(body.feedback_ids)
      ? body.feedback_ids.filter((fid): fid is string => typeof fid === 'string' && UUID_RE.test(fid)).slice(0, 100)
      : undefined

    // Handle signal merge action cleanly
    if (body.action === 'merge') {
      const sourceId = body.signal_id?.trim() || ''
      const targetId = body.target_signal_id?.trim() || ''
      if (!UUID_RE.test(sourceId) || !UUID_RE.test(targetId) || sourceId === targetId) {
        return NextResponse.json({ error: 'Valid distinct source and target signal IDs are required' }, { status: 400 })
      }
      const [{ data: sourceSig }, { data: targetSig }] = await Promise.all([
        admin.from('feedback_signals').select('id, feedback_count, priority').eq('id', sourceId).eq('project_id', project.id).maybeSingle(),
        admin.from('feedback_signals').select('id, feedback_count, priority').eq('id', targetId).eq('project_id', project.id).maybeSingle(),
      ])
      if (!sourceSig || !targetSig) {
        return NextResponse.json({ error: 'One or both signals were not found' }, { status: 404 })
      }
      await admin
        .from('feedback')
        .update({ signal_id: targetId, updated_at: now })
        .eq('signal_id', sourceId)
        .eq('project_id', project.id)

      const { data: mergedItems } = await admin
        .from('feedback')
        .select('id, vote_count, customer_mrr_cents')
        .eq('signal_id', targetId)
        .eq('project_id', project.id)

      const rows = (mergedItems || []) as Array<{ id: string; vote_count: number | null; customer_mrr_cents: number | null }>
      const nextFeedbackCount = Math.max(rows.length, (targetSig.feedback_count || 0) + (sourceSig.feedback_count || 0))
      const nextVoteCount = rows.reduce((sum, r) => sum + (r.vote_count || 0), 0)
      const nextMrrCents = rows.reduce((sum, r) => sum + (r.customer_mrr_cents || 0), 0)
      const nextImpact = computeImpactScore({
        feedbackCount: nextFeedbackCount,
        voteCount: nextVoteCount,
        totalMrrCents: nextMrrCents,
        priority: (targetSig.priority || 'medium') as FeedbackPriority,
        lastActivityIso: now,
      })

      await admin
        .from('feedback_signals')
        .update({
          feedback_count: nextFeedbackCount,
          vote_count: nextVoteCount,
          total_mrr_cents: nextMrrCents,
          impact_score: nextImpact,
          updated_at: now,
        })
        .eq('id', targetId)
        .eq('project_id', project.id)

      await admin.from('feedback_signals').delete().eq('id', sourceId).eq('project_id', project.id)
      return NextResponse.json({ merged: true, target_signal_id: targetId })
    }

    // Support both persisted signals and synthetic live signals (via feedback_ids)
    const isSynthetic = !body.signal_id || body.signal_id.startsWith('live-')
    if (!isSynthetic && body.signal_id && !UUID_RE.test(body.signal_id)) {
      return NextResponse.json({ error: 'Invalid signal ID' }, { status: 400 })
    }
    const providedTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 110) : null
    let updatedTitle = providedTitle || 'Product update'

    if (!isSynthetic && body.signal_id) {
      const updates: Record<string, unknown> = { updated_at: now }
      if (body.status) {
        updates.status = body.status
        if (body.status === 'shipped') updates.shipped_at = now
      }
      if (body.priority) updates.priority = body.priority
      if (body.external_issue_provider !== undefined) updates.external_issue_provider = body.external_issue_provider
      if (sanitizedIssueId !== undefined) updates.external_issue_id = sanitizedIssueId
      if (sanitizedIssueUrl !== undefined) updates.external_issue_url = sanitizedIssueUrl

      const { data: existingSig } = await admin
        .from('feedback_signals')
        .select('id, title, feedback_count, vote_count, total_mrr_cents, priority')
        .eq('id', body.signal_id)
        .eq('project_id', project.id)
        .maybeSingle()

      if (existingSig) {
        updatedTitle = existingSig.title
        const nextPriority = (body.priority || existingSig.priority || 'medium') as FeedbackPriority
        updates.impact_score = computeImpactScore({
          feedbackCount: existingSig.feedback_count || 1,
          voteCount: existingSig.vote_count || 0,
          totalMrrCents: existingSig.total_mrr_cents || 0,
          priority: nextPriority,
          lastActivityIso: now,
        })
        await admin
          .from('feedback_signals')
          .update(updates)
          .eq('id', body.signal_id)
          .eq('project_id', project.id)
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
        feedbackIds: validatedFeedbackIds,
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
      } else if (validatedFeedbackIds && validatedFeedbackIds.length > 0) {
        await admin.from('feedback').update(fbUpdate).in('id', validatedFeedbackIds).eq('project_id', project.id)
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
