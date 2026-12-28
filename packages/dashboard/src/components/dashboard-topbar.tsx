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
    <div className="sticky top-0 z-20 hidden h-11 shrink-0 items-center justify-between border-b border-border bg-background/95 px-6 backdrop-blur-sm md:flex">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link href="/dashboard" className="font-medium text-muted-foreground transition-colors hover:text-foreground">
          Console
        </Link>
        {projectName ? (
          <>
            <span className="text-muted-foreground/45">/</span>
            <Link
              href={projectId ? `/projects/${projectId}` : '/projects'}
              className="max-w-[240px] truncate font-medium text-foreground transition-colors hover:text-lapis"
            >
              {projectName}
            </Link>
          </>
        ) : null}
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={openPalette}
          className="inline-flex h-8 items-center gap-2.5 border border-border bg-surface-raised px-3 text-xs text-muted-foreground transition-colors hover:border-lapis/40 hover:bg-lapis-soft hover:text-foreground"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Jump to signals, inbox, MCP...</span>
          <kbd className="border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ⌘K
          </kbd>
        </button>

        <Link
          href={projectId ? `/projects/${projectId}/api` : '/signals'}
          className="inline-flex h-8 items-center gap-1.5 border border-border bg-background px-2.5 font-mono text-[11px] text-foreground transition-colors hover:border-lapis/40 hover:bg-lapis-soft hover:text-lapis"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-live" />
          <span>MCP · 21 tools</span>
        </Link>
      </div>
    </div>
  )
}
