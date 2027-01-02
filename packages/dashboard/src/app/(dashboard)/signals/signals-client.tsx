'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  Bot,
  Bug,
  Check,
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
import { CustomSelect } from '@/components/ui/custom-select'
import { Input } from '@/components/ui/input'
import { AsciiEmptyArt } from '@/components/ui/ascii-art'
import { RightDrawer } from '@/components/ui/right-drawer'
import { PageHeader } from '@/components/ui/workspace-shell'
import { InfoTip } from '@/components/ui/info-tip'
import { SendTestFeedbackButton } from '@/components/send-test-feedback-button'
import { toast } from '@/hooks/use-toast'
import {
  buildAgentFixPacket,
  extractCustomFields,
  extractMobileContext,
  formatMrr,
} from '@/lib/signals-engine'
import { useRouter } from 'next/navigation'
import { publishConsoleTriageSelection, setPendingChangelogDraft } from '@/lib/console-context-bridge'
import { formatRelativeTime } from '@/lib/utils'
import type { ProjectSignalsResponse } from '@/lib/signals-loader'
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
  shipped: { label: 'Shipped', className: 'border-live bg-live/15 text-emerald-700 dark:text-live' },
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

export function SignalsClient({
  projectId,
  projectName,
  initialData = null,
}: {
  projectId: string
  projectName: string
  initialData?: ProjectSignalsResponse | null
}) {
  const router = useRouter()
  const [signals, setSignals] = React.useState<EnrichedSignal[]>(() => initialData?.signals || [])
  const [metrics, setMetrics] = React.useState<SignalMetrics>(() => initialData?.metrics || {
    totalSignals: 0,
    totalMrrCents: 0,
    highPriorityBugs: 0,
    shippedCount: 0,
  })
  const [loading, setLoading] = React.useState(() => !initialData)
  const [synthesizing, setSynthesizing] = React.useState(false)
  const [aiEnabled, setAiEnabled] = React.useState(() => Boolean(initialData?.ai_enabled))
  const [filterCategory, setFilterCategory] = React.useState<string>('all')
  const [selectedSignalId, setSelectedSignalId] = React.useState<string | null>(null)
  const [activeSignalId, setActiveSignalId] = React.useState<string | null>(() => initialData?.signals?.[0]?.id || null)
  const [copiedId, setCopiedId] = React.useState<string | null>(null)
  const [shippingId, setShippingId] = React.useState<string | null>(null)
  const [linkingId, setLinkingId] = React.useState<string | null>(null)
  const [issueProvider, setIssueProvider] = React.useState<'github' | 'linear' | 'jira'>('github')
  const [issueIdInput, setIssueIdInput] = React.useState('')
  const [issueUrlInput, setIssueUrlInput] = React.useState('')
  const [savingLink, setSavingLink] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const loadAbortRef = React.useRef<AbortController | null>(null)
  const loadSeqRef = React.useRef(0)
  const initialProjectIdRef = React.useRef(initialData ? projectId : null)

  const loadSignals = React.useCallback(async () => {
    loadAbortRef.current?.abort()
    const controller = new AbortController()
    loadAbortRef.current = controller
    const seq = ++loadSeqRef.current
    setLoading(true)
    setLoadError(null)
    try {
      const res = await fetch(`/api/projects/${projectId}/signals`, { signal: controller.signal })
      if (seq !== loadSeqRef.current) return
      if (!res.ok) {
        const errBody = await res.json().catch(() => null) as { error?: string } | null
        setLoadError(errBody?.error || 'Could not load signals right now.')
        return
      }
      const data = await res.json()
      if (seq !== loadSeqRef.current) return
      setSignals(Array.isArray(data.signals) ? data.signals : [])
      if (data.metrics) setMetrics(data.metrics)
      setAiEnabled(Boolean(data.ai_enabled))
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      if (seq === loadSeqRef.current) {
        setLoadError('Network error while loading signals.')
      }
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false)
      }
    }
  }, [projectId])

  React.useEffect(() => {
    if (initialProjectIdRef.current === projectId) {
      initialProjectIdRef.current = null
      return
    }
    void loadSignals()
    return () => {
      loadAbortRef.current?.abort()
    }
  }, [loadSignals, projectId])

  const handleSynthesize = async () => {
    setSynthesizing(true)
    try {
      const res = await fetch(`/api/projects/${projectId}/signals`, { method: 'POST' })
      if (!res.ok) throw new Error('Failed to cluster signals')
      await loadSignals()
      toast({
        title: 'Signals synthesized',
        description: aiEnabled
          ? 'Feedbacks were clustered and ranked by revenue impact using AI.'
          : 'Feedbacks were clustered and ranked by revenue impact.',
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

  const handleCopyFixSpec = React.useCallback(async (signal: EnrichedSignal) => {
    const spec = signal.fix_spec_markdown
    if (!spec) return
    try {
      await navigator.clipboard.writeText(spec)
      setCopiedId(signal.id)
      setTimeout(() => setCopiedId((curr) => (curr === signal.id ? null : curr)), 2000)
      toast({
        title: 'Agent Fix Spec copied',
        description: 'Paste directly into Claude Code, ChatGPT, Antigravity, or Cursor.',
      })
    } catch {
      toast({
        title: 'Copy failed',
        description: 'Clipboard permission was denied by the browser.',
        variant: 'destructive',
      })
    }
  }, [])

  const handleShipAndCloseLoop = React.useCallback(async (signal: EnrichedSignal) => {
    if (shippingId) return
    const previousSignals = signals
    const previousMetrics = metrics
    setShippingId(signal.id)
    setSignals((curr) => curr.map((item) => (item.id === signal.id ? { ...item, status: 'shipped' } : item)))
    setMetrics((curr) => ({
      ...curr,
      shippedCount: signal.status === 'shipped' ? curr.shippedCount : curr.shippedCount + 1,
      highPriorityBugs:
        signal.category === 'bug' && signal.status !== 'shipped' && signal.status !== 'closed'
          ? Math.max(0, curr.highPriorityBugs - 1)
          : curr.highPriorityBugs,
    }))
    try {
      const res = await fetch(`/api/projects/${projectId}/signals`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signal_id: signal.id,
          title: signal.title,
          status: 'shipped',
          draft_release_note: true,
          feedback_ids: signal.linked_items.map((f) => f.id),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to ship signal')
      if (data.drafted_release_note_id) {
        toast({
          title: 'Loop closed - marked Shipped',
          description: 'Opening the drafted release note so you can review & publish it.',
        })
        router.push(`/projects/${encodeURIComponent(projectId)}/release-notes/${encodeURIComponent(String(data.drafted_release_note_id))}`)
      } else {
        setPendingChangelogDraft({
          title: `Shipped: ${signal.title.slice(0, 80)}`,
          summary: signal.summary || `Resolved "${signal.title}" reported by ${signal.feedback_count} ${signal.feedback_count === 1 ? 'user' : 'users'}.`,
          highlights: [signal.title.slice(0, 110)],
          sourceFeedbackIds: signal.linked_items.map((f) => f.id),
        })
        toast({
          title: 'Loop closed - marked Shipped',
          description: 'Linked feedbacks closed. Opening a pre-filled changelog draft.',
        })
        router.push(`/projects/${encodeURIComponent(projectId)}/release-notes/new`)
      }
    } catch (err) {
      setSignals(previousSignals)
      setMetrics(previousMetrics)
      toast({
        title: 'Could not mark shipped',
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'destructive',
      })
    } finally {
      setShippingId(null)
    }
  }, [metrics, projectId, router, shippingId, signals])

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
        description: `Closing this ${issueProvider === 'github' ? 'GitHub' : issueProvider === 'linear' ? 'Linear' : 'Jira'} issue will automatically mark this signal shipped and draft a release note.`,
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

  const [filterStatus, setFilterStatus] = React.useState<'active' | 'shipped' | 'all'>('all')
  const [searchQuery, setSearchQuery] = React.useState('')

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return signals.filter((s) => {
      if (filterCategory !== 'all' && s.category !== filterCategory) return false
      if (filterStatus === 'active' && (s.status === 'shipped' || s.status === 'closed')) return false
      if (filterStatus === 'shipped' && s.status !== 'shipped') return false
      if (q) {
        const hay = `${s.title || ''} ${s.summary || ''} ${(s.keywords || []).join(' ')}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [filterCategory, filterStatus, searchQuery, signals])

  const inspectedSignal = React.useMemo(
    () => signals.find((s) => s.id === selectedSignalId) || null,
    [selectedSignalId, signals],
  )

  const activeSignal = React.useMemo(
    () => inspectedSignal || filtered.find((s) => s.id === activeSignalId) || filtered[0] || null,
    [activeSignalId, filtered, inspectedSignal],
  )

  React.useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (
        (event.key === 'Enter' || event.key === ' ')
        && target?.closest('button, a, summary, [role="button"], [role="menuitem"]')
      ) {
        return
      }
      if (
        document.querySelector(
          '[role="dialog"][aria-modal="true"]:not([data-copilot-drawer="true"]):not([data-triage-drawer="true"])',
        )
      ) {
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if ((event.key === 'j' || event.key === 'k') && filtered.length > 0) {
        event.preventDefault()
        const currIdx = filtered.findIndex((s) => s.id === (inspectedSignal?.id || activeSignalId))
        const nextIdx = event.key === 'j'
          ? Math.min(filtered.length - 1, currIdx < 0 ? 0 : currIdx + 1)
          : Math.max(0, currIdx < 0 ? filtered.length - 1 : currIdx - 1)
        const nextId = filtered[nextIdx].id
        setActiveSignalId(nextId)
        if (inspectedSignal) setSelectedSignalId(nextId)
        requestAnimationFrame(() => {
          document.querySelector(`[data-signal-row-id="${nextId}"]`)?.scrollIntoView({ block: 'nearest' })
        })
        return
      }
      if (event.key === 'Enter' && activeSignal && !inspectedSignal) {
        event.preventDefault()
        setSelectedSignalId(activeSignal.id)
        return
      }
      if (event.key === 'c' && activeSignal) {
        event.preventDefault()
        void handleCopyFixSpec(activeSignal)
        return
      }
      if (event.key === 's' && activeSignal && activeSignal.status !== 'shipped') {
        event.preventDefault()
        void handleShipAndCloseLoop(activeSignal)
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [activeSignal, activeSignalId, filtered, handleCopyFixSpec, handleShipAndCloseLoop, inspectedSignal])

  const activeSignalForRail = React.useMemo(
    () => inspectedSignal || filtered[0] || null,
    [filtered, inspectedSignal],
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
        meta={
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
            <span>Pass Feedbacks.identify(&#123; mrr &#125;) to rank clusters by revenue impact</span>
            <InfoTip
              label="Explain Product Signals"
              title="Revenue-weighted bug & feature clusters"
              description="Signals groups duplicate reports together, adds up customer MRR + votes + console/network errors, and generates a 1-click Agent Fix Spec for Claude Code, Codex App, Cursor, or Antigravity."
              useCase="Link a signal to GitHub or Linear: when the PR closes the issue, feedbacks.dev marks the signal Shipped, emails watchers, and drafts a release note."
              agentPrompt="List my top 3 open Signals by impact score and generate a root-cause fix plan for #1."
            />
          </span>
        }
        action={
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link href={`/projects/${encodeURIComponent(projectId)}/api`}>
                <Bot className="h-3.5 w-3.5" />
                MCP Hub
              </Link>
            </Button>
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
            <DollarSign className="h-3.5 w-3.5 text-emerald-700 dark:text-live" />
            MRR represented
          </p>
          <p className="mt-1.5 font-display text-3xl font-bold tracking-[-0.03em] tabular-nums text-emerald-700 dark:text-live">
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

      {/* Category, status & search filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap border border-border bg-card">
            {(['all', 'bug', 'idea', 'question', 'praise'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={filterCategory === cat}
                onClick={() => setFilterCategory(cat)}
                className={`cursor-pointer border-r border-border px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] last:border-r-0 transition-colors ${
                  filterCategory === cat
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-surface-raised hover:text-foreground'
                }`}
              >
                {cat === 'all' ? `All (${signals.length})` : cat}
              </button>
            ))}
          </div>
          <div className="inline-flex border border-border bg-card">
            {(
              [
                ['all', 'All statuses'],
                ['active', 'Open'],
                ['shipped', 'Shipped'],
              ] as const
            ).map(([st, label]) => (
              <button
                key={st}
                type="button"
                aria-pressed={filterStatus === st}
                onClick={() => setFilterStatus(st)}
                className={`cursor-pointer border-r border-border px-2.5 py-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] last:border-r-0 transition-colors ${
                  filterStatus === st
                    ? 'bg-surface-selected text-foreground'
                    : 'text-muted-foreground hover:bg-surface-raised hover:text-foreground'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <Input
            type="search"
            aria-label="Filter signals"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter signals..."
            className="h-8 w-44 text-xs sm:w-52"
          />
        </div>
        <p className="font-mono text-[11px] text-muted-foreground">
          Impact = Volume x MRR x Priority x Recency
        </p>
      </div>

      {/* Signals list */}
      {loadError ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-sm font-semibold text-destructive">{loadError}</p>
            <Button size="sm" variant="outline" onClick={() => void loadSignals()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : loading ? (
        <div role="status" aria-label="Loading signals" className="divide-y divide-border border border-border bg-card">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="skeleton h-4 w-4 rounded-sm" />
                  <div className="skeleton h-4 w-56 max-w-[65%]" />
                  <div className="skeleton h-4 w-14" />
                </div>
                <div className="skeleton h-3 w-3/4" />
                <div className="flex items-center gap-3">
                  <div className="skeleton h-3 w-16" />
                  <div className="skeleton h-3 w-14" />
                  <div className="skeleton h-3 w-20" />
                </div>
              </div>
              <div className="flex gap-2">
                <div className="skeleton h-8 w-24" />
                <div className="skeleton h-8 w-20" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 && signals.length > 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center border border-border bg-surface-raised">
              <Sparkles className="h-5 w-5 text-muted-foreground" />
            </span>
            <div>
              <p className="text-sm font-semibold">No matching signals</p>
              <p className="mt-1 text-xs text-muted-foreground">
                There are {signals.length} signal{signals.length === 1 ? '' : 's'} outside your current filters.
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setFilterCategory('all')
                setFilterStatus('all')
                setSearchQuery('')
              }}
            >
              Show all signals
            </Button>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
            <AsciiEmptyArt variant="signals" />
            <div>
              <p className="text-sm font-semibold">No signals in this view yet</p>
              <p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">
                Send a 1-click test telemetry report (sample HTTP 504 bug + $2,400/mo Acme Corp MRR) to see MRR ranking and copy an Agent Fix Spec right now, or connect your widget and <code className="font-mono">identify()</code>.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <SendTestFeedbackButton projectId={projectId} variant="default" onCreated={() => void loadSignals()} />
              <Button asChild size="sm" variant="outline">
                <Link href={`/projects/${encodeURIComponent(projectId)}/install`}>
                  View widget &amp; identify() snippet
                </Link>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <Link href={`/feedback?projectId=${encodeURIComponent(projectId)}`}>
                  Open Inbox
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-hidden border border-border bg-card shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-raised/70 px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
            <span className="min-w-0 truncate">MRR-ranked signals · {projectName}</span>
            <span className="shrink-0 tabular-nums text-foreground">{`${filtered.length} ${filtered.length === 1 ? 'cluster' : 'clusters'}`}</span>
          </div>
          <div className="divide-y divide-border bg-card">
          {filtered.map((signal) => {
            const isInspected = selectedSignalId === signal.id
            const isActive = activeSignalId === signal.id
            const statusMeta = STATUS_BADGE[signal.status] || STATUS_BADGE.open
            const errorCount = signal.linked_items.reduce(
              (sum, f) => sum + (f.telemetry?.consoleErrors?.length || 0) + (f.telemetry?.failedRequests?.length || 0),
              0,
            )

            return (
              <div
                key={signal.id}
                data-signal-row-id={signal.id}
                onClick={() => {
                  setActiveSignalId(signal.id)
                  setSelectedSignalId(signal.id)
                }}
                className={`group cursor-pointer border-l-[3px] transition-colors active:bg-lapis-soft/60 ${isInspected ? 'border-l-lapis bg-lapis-soft/45' : isActive ? 'border-l-lapis/60 bg-surface-raised/50' : 'border-l-transparent hover:border-l-lapis/40 hover:bg-lapis-soft/20'}`}
              >
                <div className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CategoryIcon category={signal.category} />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedSignalId(signal.id)
                          }}
                          className="text-left text-sm font-semibold text-foreground hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-transparent focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {signal.title}
                        </button>
                        <Badge variant="outline" className={`text-[10px] ${statusMeta.className}`}>
                          {statusMeta.label}
                        </Badge>
                        {errorCount > 0 && (
                          <Badge variant="outline" className="gap-1 border-rose-500/30 bg-rose-500/10 text-[10px] text-rose-600 dark:text-rose-400">
                            <Terminal className="h-2.5 w-2.5" />
                            {`${errorCount} telemetry trace${errorCount === 1 ? '' : 's'}`}
                          </Badge>
                        )}
                        {(signal.external_issue_id || signal.external_issue_url) && (
                          <Badge variant="outline" className="font-mono text-[10px]">
                            {signal.external_issue_provider?.toUpperCase() || 'ISSUE'}: {signal.external_issue_id || 'Linked'}
                          </Badge>
                        )}
                      </div>
                      {signal.summary && (
                        <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{signal.summary}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] tabular-nums text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          {`Impact ${Math.round(signal.impact_score)}`}
                        </span>
                        <span>{`${signal.feedback_count} report${signal.feedback_count === 1 ? '' : 's'}`}</span>
                        <span>{`${signal.vote_count} vote${signal.vote_count === 1 ? '' : 's'}`}</span>
                        {signal.total_mrr_cents > 0 && (
                          <span className="font-semibold text-emerald-700 dark:text-live">
                            {formatMrr(signal.total_mrr_cents)}/mo MRR
                          </span>
                        )}
                        <span suppressHydrationWarning>{`Updated ${formatRelativeTime(signal.updated_at)}`}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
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
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setSelectedSignalId(signal.id)}
                      className="h-8 gap-1 text-xs text-lapis hover:bg-lapis-soft hover:text-lapis"
                    >
                      Inspect
                      <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Button>
                  </div>
                </div>
              </div>
            )
          })}
          </div>
        </div>
      )}

      {/* Supabase/Linear-Style Right Signal Inspector & Issue Sync Drawer */}
      <RightDrawer
        open={Boolean(inspectedSignal)}
        onClose={() => {
          setSelectedSignalId(null)
          setLinkingId(null)
        }}
        size="lg"
        eyebrow={inspectedSignal ? `SIGNAL // ${inspectedSignal.category.toUpperCase()}` : 'SIGNAL'}
        title={inspectedSignal?.title || 'Signal inspector'}
        description={inspectedSignal?.summary || undefined}
        footer={inspectedSignal ? (
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="shrink-0 whitespace-nowrap font-mono text-[11px] tabular-nums text-muted-foreground">
              Impact {Math.round(inspectedSignal.impact_score)} · {formatMrr(inspectedSignal.total_mrr_cents)}/mo
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleCopyFixSpec(inspectedSignal)}
                className="h-8 gap-1.5 text-xs"
              >
                {copiedId === inspectedSignal.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied spec
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Agent Fix Spec
                  </>
                )}
              </Button>
              {inspectedSignal.status !== 'shipped' && (
                <Button
                  size="sm"
                  disabled={shippingId === inspectedSignal.id}
                  onClick={() => void handleShipAndCloseLoop(inspectedSignal)}
                  className="h-8 gap-1.5 text-xs"
                >
                  {shippingId === inspectedSignal.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Rocket className="h-3.5 w-3.5" />
                  )}
                  Ship &amp; Draft Note
                </Button>
              )}
            </div>
          </div>
        ) : undefined}
      >
        {inspectedSignal ? (
          <div className="space-y-5">
            {/* Signal Stats Row */}
            <div className="grid grid-cols-3 divide-x border border-border bg-surface-raised/60">
              <div className="px-3.5 py-2.5">
                <p className="font-mono text-[10px] uppercase text-muted-foreground">MRR Impact</p>
                <p className="mt-0.5 font-display text-lg font-semibold tabular-nums text-emerald-700 dark:text-live">
                  {formatMrr(inspectedSignal.total_mrr_cents)}/mo
                </p>
              </div>
              <div className="px-3.5 py-2.5">
                <p className="font-mono text-[10px] uppercase text-muted-foreground">Reports</p>
                <p className="mt-0.5 font-display text-lg font-semibold tabular-nums text-foreground">
                  {inspectedSignal.feedback_count}
                </p>
              </div>
              <div className="px-3.5 py-2.5">
                <p className="font-mono text-[10px] uppercase text-muted-foreground">Votes</p>
                <p className="mt-0.5 font-display text-lg font-semibold tabular-nums text-foreground">
                  {inspectedSignal.vote_count}
                </p>
              </div>
            </div>

            {/* 1-Click Agent Prompt Presets (Claude Code / Cursor / Antigravity) */}
            <div className="flex flex-wrap gap-2 border border-border bg-card p-3">
              <Button
                type="button"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={async () => {
                  const spec = inspectedSignal.fix_spec_markdown || buildAgentFixPacket({ projectName, signal: inspectedSignal, items: inspectedSignal.linked_items }).markdownSpec
                  const prompt = `Use feedbacks-dev MCP tool get_agent_fix_packet (signal_id: "${inspectedSignal.id}") or follow the inline telemetry packet below to investigate and fix "${inspectedSignal.title}" (${formatMrr(inspectedSignal.total_mrr_cents)}/mo MRR impact).\n\nWhen the fix is ready, tell me so we can mark it Shipped and draft a What's New release note.\n\n${spec}`
                  await navigator.clipboard.writeText(prompt)
                  toast({ title: 'Claude Code prompt copied', description: 'Paste straight into Claude Code terminal.' })
                }}
              >
                <Terminal className="h-3.5 w-3.5" />
                Copy Claude Code Prompt
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 text-xs"
                onClick={async () => {
                  const spec = inspectedSignal.fix_spec_markdown || buildAgentFixPacket({ projectName, signal: inspectedSignal, items: inspectedSignal.linked_items }).markdownSpec
                  await navigator.clipboard.writeText(spec)
                  toast({ title: 'Cursor / Antigravity prompt copied', description: 'Paste into Composer or Agent chat.' })
                }}
              >
                <Bot className="h-3.5 w-3.5" />
                Copy Cursor / Antigravity
              </Button>
            </div>

            {/* Two-Way GitHub / Linear / Jira Issue Sync */}
            <div className="space-y-3 border border-border bg-surface-raised/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Two-way issue sync
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-[11px]"
                  onClick={() => {
                    if (linkingId === inspectedSignal.id) {
                      setLinkingId(null)
                    } else {
                      setLinkingId(inspectedSignal.id)
                      setIssueProvider(inspectedSignal.external_issue_provider || 'github')
                      setIssueIdInput(inspectedSignal.external_issue_id || '')
                      setIssueUrlInput(inspectedSignal.external_issue_url || '')
                    }
                  }}
                >
                  {linkingId === inspectedSignal.id ? 'Cancel' : inspectedSignal.external_issue_id ? 'Update link' : 'Link GitHub / Linear / Jira'}
                </Button>
              </div>
              {inspectedSignal.external_issue_url && /^https?:\/\//i.test(inspectedSignal.external_issue_url) ? (
                <a
                  href={inspectedSignal.external_issue_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-foreground underline underline-offset-2 hover:text-lapis"
                >
                  [{inspectedSignal.external_issue_provider?.toUpperCase() || 'ISSUE'}] {inspectedSignal.external_issue_id || inspectedSignal.external_issue_url}
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : inspectedSignal.external_issue_id ? (
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-foreground">
                  [{inspectedSignal.external_issue_provider?.toUpperCase() || 'ISSUE'}] {inspectedSignal.external_issue_id}
                </span>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Not linked yet. Linking a GitHub or Linear issue auto-ships this signal and drafts a changelog note when closed.
                </p>
              )}
              {linkingId === inspectedSignal.id && (
                <div className="space-y-2.5 border-t border-border pt-3">
                  <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-2">
                    <CustomSelect<'github' | 'linear' | 'jira'>
                      ariaLabel="Issue tracker provider"
                      mono
                      value={issueProvider}
                      onChange={setIssueProvider}
                      options={[
                        { value: 'github', label: 'GitHub' },
                        { value: 'linear', label: 'Linear' },
                        { value: 'jira', label: 'Jira Cloud' },
                      ]}
                    />
                    <div>
                      <label htmlFor="signal-issue-id" className="sr-only">External issue ID</label>
                      <Input
                        id="signal-issue-id"
                        type="text"
                        value={issueIdInput}
                        onChange={(e) => setIssueIdInput(e.target.value)}
                        placeholder={issueProvider === 'github' ? 'org/repo#184' : issueProvider === 'linear' ? 'ENG-42' : 'PROJ-108'}
                        className="h-9 font-mono text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="signal-issue-url" className="sr-only">External issue URL</label>
                    <Input
                      id="signal-issue-url"
                      type="url"
                      value={issueUrlInput}
                      onChange={(e) => setIssueUrlInput(e.target.value)}
                      placeholder="https://github.com/..."
                      className="h-9 w-full font-mono text-xs"
                    />
                  </div>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 text-xs"
                      disabled={savingLink}
                      onClick={() => void handleLinkExternalIssue(inspectedSignal)}
                    >
                      {savingLink ? 'Saving...' : 'Save issue link'}
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Linked User Reports */}
            <div className="space-y-2.5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Linked user reports ({inspectedSignal.linked_items.length})
              </p>
              <div className="space-y-2">
                {inspectedSignal.linked_items.map((item) => {
                  const itemMobile = extractMobileContext(item.metadata)
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-2 border border-border bg-card p-3 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs leading-5 text-foreground">{item.message}</p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          {item.customer_company && <span className="font-medium text-foreground">{item.customer_company}</span>}
                          {item.customer_plan && <Badge variant="outline" className="text-[10px]">{item.customer_plan}</Badge>}
                          {(item.customer_mrr_cents || 0) > 0 && (
                            <span className="font-medium text-emerald-700 dark:text-live">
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
                          <span suppressHydrationWarning>{formatRelativeTime(item.created_at)}</span>
                        </div>
                      </div>
                      <Button asChild variant="ghost" size="sm" className="h-7 shrink-0 gap-1 text-xs">
                        <Link href={`/feedback/${item.id}`}>
                          Open
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </Button>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Executable Agent Fix Spec */}
            {inspectedSignal.fix_spec_markdown && (
              <div className="space-y-2">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Executable Agent Fix Spec
                </p>
                <pre className="max-h-80 overflow-auto border border-border bg-surface-code p-3.5 font-mono text-[11px] leading-5 text-surface-code-foreground whitespace-pre-wrap break-words">
                  {inspectedSignal.fix_spec_markdown}
                </pre>
              </div>
            )}
          </div>
        ) : null}
      </RightDrawer>
    </div>
  )
}
