'use client'

import * as React from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'

function resolveSourceCopy(medium?: string | null, source?: string | null): string | null {
  if (medium !== 'powered_by' && medium !== 'powered_by_cta') return null

  if (source === 'public_board') return 'from a live public board'
  if (source === 'updates') return "from a What's New changelog widget"
  if (source === 'widget') return 'from an embedded feedbacks widget'
  return 'from a live feedbacks.dev workspace'
}

function buildReferralAuthHref(authHref: string, utm: { source?: string; medium?: string; campaign?: string }): string {
  const qs = new URLSearchParams()
  if (utm.source) qs.set('utm_source', utm.source)
  if (utm.medium) qs.set('utm_medium', utm.medium)
  if (utm.campaign) qs.set('utm_campaign', utm.campaign)
  const suffix = qs.toString()
  if (!suffix) return authHref
  return `${authHref}${authHref.includes('?') ? '&' : '?'}${suffix}`
}

export function LandingPoweredByBanner({
  authHref,
  initialUtm,
}: {
  authHref: string
  initialUtm?: { source?: string; medium?: string; campaign?: string }
}) {
  const [utm, setUtm] = React.useState<{ source?: string; medium?: string; campaign?: string }>(() => ({
    source: initialUtm?.source,
    medium: initialUtm?.medium,
    campaign: initialUtm?.campaign,
  }))
  const [dismissed, setDismissed] = React.useState(false)

  React.useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      const medium = params.get('utm_medium')
      if (!medium) return
      setUtm({
        source: params.get('utm_source') || undefined,
        medium,
        campaign: params.get('utm_campaign') || undefined,
      })
    } catch {
      // Ignore malformed search params.
    }
  }, [])

  const sourceLabel = resolveSourceCopy(utm.medium, utm.source)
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
            Drop in the &lt;20 KB Flight-Recorder widget, public voting board, and 36-tool Remote MCP for free.
          </span>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={buildReferralAuthHref(authHref, utm)}
            className="border border-border bg-primary px-2.5 py-1 font-mono text-[11px] font-semibold text-primary-foreground transition-opacity hover:opacity-95"
          >
            Start Free &rarr;
          </Link>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss referral banner"
            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-card hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
