import type { SupabaseClient } from '@supabase/supabase-js'
import { getUserEntitlementsOnly } from './billing'

export interface ProjectAnalyticsPayload {
  projectId: string
  projectName: string
  requestedDays: number
  effectiveDays: number
  isPro: boolean
  summary: {
    totalFeedback: number
    unreadFeedback: number
    averageRating: number | null
    ratingCount: number
    agentSubmissions: number
    resolvedCount: number
    resolutionRatePct: number
    avgResolutionHours: number | null
    mrrRepresentedUsd: number
    telemetryAttachedCount: number
  }
  dailySeries: Array<{
    date: string
    count: number
  }>
  byType: Record<string, number>
  byStatus: Record<string, number>
  byPriority: Record<string, number>
  ratingHistogram: Array<{ stars: 1 | 2 | 3 | 4 | 5; count: number }>
  topPages: Array<{ url: string; total: number; bugs: number }>
  topTags: Array<{ tag: string; count: number }>
  topSignalsByMrr: Array<{
    id: string
    title: string
    category: string | null
    status: string
    mrrUsd: number
    votes: number
    impactScore: number
  }>
  releaseNoteMetrics: {
    publishedCount: number
    impressions: number
    dismissals: number
    ctaClicks: number
    ctrPct: number
  }
  agentActivity: {
    totalToolCalls: number
    topTools: Array<{ tool: string; calls: number }>
  }
}

