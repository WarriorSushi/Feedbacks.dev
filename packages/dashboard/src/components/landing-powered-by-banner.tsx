'use client'

import * as React from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'

function resolveSourceCopy(params: URLSearchParams): string | null {
  const medium = params.get('utm_medium')
  if (medium !== 'powered_by' && medium !== 'powered_by_cta') return null

  const source = params.get('utm_source')
  if (source === 'public_board') return 'from a live public board'
  if (source === 'updates') return "from a What's New changelog widget"
  if (source === 'widget') return 'from an embedded feedback widget'
  return 'from a live feedbacks.dev workspace'
}

export function LandingPoweredByBanner({ authHref }: { authHref: string }) {
  const [sourceLabel, setSourceLabel] = React.useState<string | null>(null)
  const [dismissed, setDismissed] = React.useState(false)

  React.useEffect(() => {
    try {
      const label = resolveSourceCopy(new URLSearchParams(window.location.search))
      if (label) setSourceLabel(label)
    } catch {
      // Ignore malformed search params.
    }
  }, [])

  if (!sourceLabel || dismissed) return null

  return (
    <div
      role="status"
      className="border-b border-border bg-surface-selected/70 px-4 py-2 text-foreground sm:px-8"
    >
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-2 text-xs">
        <p className="min-w-0">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-lapis">
            Welcome {sourceLabel}
          </span>
          <span className="ml-2 text-foreground/85">
            Launch your own under-20KB feedback widget, museum-art board, and 36-tool Remote MCP for free.
          </span>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <a
            href="#sandbox"
            className="border border-border bg-card px-2.5 py-1 font-mono text-[11px] font-semibold text-foreground transition-colors hover:border-lapis hover:text-lapis"
          >
            Try Live Sandbox
          </a>
          <Link
            href={authHref}
            className="border border-border bg-primary px-2.5 py-1 font-mono text-[11px] font-semibold text-primary-foreground transition-opacity hover:opacity-95"
          >
            Start Free &rarr;
          </Link>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss referral banner"
            className="inline-flex h-6 w-6 items-center justify-center border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-card hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
