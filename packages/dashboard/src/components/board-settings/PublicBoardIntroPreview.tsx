'use client'

import * as React from 'react'
import { ArrowUp, CheckCircle2, Eye, Rocket, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface PublicBoardIntroPreviewProps {
  projectId: string
  projectName: string
  accentColor?: string
  published: boolean
  onPublishNow?: () => void
  publishing?: boolean
}

const DEMO_STATUSES = [
  { label: 'Under Review', tone: 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300' },
  { label: 'Planned', tone: 'border-lapis/40 bg-lapis-soft/75 text-lapis' },
  { label: 'Shipped', tone: 'border-live/45 bg-live/15 text-live' },
] as const

export function PublicBoardIntroPreview({
  projectId,
  projectName,
  accentColor = '#346BCB',
  published,
  onPublishNow,
  publishing = false,
}: PublicBoardIntroPreviewProps) {
  const storageKey = `fb_board_oriented:${projectId}`
  const [open, setOpen] = React.useState(false)
  const [stepIndex, setStepIndex] = React.useState(0)
  const [upvoted, setUpvoted] = React.useState(false)

  React.useEffect(() => {
    try {
      const seen = window.localStorage.getItem(storageKey) === '1'
      setOpen(!seen)
    } catch {
      setOpen(true)
    }
  }, [storageKey])

  React.useEffect(() => {
    if (!open) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return
    const timer = window.setInterval(() => {
      setStepIndex((prev) => (prev + 1) % DEMO_STATUSES.length)
      setUpvoted((prev) => !prev)
    }, 2200)
    return () => window.clearInterval(timer)
  }, [open])

  const dismiss = () => {
    setOpen(false)
    try {
      window.localStorage.setItem(storageKey, '1')
    } catch {
      // Storage unavailable.
    }
  }

  const safeAccent = /^#[0-9a-f]{3,6}$/i.test(accentColor) ? accentColor : '#346BCB'
  const currentStatus = DEMO_STATUSES[stepIndex]

  if (!open) {
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 border border-border bg-surface-raised/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-lapis/50 hover:text-lapis"
        >
          <Eye className="h-3 w-3" />
          Preview how it works
        </button>
      </div>
    )
  }

  return (
    <section
      aria-label="How your Public Board works"
      className="overflow-hidden border border-lapis/35 bg-card shadow-[var(--shadow-card)]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border bg-lapis-soft/35 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-lapis" />
          <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-lapis">
            First-time setup · How your Public Board works
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss public board walkthrough"
          className="flex h-6 w-6 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-center">
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground">
            Give customers a live home to suggest ideas and track progress
          </h2>
          <ol className="space-y-2 text-xs text-muted-foreground">
            {[
              ['1', 'Collect & upvote ideas', 'Users vote on existing requests instead of sending duplicate tickets.'],
              ['2', 'Move statuses cleanly', 'Flip any post from Under Review to Planned to Shipped in one click.'],
              ['3', 'Auto-notify every voter', 'When you mark an item Shipped, voters stay informed automatically.'],
            ].map(([num, title, desc]) => (
              <li key={num} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border border-lapis/40 bg-lapis-soft/60 font-mono text-[10px] font-bold text-lapis">
                  {num}
                </span>
                <span>
                  <strong className="font-semibold text-foreground">{title}.</strong> {desc}
                </span>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {!published && onPublishNow ? (
              <Button type="button" size="sm" disabled={publishing} onClick={() => { onPublishNow(); dismiss() }}>
                <Rocket className="mr-1.5 h-3.5 w-3.5" />
                Publish board now
              </Button>
            ) : null}
            <Button type="button" variant="outline" size="sm" onClick={dismiss}>
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 text-live" />
              Got it, start customizing
            </Button>
          </div>
        </div>

        {/* Live Animated Miniature Public Board Preview */}
        <div className="overflow-hidden border border-border bg-surface-soft/80 p-3">
          <div className="mb-2.5 flex items-center justify-between border-b border-border/70 pb-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: safeAccent }} />
              <span className="truncate text-xs font-semibold text-foreground">{projectName || 'Your App'} Board</span>
            </div>
            <span className="font-mono text-[9.5px] uppercase tracking-wider text-muted-foreground">Live preview</span>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2.5 border border-border bg-card p-2.5 transition-all">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">Export CSV for large teams</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className={cn('inline-flex items-center border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold transition-all duration-300', currentStatus.tone)}>
                    {currentStatus.label}
                  </span>
                  <span className="font-mono text-[9.5px] text-muted-foreground">14 voters</span>
                </div>
              </div>
              <button
                type="button"
                aria-label="Preview upvote button"
                onClick={() => setUpvoted((prev) => !prev)}
                className={cn(
                  'relative flex h-11 w-11 shrink-0 flex-col items-center justify-center border text-[10px] font-bold tabular-nums transition-all duration-300',
                  upvoted ? 'scale-105 border-lapis bg-lapis-soft text-lapis' : 'border-border bg-surface-raised text-foreground',
                )}
              >
                <ArrowUp className={cn('h-3 w-3 transition-transform duration-300', upvoted && '-translate-y-0.5')} />
                <span>{upvoted ? 15 : 14}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2.5 border border-border/70 bg-card/75 p-2.5">
              <div className="min-w-0">
                <p className="truncate text-[11.5px] font-medium text-foreground">Dark mode mobile widget</p>
                <span className="mt-1 inline-flex border border-live/40 bg-live/10 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-live">
                  Shipped
                </span>
              </div>
              <span className="flex h-9 w-9 shrink-0 flex-col items-center justify-center border border-border/70 bg-surface-raised text-[9.5px] font-semibold tabular-nums text-muted-foreground">
                <ArrowUp className="h-2.5 w-2.5" />
                28
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
