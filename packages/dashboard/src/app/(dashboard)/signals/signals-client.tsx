'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  Bot,
  Bug,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  DollarSign,
  ExternalLink,
  Lightbulb,
  Loader2,
  MessageSquare,
  Rocket,
  Smile,
  Sparkles,
  Terminal,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/workspace-shell'
import { toast } from '@/hooks/use-toast'
import { formatMrr } from '@/lib/signals-engine'
import { formatRelativeTime } from '@/lib/utils'
import type { Feedback, FeedbackSignal } from '@/lib/types'

type EnrichedSignal = FeedbackSignal & {
  linked_items: Feedback[]
  fix_spec_markdown: string | null
}

type SignalMetrics = {
  totalSignals: number
  totalMrrCents: number
  highPriorityBugs: number
  shippedCount: number
}

const STATUS_BADGE: Record<FeedbackSignal['status'], { label: string; className: string }> = {
  open: { label: 'Open', className: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300' },
  planned: { label: 'Planned', className: 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300' },
  in_progress: { label: 'In progress', className: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300' },
  shipped: { label: 'Shipped', className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' },
  closed: { label: 'Closed', className: 'border-border bg-muted text-muted-foreground' },
}

function CategoryIcon({ category }: { category: FeedbackSignal['category'] }) {
  switch (category) {
    case 'bug':
      return <Bug className="h-4 w-4 text-rose-500" />
    case 'idea':
      return <Lightbulb className="h-4 w-4 text-amber-500" />
    case 'praise':
      return <Smile className="h-4 w-4 text-emerald-500" />
    default:
      return <MessageSquare className="h-4 w-4 text-sky-500" />
  }
}

export function SignalsClient({ projectId, projectName }: { projectId: string; projectName: string }) {
  const [signals, setSignals] = React.useState<EnrichedSignal[]>([])
  const [metrics, setMetrics] = React.useState<SignalMetrics>({
    totalSignals: 0,
    totalMrrCents: 0,
    highPriorityBugs: 0,
    shippedCount: 0,
  })
  const [loading, setLoading] = React.useState(true)
  const [synthesizing, setSynthesizing] = React.useState(false)
  const [aiEnabled, setAiEnabled] = React.useState(false)
  const [filterCategory, setFilterCategory] = React.useState<string>('all')
  const [expandedId, setExpandedId] = React.useState<string | null>(null)
  const [copiedId, setCopiedId] = React.useState<string | null>(null)
  const [shippingId, setShippingId] = React.useState<string | null>(null)

  const loadSignals = React.useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/projects/${projectId}/signals`)
      if (!res.ok) return
      const data = await res.json()
      setSignals(Array.isArray(data.signals) ? data.signals : [])
      if (data.metrics) setMetrics(data.metrics)
      setAiEnabled(Boolean(data.ai_enabled))
    } finally {
      setLoading(false)
    }
  }, [projectId])

  React.useEffect(() => {
    void loadSignals()
  }, [loadSignals])

  const handleSynthesize = async () => {
    setSynthesizing(true)
    try {
      const res = await fetch(`/api/projects/${projectId}/signals`, { method: 'POST' })
      if (!res.ok) throw new Error('Failed to cluster signals')
      await loadSignals()
      toast({
        title: 'Signals synthesized',
        description: aiEnabled
          ? 'Feedback items were clustered and ranked by revenue impact using AI.'
          : 'Feedback items were clustered and ranked by revenue impact.',
      })
    } catch (err) {
      toast({
        title: 'Synthesis failed',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    } finally {
      setSynthesizing(false)
    }
  }

  const handleCopyFixSpec = async (signal: EnrichedSignal) => {
    const spec = signal.fix_spec_markdown
    if (!spec) return
    await navigator.clipboard.writeText(spec)
    setCopiedId(signal.id)
    setTimeout(() => setCopiedId((curr) => (curr === signal.id ? null : curr)), 2000)
    toast({
      title: 'Agent Fix Spec copied',
      description: 'Paste directly into Claude Code, Cursor, Codex, or Devin.',
    })
  }

  const handleShipAndCloseLoop = async (signal: EnrichedSignal) => {
    setShippingId(signal.id)
    try {
      const res = await fetch(`/api/projects/${projectId}/signals`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signal_id: signal.id,
          status: 'shipped',
          draft_release_note: true,
          feedback_ids: signal.linked_items.map((f) => f.id),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to ship signal')
      await loadSignals()
      toast({
        title: 'Loop closed - marked Shipped',
        description: data.drafted_release_note_id
          ? 'Linked feedback closed, public reply posted, and a What’s New release note draft was created.'
          : 'Linked feedback items have been marked closed.',
      })
    } catch (err) {
      toast({
        title: 'Could not mark shipped',
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'destructive',
      })
    } finally {
      setShippingId(null)
    }
  }

  const filtered = filterCategory === 'all'
    ? signals
    : signals.filter((s) => s.category === filterCategory)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={projectName}
        title="Product Signals"
        description="Automatically clustered bugs and requests ranked by customer MRR, vote momentum, and urgency - ready to hand straight to your coding agent."
        action={
          <div className="flex items-center gap-2">
            <Link href={`/projects/${projectId}?tab=api`}>
              <Button variant="outline" size="sm" className="gap-1.5">
                <Bot className="h-3.5 w-3.5" />
                MCP Hub
              </Button>
            </Link>
            <Button size="sm" onClick={() => void handleSynthesize()} disabled={synthesizing} className="gap-1.5">
              {synthesizing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Re-cluster signals
            </Button>
          </div>
        }
      />

      {/* High-signal summary metrics */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Active signals</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{metrics.totalSignals}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <DollarSign className="h-3.5 w-3.5 text-emerald-600" />
              MRR represented
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-emerald-600 dark:text-emerald-400">
              {formatMrr(metrics.totalMrrCents)}
              <span className="ml-1 text-xs font-normal text-muted-foreground">/mo</span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
              Open bug clusters
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{metrics.highPriorityBugs}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <Rocket className="h-3.5 w-3.5 text-primary" />
              Closed-loop shipped
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{metrics.shippedCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Category filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border bg-card p-1">
          {(['all', 'bug', 'idea', 'question', 'praise'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                filterCategory === cat
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {cat === 'all' ? `All (${signals.length})` : cat}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Sorted by Impact Score = Volume × MRR × Priority × Recency
        </p>
      </div>

      {/* Signals list */}
      {loading ? (
        <div className="rounded-lg border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
          Analyzing project signals…
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Sparkles className="h-8 w-8 text-muted-foreground/60" />
            <div>
              <p className="text-sm font-semibold">No signals in this view yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                As feedback arrives via the widget, public board, or Remote MCP chatbots, clusters appear here ranked by customer MRR.
              </p>
            </div>
            <Link href={`/projects/${projectId}?tab=install`}>
              <Button size="sm" variant="outline">View widget & identify() snippet</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="divide-y overflow-hidden rounded-xl border bg-card">
          {filtered.map((signal) => {
            const expanded = expandedId === signal.id
            const statusMeta = STATUS_BADGE[signal.status] || STATUS_BADGE.open
            const errorCount = signal.linked_items.reduce(
              (sum, f) => sum + (f.telemetry?.consoleErrors?.length || 0) + (f.telemetry?.failedRequests?.length || 0),
              0,
            )

            return (
              <div key={signal.id} className="transition-colors hover:bg-muted/20">
                <div className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : signal.id)}
                      className="mt-0.5 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      aria-label={expanded ? 'Collapse signal' : 'Expand signal'}
                    >
                      {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </button>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CategoryIcon category={signal.category} />
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : signal.id)}
                          className="text-left text-sm font-semibold text-foreground hover:underline"
                        >
                          {signal.title}
                        </button>
                        <Badge variant="outline" className={`text-[10px] ${statusMeta.className}`}>
                          {statusMeta.label}
                        </Badge>
                        {errorCount > 0 && (
                          <Badge variant="outline" className="gap-1 border-rose-500/30 bg-rose-500/10 text-[10px] text-rose-600 dark:text-rose-400">
                            <Terminal className="h-2.5 w-2.5" />
                            {errorCount} telemetry trace{errorCount === 1 ? '' : 's'}
                          </Badge>
                        )}
                      </div>
                      {signal.summary && (
                        <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{signal.summary}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          Impact {Math.round(signal.impact_score)}
                        </span>
                        <span>{signal.feedback_count} report{signal.feedback_count === 1 ? '' : 's'}</span>
                        <span>{signal.vote_count} vote{signal.vote_count === 1 ? '' : 's'}</span>
                        {signal.total_mrr_cents > 0 && (
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatMrr(signal.total_mrr_cents)}/mo MRR
                          </span>
                        )}
                        <span>Updated {formatRelativeTime(signal.updated_at)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 pl-8 lg:pl-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void handleCopyFixSpec(signal)}
                      className="h-8 gap-1.5 text-xs"
                    >
                      {copiedId === signal.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          Copied spec
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Agent Fix Spec
                        </>
                      )}
                    </Button>
                    {signal.status !== 'shipped' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={shippingId === signal.id}
                        onClick={() => void handleShipAndCloseLoop(signal)}
                        className="h-8 gap-1.5 text-xs"
                      >
                        {shippingId === signal.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Rocket className="h-3.5 w-3.5" />
                        )}
                        Ship & Draft Note
                      </Button>
                    )}
                  </div>
                </div>

                {expanded && (
                  <div className="border-t bg-muted/25 px-5 py-4 pl-12 space-y-4">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Linked user reports ({signal.linked_items.length})
                      </p>
                      <div className="space-y-2">
                        {signal.linked_items.map((item) => (
                          <div
                            key={item.id}
                            className="flex flex-col gap-1.5 rounded-lg border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-xs text-foreground">{item.message}</p>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                                {item.customer_company && <span className="font-medium text-foreground">{item.customer_company}</span>}
                                {item.customer_plan && <Badge variant="outline" className="text-[10px]">{item.customer_plan}</Badge>}
                                {(item.customer_mrr_cents || 0) > 0 && (
                                  <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                    {formatMrr(item.customer_mrr_cents)}/mo
                                  </span>
                                )}
                                {item.email && <span>{item.email}</span>}
                                <span>{formatRelativeTime(item.created_at)}</span>
                              </div>
                            </div>
                            <Link href={`/feedback/${item.id}`} className="shrink-0">
                              <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs">
                                Open
                                <ExternalLink className="h-3 w-3" />
                              </Button>
                            </Link>
                          </div>
                        ))}
                      </div>
                    </div>

                    {signal.fix_spec_markdown && (
                      <details className="rounded-lg border bg-card">
                        <summary className="cursor-pointer px-3.5 py-2.5 text-xs font-semibold text-foreground">
                          Preview executable Agent Fix Spec (Claude Code / Cursor / Codex)
                        </summary>
                        <pre className="max-h-72 overflow-auto border-t bg-muted/40 p-3.5 font-mono text-[11px] leading-5">
                          {signal.fix_spec_markdown}
                        </pre>
                      </details>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
