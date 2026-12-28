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
  Smartphone,
  Smile,
  Sparkles,
  Terminal,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { FeedbacksMascot } from '@/components/feedbacks-mascot'
import { PageHeader } from '@/components/ui/workspace-shell'
import { toast } from '@/hooks/use-toast'
import {
  buildAgentFixPacket,
  extractCustomFields,
  extractMobileContext,
  formatMrr,
} from '@/lib/signals-engine'
import { publishConsoleTriageSelection } from '@/lib/console-context-bridge'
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
  open: { label: 'Open', className: 'border-border bg-surface-raised text-foreground' },
  planned: { label: 'Planned', className: 'border-border bg-flamingo/35 text-ink dark:text-foreground' },
  in_progress: { label: 'In progress', className: 'border-amber-600 bg-amber-500/15 text-amber-800 dark:text-amber-300' },
  shipped: { label: 'Shipped', className: 'border-live bg-live/15 text-live' },
  closed: { label: 'Closed', className: 'border-border/50 bg-muted text-muted-foreground' },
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
  const [linkingId, setLinkingId] = React.useState<string | null>(null)
  const [issueProvider, setIssueProvider] = React.useState<'github' | 'linear'>('github')
  const [issueIdInput, setIssueIdInput] = React.useState('')
  const [issueUrlInput, setIssueUrlInput] = React.useState('')
  const [savingLink, setSavingLink] = React.useState(false)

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

  const handleLinkExternalIssue = async (signal: EnrichedSignal) => {
    if (signal.id.startsWith('live-')) {
      toast({
        title: 'Synthesize first',
        description: 'Click "Re-cluster signals" to persist this cluster before linking a GitHub or Linear issue.',
      })
      return
    }
    const cleanId = issueIdInput.trim()
    const cleanUrl = issueUrlInput.trim()
    if (!cleanId && !cleanUrl) {
      toast({ title: 'Issue required', description: 'Enter an issue ID (e.g. ENG-42 or org/repo#184) or URL.', variant: 'destructive' })
      return
    }
    setSavingLink(true)
    try {
      const res = await fetch(`/api/projects/${projectId}/signals`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signal_id: signal.id,
          external_issue_provider: issueProvider,
          external_issue_id: cleanId || null,
          external_issue_url: cleanUrl || null,
        }),
      })
      if (!res.ok) throw new Error('Failed to link external issue')
      setLinkingId(null)
      setIssueIdInput('')
      setIssueUrlInput('')
      await loadSignals()
      toast({
        title: 'Two-way issue linked',
        description: `Closing this ${issueProvider === 'github' ? 'GitHub' : 'Linear'} issue will automatically mark this signal shipped and draft a release note.`,
      })
    } catch (err) {
      toast({
        title: 'Could not link issue',
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'destructive',
      })
    } finally {
      setSavingLink(false)
    }
  }

  const filtered = filterCategory === 'all'
    ? signals
    : signals.filter((s) => s.category === filterCategory)

  const activeSignalForRail = React.useMemo(
    () => filtered.find((s) => s.id === expandedId) || filtered[0] || null,
    [expandedId, filtered],
  )

  React.useEffect(() => {
    if (!activeSignalForRail) {
      publishConsoleTriageSelection(null)
      return
    }
    const errorCount = activeSignalForRail.linked_items.reduce(
      (sum, f) => sum + (f.telemetry?.consoleErrors?.length || 0) + (f.telemetry?.failedRequests?.length || 0),
      0,
    )
    const firstMobile = activeSignalForRail.linked_items
      .map((item) => extractMobileContext(item.metadata))
      .find((m) => Boolean(m))
    const customFieldCount = activeSignalForRail.linked_items.reduce((sum, item) => {
      const cf = extractCustomFields(item.metadata)
      return sum + (cf ? Object.keys(cf).length : 0)
    }, 0)
    const spec =
      activeSignalForRail.fix_spec_markdown ||
      buildAgentFixPacket({
        projectName,
        signal: activeSignalForRail,
        items: activeSignalForRail.linked_items,
      }).markdownSpec

    publishConsoleTriageSelection({
      source: 'signal',
      id: activeSignalForRail.id,
      title: activeSignalForRail.title,
      category: activeSignalForRail.category,
      status: activeSignalForRail.status,
      mrrCents: activeSignalForRail.total_mrr_cents || 0,
      errorCount,
      mobileSummary: firstMobile
        ? [firstMobile.platform?.toUpperCase(), firstMobile.device].filter(Boolean).join(' · ')
        : null,
      customFieldCount,
      reportCount: activeSignalForRail.feedback_count,
      voteCount: activeSignalForRail.vote_count,
      fixSpecMarkdown: spec,
    })
  }, [activeSignalForRail, projectName])

  React.useEffect(() => () => publishConsoleTriageSelection(null), [])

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
      <div className="grid border-l-[1.2px] border-t-[1.2px] border-border bg-card sm:grid-cols-2 lg:grid-cols-4">
        <div className="border-b-[1.2px] border-r-[1.2px] border-border p-4">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Active signals</p>
          <p className="mt-1.5 font-display text-3xl font-bold tracking-[-0.03em] tabular-nums">{metrics.totalSignals}</p>
        </div>
        <div className="border-b-[1.2px] border-r-[1.2px] border-border p-4">
          <p className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            <DollarSign className="h-3.5 w-3.5 text-live" />
            MRR represented
          </p>
          <p className="mt-1.5 font-display text-3xl font-bold tracking-[-0.03em] tabular-nums text-live">
            {formatMrr(metrics.totalMrrCents)}
            <span className="ml-1 font-mono text-xs font-normal text-muted-foreground">/mo</span>
          </p>
        </div>
        <div className="border-b-[1.2px] border-r-[1.2px] border-border p-4">
          <p className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
            Open bug clusters
          </p>
          <p className="mt-1.5 font-display text-3xl font-bold tracking-[-0.03em] tabular-nums">{metrics.highPriorityBugs}</p>
        </div>
        <div className="border-b-[1.2px] border-r-[1.2px] border-border p-4">
          <p className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            <Rocket className="h-3.5 w-3.5 text-foreground" />
            Closed-loop shipped
          </p>
          <p className="mt-1.5 font-display text-3xl font-bold tracking-[-0.03em] tabular-nums">{metrics.shippedCount}</p>
        </div>
      </div>

      {/* Category filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex border border-border bg-card">
          {(['all', 'bug', 'idea', 'question', 'praise'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              className={`border-r border-border px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] last:border-r-0 transition-colors ${
                filterCategory === cat
                  ? 'bg-flamingo text-ink'
                  : 'text-muted-foreground hover:bg-surface-raised hover:text-foreground'
              }`}
            >
              {cat === 'all' ? `All (${signals.length})` : cat}
            </button>
          ))}
        </div>
        <p className="font-mono text-[11px] text-muted-foreground">
          Impact = Volume x MRR x Priority x Recency
        </p>
      </div>

      {/* Signals list */}
      {loading ? (
        <div className="border border-border bg-card px-6 py-12 text-center font-mono text-xs uppercase tracking-[0.08em] text-muted-foreground">
          Analyzing project signals…
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <FeedbacksMascot
              mood="thinking"
              hoverMood="wow"
              interactive
              size={72}
              label="Thinking mascot waiting for signals"
            />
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
        <div className="v3-os-window overflow-hidden">
          <div className="v3-os-titlebar">
            <span>MRR_SIGNALS // {projectName}</span>
            <span className="text-paper/80">{filtered.length} CLUSTERS</span>
          </div>
          <div className="divide-y divide-border/30 bg-card">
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
                      className="mt-0.5 border border-transparent p-1 text-muted-foreground hover:border-border hover:bg-surface-raised hover:text-foreground"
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
                  <div className="border-t border-border/30 bg-surface-raised/60 px-5 py-4 pl-12 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border border-border/50 bg-card px-3.5 py-2.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                          Two-way issue sync:
                        </span>
                        {signal.external_issue_url || signal.external_issue_id ? (
                          <a
                            href={signal.external_issue_url || '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-foreground underline underline-offset-2"
                          >
                            [{signal.external_issue_provider?.toUpperCase() || 'ISSUE'}] {signal.external_issue_id || signal.external_issue_url}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-muted-foreground">Not linked to GitHub or Linear yet</span>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-[11px]"
                        onClick={() => {
                          if (linkingId === signal.id) {
                            setLinkingId(null)
                          } else {
                            setLinkingId(signal.id)
                            setIssueProvider(signal.external_issue_provider || 'github')
                            setIssueIdInput(signal.external_issue_id || '')
                            setIssueUrlInput(signal.external_issue_url || '')
                          }
                        }}
                      >
                        {linkingId === signal.id ? 'Cancel' : signal.external_issue_id ? 'Update link' : 'Link GitHub / Linear'}
                      </Button>
                    </div>

                    {linkingId === signal.id && (
                      <div className="grid gap-2 border border-border bg-card p-3 sm:grid-cols-[120px_1fr_1fr_auto]">
                        <select
                          aria-label="Issue tracker provider"
                          value={issueProvider}
                          onChange={(e) => setIssueProvider(e.target.value as 'github' | 'linear')}
                          className="h-8 border border-border bg-background px-2 font-mono text-xs"
                        >
                          <option value="github">GitHub</option>
                          <option value="linear">Linear</option>
                        </select>
                        <input
                          type="text"
                          value={issueIdInput}
                          onChange={(e) => setIssueIdInput(e.target.value)}
                          placeholder={issueProvider === 'github' ? 'org/repo#184' : 'ENG-42'}
                          className="h-8 border border-border bg-background px-2.5 font-mono text-xs"
                        />
                        <input
                          type="url"
                          value={issueUrlInput}
                          onChange={(e) => setIssueUrlInput(e.target.value)}
                          placeholder="https://github.com/..."
                          className="h-8 border border-border bg-background px-2.5 font-mono text-xs"
                        />
                        <Button
                          type="button"
                          size="sm"
                          className="h-8 text-xs"
                          disabled={savingLink}
                          onClick={() => void handleLinkExternalIssue(signal)}
                        >
                          {savingLink ? 'Saving...' : 'Save link'}
                        </Button>
                      </div>
                    )}

                    <div className="space-y-2">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                        Linked user reports ({signal.linked_items.length})
                      </p>
                      <div className="space-y-2">
                        {signal.linked_items.map((item) => {
                          const itemMobile = extractMobileContext(item.metadata)
                          return (
                          <div
                            key={item.id}
                            className="flex flex-col gap-1.5 border border-border/50 bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-xs text-foreground">{item.message}</p>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                                {item.customer_company && <span className="font-medium text-foreground">{item.customer_company}</span>}
                                {item.customer_plan && <Badge variant="outline" className="text-[10px]">{item.customer_plan}</Badge>}
                                {(item.customer_mrr_cents || 0) > 0 && (
                                  <span className="font-medium text-live">
                                    {formatMrr(item.customer_mrr_cents)}/mo
                                  </span>
                                )}
                                {itemMobile && (
                                  <Badge variant="outline" className="gap-1 text-[10px] text-lapis">
                                    <Smartphone className="h-2.5 w-2.5" />
                                    {[itemMobile.platform?.toUpperCase(), itemMobile.device].filter(Boolean).join(' · ')}
                                  </Badge>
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
                          )
                        })}
                      </div>
                    </div>

                    {signal.fix_spec_markdown && (
                      <details className="border border-border bg-card">
                        <summary className="cursor-pointer px-3.5 py-2.5 text-xs font-semibold text-foreground">
                          Preview executable Agent Fix Spec (Claude Code / Cursor / Codex)
                        </summary>
                        <pre className="max-h-72 overflow-auto border-t border-border/40 bg-surface-raised p-3.5 font-mono text-[11px] leading-5">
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
        </div>
      )}
    </div>
  )
}