export async function computeProjectAnalytics(input: {
  admin: SupabaseClient
  ownerUserId: string
  projectId: string
  projectName: string
  requestedDays?: number
}): Promise<ProjectAnalyticsPayload> {
  const { entitlements } = await getUserEntitlementsOnly(input.ownerUserId)
  const planTier = entitlements.planTier
  const isPro = planTier === 'pro' || entitlements.proAnalytics
  const rawDays = [7, 30, 90, 365].includes(Number(input.requestedDays))
    ? Number(input.requestedDays)
    : isPro
      ? 30
      : 7
  const effectiveDays = isPro ? rawDays : 7

  const trendStart = new Date()
  trendStart.setUTCDate(trendStart.getUTCDate() - (effectiveDays - 1))
  trendStart.setUTCHours(0, 0, 0, 0)
  const trendStartIso = trendStart.toISOString()

  const [
    rpcStatsRes,
    feedbackWindowRes,
    signalsRes,
    updatesRes,
    updateMetricsRes,
    mcpLogsRes,
  ] = await Promise.all([
    input.admin.rpc('dashboard_stats', {
      p_user_id: input.ownerUserId,
      p_project_id: input.projectId,
      p_history_cutoff: trendStartIso,
      p_trend_start: trendStartIso,
    }),
    input.admin
      .from('feedback')
      .select('id, type, status, priority, rating, url, tags, agent_name, customer_mrr_cents, telemetry, created_at, resolved_at, read_at')
      .eq('project_id', input.projectId)
      .eq('is_archived', false)
      .gte('created_at', trendStartIso)
      .order('created_at', { ascending: false })
      .limit(1000),
    isPro
      ? input.admin
          .from('feedback_signals')
          .select('id, title, category, status, total_mrr_cents, vote_count, impact_score')
          .eq('project_id', input.projectId)
          .order('impact_score', { ascending: false })
          .limit(8)
      : Promise.resolve({ data: [] }),
    input.admin
      .from('product_updates')
      .select('id')
      .eq('project_id', input.projectId)
      .eq('status', 'published'),
    isPro
      ? input.admin
          .from('product_update_metrics')
          .select('event_type, count')
          .eq('project_id', input.projectId)
          .gte('metric_date', trendStartIso.slice(0, 10))
      : Promise.resolve({ data: [] }),
    isPro
      ? input.admin
          .from('mcp_tool_logs')
          .select('tool_name, status')
          .eq('project_id', input.projectId)
          .gte('created_at', trendStartIso)
          .limit(500)
      : Promise.resolve({ data: [] }),
  ])

  const rows = (feedbackWindowRes.data || []) as Array<{
    id: string
    type: string | null
    status: string | null
    priority: string | null
    rating: number | null
    url: string | null
    tags: string[] | null
    agent_name: string | null
    customer_mrr_cents: number | null
    telemetry: Record<string, unknown> | null
    created_at: string
    resolved_at: string | null
    read_at: string | null
  }>

  const byType: Record<string, number> = { bug: 0, idea: 0, question: 0, praise: 0 }
  const byStatus: Record<string, number> = { new: 0, reviewed: 0, planned: 0, in_progress: 0, closed: 0 }
  const byPriority: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0 }
  const ratingMap: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  const dailyMap = new Map<string, number>()

  for (let i = 0; i < effectiveDays; i++) {
    const d = new Date(trendStart)
    d.setUTCDate(trendStart.getUTCDate() + i)
    dailyMap.set(d.toISOString().slice(0, 10), 0)
  }

  let unreadCount = 0
  let ratingSum = 0
  let ratingCount = 0
  let agentSubmissions = 0
  let resolvedCount = 0
  let resolutionHoursTotal = 0
  let resolutionSamples = 0
  let mrrCentsTotal = 0
  let telemetryAttachedCount = 0

  const urlStats = new Map<string, { total: number; bugs: number }>()
  const tagCounts = new Map<string, number>()

  for (const row of rows) {
    const day = (row.created_at || '').slice(0, 10)
    if (dailyMap.has(day)) {
      dailyMap.set(day, (dailyMap.get(day) || 0) + 1)
    }

    const t = row.type || 'idea'
    byType[t] = (byType[t] || 0) + 1

    const s = row.status || 'new'
    byStatus[s] = (byStatus[s] || 0) + 1

    const p = row.priority || 'medium'
    byPriority[p] = (byPriority[p] || 0) + 1

    if (!row.read_at) unreadCount += 1
    if (row.agent_name) agentSubmissions += 1
    if (typeof row.customer_mrr_cents === 'number' && row.customer_mrr_cents > 0) {
      mrrCentsTotal += row.customer_mrr_cents
    }
    if (row.telemetry && typeof row.telemetry === 'object' && Object.keys(row.telemetry).length > 0) {
      telemetryAttachedCount += 1
    }

    if (typeof row.rating === 'number' && row.rating >= 1 && row.rating <= 5) {
      const star = Math.round(row.rating) as 1 | 2 | 3 | 4 | 5
      ratingMap[star] += 1
      ratingSum += row.rating
      ratingCount += 1
    }

    if (s === 'closed') {
      resolvedCount += 1
      if (row.resolved_at) {
        const diffHours = (new Date(row.resolved_at).getTime() - new Date(row.created_at).getTime()) / 3_600_000
        if (Number.isFinite(diffHours) && diffHours >= 0) {
          resolutionHoursTotal += diffHours
          resolutionSamples += 1
        }
      }
    }

    if (isPro && row.url) {
      let cleanPath = row.url
      try {
        const parsed = new URL(row.url)
        cleanPath = `${parsed.hostname}${parsed.pathname}`.slice(0, 80)
      } catch {
        cleanPath = row.url.slice(0, 80)
      }
      const prev = urlStats.get(cleanPath) || { total: 0, bugs: 0 }
      prev.total += 1
      if (t === 'bug') prev.bugs += 1
      urlStats.set(cleanPath, prev)
    }

    if (isPro && Array.isArray(row.tags)) {
      for (const tag of row.tags) {
        if (!tag) continue
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1)
      }
    }
  }

  // Fallback to RPC totals if RPC succeeded
  const rpcData = rpcStatsRes.data as {
    total?: number
    unread?: number
    average_rating?: number | null
  } | null

  const rpcTotal = typeof rpcData?.total === 'number' ? rpcData.total : 0
  const totalFeedback = rpcTotal > rows.length ? rpcTotal : rows.length || rpcTotal
  const finalUnreadCount = rows.length === 0 && typeof rpcData?.unread === 'number' ? rpcData.unread : unreadCount
  const averageRating = ratingCount > 0
    ? Number((ratingSum / ratingCount).toFixed(2))
    : typeof rpcData?.average_rating === 'number'
      ? Number(rpcData.average_rating.toFixed(2))
      : null

  let impressions = 0
  let dismissals = 0
  let ctaClicks = 0
  for (const m of (updateMetricsRes.data || []) as Array<{ event_type: string; count: number }>) {
    const c = Number(m.count || 0)
    if (m.event_type === 'impression') impressions += c
    else if (m.event_type === 'dismissal') dismissals += c
    else if (m.event_type === 'cta_click') ctaClicks += c
  }

  const toolMap = new Map<string, number>()
  const mcpRows = (mcpLogsRes.data || []) as Array<{ tool_name: string }>
  for (const log of mcpRows) {
    if (!log.tool_name) continue
    toolMap.set(log.tool_name, (toolMap.get(log.tool_name) || 0) + 1)
  }

  return {
    projectId: input.projectId,
    projectName: input.projectName,
    requestedDays: rawDays,
    effectiveDays,
    isPro,
    summary: {
      totalFeedback,
      unreadFeedback: finalUnreadCount,
      averageRating,
      ratingCount,
      agentSubmissions,
      resolvedCount,
      resolutionRatePct: totalFeedback > 0 ? Math.round((resolvedCount / totalFeedback) * 100) : 0,
      avgResolutionHours: resolutionSamples > 0 ? Number((resolutionHoursTotal / resolutionSamples).toFixed(1)) : null,
      mrrRepresentedUsd: isPro ? Math.round(mrrCentsTotal / 100) : 0,
      telemetryAttachedCount,
    },
    dailySeries: Array.from(dailyMap.entries()).map(([date, count]) => ({ date, count })),
    byType,
    byStatus,
    byPriority,
    ratingHistogram: ([5, 4, 3, 2, 1] as const).map((stars) => ({ stars, count: ratingMap[stars] })),
    topPages: isPro
      ? Array.from(urlStats.entries())
          .map(([url, v]) => ({ url, ...v }))
          .sort((a, b) => b.bugs - a.bugs || b.total - a.total)
          .slice(0, 6)
      : [],
    topTags: isPro
      ? Array.from(tagCounts.entries())
          .map(([tag, count]) => ({ tag, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 8)
      : [],
    topSignalsByMrr: isPro
      ? ((signalsRes.data || []) as Array<{
          id: string
          title: string
          category: string | null
          status: string
          total_mrr_cents: number | null
          vote_count: number | null
          impact_score: number | null
        }>).map((s) => ({
          id: s.id,
          title: s.title,
          category: s.category,
          status: s.status,
          mrrUsd: Math.round((s.total_mrr_cents || 0) / 100),
          votes: s.vote_count || 0,
          impactScore: Number((s.impact_score || 0).toFixed(1)),
        }))
      : [],
    releaseNoteMetrics: {
      publishedCount: (updatesRes.data || []).length,
      impressions,
      dismissals,
      ctaClicks,
      ctrPct: impressions > 0 ? Number(((ctaClicks / impressions) * 100).toFixed(1)) : 0,
    },
    agentActivity: {
      totalToolCalls: mcpRows.length,
      topTools: Array.from(toolMap.entries())
        .map(([tool, calls]) => ({ tool, calls }))
        .sort((a, b) => b.calls - a.calls)
        .slice(0, 5),
    },
  }
}
