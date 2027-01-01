'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  ArrowUpRight,
  Bot,
  Crown,
  DollarSign,
  FileJson,
  FileSpreadsheet,
  Globe,
  Lock,
  Megaphone,
  Star,
} from 'lucide-react'
import type { ProjectAnalyticsPayload } from '@/lib/project-analytics'
import { CustomSelect } from '@/components/ui/custom-select'
import { InfoTip } from '@/components/ui/info-tip'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface AnalyticsClientProps {
  projects: Array<{ id: string; name: string }>
  initialProjectId: string
  initialAnalytics: ProjectAnalyticsPayload
}

const TIME_RANGES = [
  { days: 7, label: '7d', proOnly: false },
  { days: 30, label: '30d', proOnly: true },
  { days: 90, label: '90d', proOnly: true },
  { days: 365, label: '1y', proOnly: true },
] as const

export function AnalyticsClient({
  projects,
  initialProjectId,
  initialAnalytics,
}: AnalyticsClientProps) {
  const [projectId, setProjectId] = useState(initialProjectId)
  const [data, setData] = useState<ProjectAnalyticsPayload>(initialAnalytics)
  const [selectedDays, setSelectedDays] = useState<number>(initialAnalytics.effectiveDays)
  const [loading, setLoading] = useState(false)
  const [showPaywallBanner, setShowPaywallBanner] = useState(false)
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const fetchAnalytics = async (nextProjectId: string, nextDays: number) => {
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setLoading(true)
    try {
      const res = await fetch(
        `/api/projects/${encodeURIComponent(nextProjectId)}/analytics?days=${nextDays}`,
        { signal: ctrl.signal },
      )
      if (!res.ok) return
      const payload = (await res.json()) as ProjectAnalyticsPayload
      setData(payload)
      setSelectedDays(payload.effectiveDays)
    } catch (err) {
      if ((err as { name?: string })?.name !== 'AbortError') {
        // Keep current snapshot on transient error
      }
    } finally {
      if (abortRef.current === ctrl) setLoading(false)
    }
  }

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  const handleProjectChange = (nextId: string) => {
    setProjectId(nextId)
    void fetchAnalytics(nextId, selectedDays)
  }

  const handleRangeClick = (days: number, proOnly: boolean) => {
    if (proOnly && !data.isPro) {
      setShowPaywallBanner(true)
      return
    }
    setShowPaywallBanner(false)
    setSelectedDays(days)
    void fetchAnalytics(projectId, days)
  }

  const handleUpgrade = async () => {
    setCheckoutLoading(true)
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ billingPeriod: 'monthly' }),
      })
      const payload = (await res.json().catch(() => ({}))) as { url?: string; checkoutUrl?: string }
      const redirectUrl = payload.url || payload.checkoutUrl
      if (res.ok && redirectUrl) {
        window.location.assign(redirectUrl)
        return
      }
      window.location.assign('/billing?intent=pro')
    } catch {
      window.location.assign('/billing?intent=pro')
    } finally {
      setCheckoutLoading(false)
    }
  }

  const maxDaily = Math.max(1, ...data.dailySeries.map((d) => d.count))
  const totalRatings = Math.max(1, data.ratingHistogram.reduce((acc, r) => acc + r.count, 0))
  const totalByStatus = Math.max(
    1,
    Object.values(data.byStatus).reduce((acc, v) => acc + v, 0),
  )

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-xs bg-lapis" />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              {data.projectName} · TELEMETRY &amp; INSIGHTS
            </span>
            {!data.isPro && (
              <span className="inline-flex items-center gap-1 rounded-md bg-surface-inset px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                <Crown className="h-3 w-3 text-lapis" />
                7d free preview
              </span>
            )}
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Product Analytics</h1>
            <InfoTip
              title="Product Analytics & Revenue Attribution"
              description="Tracks incoming feedback velocity, how fast you close bugs, star ratings, which pages break most often, and how much paying MRR is asking for each feature."
              useCase="Spot when a newly deployed page spikes bug reports, or prove to yourself which request unlocks the most monthly revenue."
              agentPrompt="Call get_project_analytics (days: 30) and summarize our top bug-prone pages, resolution rate, and top 3 MRR opportunities."
            />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Signal velocity, resolution speed, page friction heatmaps, and changelog conversion in one view.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {projects.length > 1 && (
            <div className="w-44">
              <CustomSelect
                ariaLabel="Select project for analytics"
                value={projectId}
                onChange={handleProjectChange}
                options={projects.map((p) => ({ value: p.id, label: p.name }))}
              />
            </div>
          )}

          {/* Range Switcher */}
          <div className="segmented-track" role="group" aria-label="Analytics time range">
            {TIME_RANGES.map((r) => {
              const active = selectedDays === r.days
              const locked = r.proOnly && !data.isPro
              return (
                <button
                  key={r.days}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleRangeClick(r.days, r.proOnly)}
                  className="segmented-item h-7 px-2.5 font-mono text-xs"
                >
                  <span>{r.label}</span>
                  {locked && <Lock className="h-2.5 w-2.5 opacity-65" />}
                </button>
              )
            })}
          </div>

          {/* Restored CSV & JSON Export */}
          <div className="inline-flex items-center gap-1.5">
            <a
              href={`/api/projects/${encodeURIComponent(projectId)}/feedback.csv`}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-card px-2.5 text-xs font-medium text-foreground shadow-[0_1px_2px_rgba(23,25,35,0.04)] transition-colors hover:border-lapis/50 hover:bg-lapis-soft/50"
              title="Download all feedback as Excel-ready CSV"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-muted-foreground" />
              <span>CSV</span>
            </a>
            <a
              href={`/api/projects/${encodeURIComponent(projectId)}/feedback.csv?format=json`}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-card px-2.5 text-xs font-medium text-foreground shadow-[0_1px_2px_rgba(23,25,35,0.04)] transition-colors hover:border-lapis/50 hover:bg-lapis-soft/50"
              title="Download all feedback as structured JSON for AI pipelines"
            >
              <FileJson className="h-3.5 w-3.5 text-muted-foreground" />
              <span>JSON</span>
            </a>
          </div>
        </div>
      </div>

      {/* Contextual Pro Paywall Callout when a Free user clicks 30d / 90d / 1y */}
      {showPaywallBanner && !data.isPro && (
        <div className="flex flex-col justify-between gap-4 rounded-sm border-2 border-lapis bg-lapis-soft/45 p-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-lapis">
              <Crown className="h-3.5 w-3.5" />
              Unlock 30d, 90d &amp; 365d Deep Analytics on Pro ($19/mo flat)
            </p>
            <p className="text-xs text-muted-foreground">
              Free includes real-time 7-day metrics + CSV/JSON exports. Upgrade to Pro for full historical trends, MRR revenue attribution, bug-prone URL heatmaps, and 90-day changelog CTR.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowPaywallBanner(false)}
            >
              Keep 7d Free
            </Button>
            <Button
              size="sm"
              onClick={handleUpgrade}
              disabled={checkoutLoading}
              className="border border-primary bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {checkoutLoading ? 'Opening...' : 'Upgrade to Pro ($19/mo)'}
              <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Top KPI Strip (Live for both Free 7d and Pro 7d-365d) */}
      <div className={cn('grid gap-3 sm:grid-cols-2 lg:grid-cols-4', loading && 'opacity-70 transition-opacity')}>
        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Volume ({data.effectiveDays}d)
            </span>
            <InfoTip
              title="Submission Volume"
              description="Total non-archived feedback items collected across your widget, public board, mobile API, and AI agents in this window."
              useCase="Compare week-over-week volume after a Product Hunt launch or major UI release."
            />
          </div>
          <p className="mt-2 text-3xl font-bold tracking-tight">{data.summary.totalFeedback}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {data.summary.unreadFeedback} unread · {data.summary.telemetryAttachedCount} with Flight-Recorder logs
          </p>
        </div>

        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Resolution Velocity
            </span>
            <InfoTip
              title="Resolution Rate & Turnaround"
              description="Percentage of reports marked Shipped/Closed and the average hours from user submission to resolution."
              useCase="Fast closed-loop turnaround turns frustrated bug reporters into loyal evangelists."
            />
          </div>
          <p className="mt-2 text-3xl font-bold tracking-tight">{data.summary.resolutionRatePct}%</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {data.summary.resolvedCount} shipped
            {data.summary.avgResolutionHours !== null ? ` · avg ${data.summary.avgResolutionHours}h to close` : ' · close items to track speed'}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Avg User Rating
            </span>
            <InfoTip
              title="In-App Pulse Rating"
              description="Average 1-5 star rating submitted alongside widget feedback."
              useCase="Enable star ratings in Form Designer to measure user sentiment right inside key flows."
            />
          </div>
          <p className="mt-2 text-3xl font-bold tracking-tight">
            {data.summary.averageRating !== null ? `${data.summary.averageRating} / 5` : 'N/A'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {data.summary.ratingCount > 0 ? `Across ${data.summary.ratingCount} rated submissions` : 'No star ratings in window'}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Revenue &amp; Agent Pulse
            </span>
            <InfoTip
              title="MRR Attribution & AI Submissions"
              description="Pass customer MRR via window.Feedbacks.identify({ mrr: 49 }) so bugs and feature requests are weighted by real revenue."
              useCase="Know instantly whether a bug affects $0 free visitors or $2,400/mo of paying customers."
            />
          </div>
          {data.isPro ? (
            <>
              <p className="mt-2 text-3xl font-bold tracking-tight text-emerald-700 dark:text-emerald-400">
                ${data.summary.mrrRepresentedUsd.toLocaleString()}<span className="text-sm font-normal text-muted-foreground">/mo</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {data.summary.agentSubmissions} agent/API reports · {data.agentActivity.totalToolCalls} MCP calls
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 inline-flex items-center gap-1.5 text-lg font-bold text-lapis">
                <Lock className="h-4 w-4" />
                Pro Attribution
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {data.summary.agentSubmissions} agent reports · Unlock MRR tracking on Pro
              </p>
            </>
          )}
        </div>
      </div>

      {/* Row 2: Daily Volume Chart + Triage Funnel & Star Histogram */}
      <div className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        {/* Daily Volume Bar Chart */}
        <section className="rounded-sm border border-border bg-card p-5 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Daily feedback velocity</h2>
              <p className="text-xs text-muted-foreground">
                Submissions per day over the last {data.effectiveDays} days
              </p>
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              Peak: {maxDaily}/day
            </span>
          </div>

          <div className="mt-5 flex h-44 items-end gap-1 border-b border-border pb-2 pt-4">
            {data.dailySeries.map((point) => {
              const heightPct = point.count > 0 ? Math.max(8, Math.round((point.count / maxDaily) * 100)) : 3
              return (
                <div
                  key={point.date}
                  className="group relative flex h-full flex-1 flex-col justify-end"
                  title={`${point.date}: ${point.count} submissions`}
                >
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={cn(
                      'w-full rounded-t-[1px] transition-[height,background-color]',
                      point.count > 0
                        ? 'bg-lapis group-hover:bg-lapis/80'
                        : 'bg-border/70',
                    )}
                  />
                </div>
              )
            })}
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
            <span>{data.dailySeries[0]?.date || ''}</span>
            <span>{data.dailySeries[Math.floor(data.dailySeries.length / 2)]?.date || ''}</span>
            <span>{data.dailySeries[data.dailySeries.length - 1]?.date || ''}</span>
          </div>

          {/* Category Mix Strip */}
          <div className="mt-5 grid grid-cols-2 gap-2 border-t border-border pt-4 sm:grid-cols-4">
            {([
              ['bug', 'Bugs', 'bg-rose-500'],
              ['idea', 'Ideas', 'bg-lapis'],
              ['question', 'Questions', 'bg-amber-500'],
              ['praise', 'Praise', 'bg-emerald-500'],
            ] as const).map(([key, label, dotClass]) => (
              <div key={key} className="rounded-sm border border-border/80 bg-surface-raised/50 px-3 py-2">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className={cn('h-2 w-2 rounded-full', dotClass)} />
                  <span>{label}</span>
                </div>
                <p className="mt-1 font-mono text-base font-bold text-foreground">
                  {data.byType[key] || 0}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Triage Status Funnel & Star Distribution */}
        <div className="space-y-4">
          <section className="rounded-sm border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Triage resolution funnel</h2>
              <InfoTip
                title="Triage Funnel"
                description="Shows how feedback moves from New -> Reviewed -> Planned -> In Progress -> Shipped (Closed)."
                useCase="Keep New items near zero by letting your AI agent batch-triage duplicates with bulk_triage_feedback."
              />
            </div>
            <div className="mt-3.5 space-y-2.5">
              {([
                ['new', 'New / Untriaged', 'bg-flamingo'],
                ['reviewed', 'Reviewed', 'bg-slate-500'],
                ['planned', 'Planned', 'bg-lapis'],
                ['in_progress', 'In Progress', 'bg-amber-500'],
                ['closed', 'Shipped / Closed', 'bg-emerald-600'],
              ] as const).map(([statusKey, label, barColor]) => {
                const count = data.byStatus[statusKey] || 0
                const pct = Math.round((count / totalByStatus) * 100)
                return (
                  <div key={statusKey} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-mono font-medium text-foreground">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-xs bg-muted">
                      <div className={cn('h-full transition-[width,background-color]', barColor)} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="min-w-0 rounded-lg border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">1-5 star rating breakdown</h2>
              <Star className="h-3.5 w-3.5 text-amber-500" />
            </div>
            <div className="mt-3 space-y-1.5">
              {data.ratingHistogram.map((row) => {
                const pct = data.summary.ratingCount > 0 ? Math.round((row.count / totalRatings) * 100) : 0
                return (
                  <div key={row.stars} className="flex items-center gap-2 text-xs">
                    <span className="w-8 font-mono text-muted-foreground">{row.stars}★</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-xs bg-muted">
                      <div className="h-full bg-amber-500" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-8 text-right font-mono text-foreground">{row.count}</span>
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Row 3: Deep Pro Intelligence (Live for Pro, Lucrative Value-Preview Paywall for Free!) */}
      {data.isPro ? (
        <div className="grid min-w-0 gap-4 lg:grid-cols-3">
          {/* Top Friction Pages */}
          <section className="min-w-0 rounded-lg border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <Globe className="h-4 w-4 shrink-0 text-lapis" />
                <h2 className="truncate text-sm font-semibold">Top pages reporting friction</h2>
              </div>
              <InfoTip
                title="Page Friction Heatmap"
                description="Automatically groups widget submissions by the exact URL path where the user opened the form."
                useCase="See immediately if /checkout or /onboarding is generating disproportionate bug reports."
              />
            </div>
            {data.topPages.length === 0 ? (
              <p className="mt-4 text-xs text-muted-foreground">
                Page URL breakdown populates automatically as widget reports arrive.
              </p>
            ) : (
              <ul className="mt-3.5 divide-y divide-border text-xs">
                {data.topPages.map((p) => (
                  <li key={p.url} className="flex min-w-0 items-center justify-between gap-2 py-2">
                    <span className="min-w-0 truncate font-mono text-[11px] text-foreground" title={p.url}>
                      {p.url}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                      {p.bugs > 0 ? <strong className="text-rose-600 dark:text-rose-400">{p.bugs} bugs</strong> : null}
                      {p.bugs > 0 ? ' · ' : ''}
                      {p.total} total
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Top MRR Signals */}
          <section className="min-w-0 rounded-lg border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <DollarSign className="h-4 w-4 shrink-0 text-emerald-600" />
                <h2 className="truncate text-sm font-semibold">MRR-weighted signal leaders</h2>
              </div>
              <Link href="/signals" className="shrink-0 text-xs font-medium text-lapis hover:underline">
                Open Signals
              </Link>
            </div>
            {data.topSignalsByMrr.length === 0 ? (
              <p className="mt-4 text-xs text-muted-foreground">
                Cluster feedback on Top Issues to rank feature themes by customer revenue.
              </p>
            ) : (
              <ul className="mt-3.5 divide-y divide-border text-xs">
                {data.topSignalsByMrr.slice(0, 5).map((sig) => (
                  <li key={sig.id} className="flex min-w-0 items-center justify-between gap-2 py-2">
                    <span className="min-w-0 truncate font-medium text-foreground">{sig.title}</span>
                    <span className="shrink-0 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                      ${sig.mrrUsd}/mo · {sig.votes}v
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Changelog CTR & MCP Agent Velocity */}
          <section className="min-w-0 rounded-lg border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <Megaphone className="h-4 w-4 shrink-0 text-lapis" />
                <h2 className="truncate text-sm font-semibold">Changelog &amp; AI Agent reach</h2>
              </div>
              <InfoTip
                title="Release Note CTR & Agent Velocity"
                description="Measures how many users read and click your What's New popups, alongside how active your AI coding agents are over Remote MCP."
              />
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2">
              <div className="min-w-0 rounded-md border border-border bg-surface-soft p-2.5">
                <p className="font-mono text-[10px] text-muted-foreground">VIEWS</p>
                <p className="mt-0.5 font-mono text-base font-bold">{data.releaseNoteMetrics.impressions}</p>
              </div>
              <div className="min-w-0 rounded-md border border-border bg-surface-soft p-2.5">
                <p className="font-mono text-[10px] text-muted-foreground">CLICKS</p>
                <p className="mt-0.5 font-mono text-base font-bold">{data.releaseNoteMetrics.ctaClicks}</p>
              </div>
              <div className="min-w-0 rounded-md border border-border bg-surface-soft p-2.5">
                <p className="font-mono text-[10px] text-muted-foreground">CTR</p>
                <p className="mt-0.5 font-mono text-base font-bold text-lapis">{data.releaseNoteMetrics.ctrPct}%</p>
              </div>
            </div>

            <div className="mt-4 border-t border-border pt-3">
              <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Bot className="h-3.5 w-3.5 text-lapis" />
                MCP Agent Tool Calls ({data.agentActivity.totalToolCalls})
              </p>
              {data.agentActivity.topTools.length === 0 ? (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Connect Codex, Claude, or Cursor to track agent triage &amp; fix velocity.
                </p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {data.agentActivity.topTools.map((t) => (
                    <span
                      key={t.tool}
                      className="rounded-sm border border-border bg-surface-raised px-2 py-0.5 font-mono text-[10.5px] text-foreground"
                    >
                      {t.tool} ({t.calls})
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      ) : (
        /* Lucrative Value-Demonstration Pro Paywall Card for Free Workspaces */
        <section className="relative overflow-hidden rounded-sm border-2 border-lapis/60 bg-card p-6 shadow-[var(--shadow-card)]">
          <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-sm bg-lapis-soft px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-lapis">
                <Crown className="h-3.5 w-3.5" />
                Pro Deep Intelligence · $19/mo flat
              </span>
              <h2 className="text-xl font-bold tracking-tight">
                See which pages break, which requests carry real MRR, and how your changelogs convert
              </h2>
              <p className="text-sm text-muted-foreground">
                You are viewing live 7-day workspace stats on Free. Upgrade to Pro to unlock 365-day retention curves, URL bug heatmaps, paying-customer MRR leaderboards, 90-day release note CTR, and automated subscriber changelog emails.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  onClick={handleUpgrade}
                  disabled={checkoutLoading}
                  className="border border-primary bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  {checkoutLoading ? 'Opening checkout...' : 'Unlock Full Analytics - $19/mo'}
                  <ArrowUpRight className="ml-1.5 h-4 w-4" />
                </Button>
                <Link
                  href="/invites"
                  className="text-xs font-semibold text-lapis hover:underline"
                >
                  Or invite 5 builders to unlock 1 month of Pro free -&gt;
                </Link>
              </div>
            </div>

            {/* Tangible visual preview of what Pro unlocks */}
            <div className="space-y-2.5 rounded-sm border border-border bg-surface-raised/80 p-4">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                PREVIEW · UNLOCKED WITH PRO
              </p>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between rounded-sm border border-border/80 bg-card px-3 py-2">
                  <span className="font-mono text-[11px]">app.yoursite.com/checkout</span>
                  <span className="font-mono text-[11px] font-semibold text-rose-600">14 bugs · $1,840 MRR</span>
                </div>
                <div className="flex items-center justify-between rounded-sm border border-border/80 bg-card px-3 py-2">
                  <span className="font-mono text-[11px]">SSO + SAML Team Login</span>
                  <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">$3,200/mo · 29 votes</span>
                </div>
                <div className="flex items-center justify-between rounded-sm border border-border/80 bg-card px-3 py-2">
                  <span className="font-mono text-[11px]">Release v2.4 What&apos;s New CTR</span>
                  <span className="font-mono text-[11px] font-semibold text-lapis">1,420 views · 18.4% CTR</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
