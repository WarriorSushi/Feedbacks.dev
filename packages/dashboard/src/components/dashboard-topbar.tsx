'use client'

import * as React from 'react'
import Link from 'next/link'
import { Search } from 'lucide-react'

export function DashboardTopbar({
  projectName,
  projectId,
}: {
  projectName?: string
  projectId?: string
}) {
  const openPalette = () => {
    window.dispatchEvent(new CustomEvent('feedbacks:open-command-palette'))
  }

  return (
    <div className="sticky top-0 z-20 hidden h-10 shrink-0 items-center justify-between border-b-[1.2px] border-border bg-card px-5 md:flex">
      <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.08em]">
        <span className="font-bold text-foreground">FB.DEV.OS</span>
        {projectName ? (
          <>
            <span className="text-muted-foreground">/</span>
            <Link
              href={projectId ? `/projects/${projectId}` : '/projects'}
              className="truncate max-w-[220px] font-semibold text-foreground hover:underline"
            >
              {projectName}
            </Link>
          </>
        ) : null}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={openPalette}
          className="inline-flex h-7 items-center gap-2 border border-border bg-background px-2.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-surface-selected hover:text-foreground"
        >
          <Search className="h-3 w-3" />
          <span>Jump to signals, inbox, MCP...</span>
          <kbd className="border border-border/60 bg-surface-raised px-1 py-0.5 text-[10px] font-semibold text-foreground">
            ⌘K
          </kbd>
        </button>

        <Link
          href={projectId ? `/projects/${projectId}?tab=api` : '/signals'}
          className="inline-flex h-7 items-center gap-1.5 border border-border bg-ink px-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-paper transition-colors hover:bg-flamingo hover:text-ink dark:bg-flamingo dark:text-ink"
        >
          <span className="h-1.5 w-1.5 bg-live" />
          <span>MCP LIVE</span>
        </Link>
      </div>
    </div>
  )
}
