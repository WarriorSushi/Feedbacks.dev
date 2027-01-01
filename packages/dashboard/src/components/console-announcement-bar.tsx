'use client'

import * as React from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'

const DISMISS_KEY = 'fb_console_announcement_v22_dismissed'

export function ConsoleAnnouncementBar({ projectId }: { projectId?: string }) {
  const [dismissed, setDismissed] = React.useState(true)
  const [activeProjectId, setActiveProjectId] = React.useState(projectId)

  React.useEffect(() => {
    setActiveProjectId(projectId)
  }, [projectId])

  React.useEffect(() => {
    const onSelected = (event: Event) => {
      const nextId = (event as CustomEvent<{ projectId?: string }>).detail?.projectId
      if (nextId) setActiveProjectId(nextId)
    }
    const onCreated = (event: Event) => {
      const nextId = (event as CustomEvent<{ project?: { id?: string } }>).detail?.project?.id
      if (nextId) setActiveProjectId(nextId)
    }
    window.addEventListener('feedbacks:project-selected', onSelected)
    window.addEventListener('feedbacks:project-created', onCreated)
    return () => {
      window.removeEventListener('feedbacks:project-selected', onSelected)
      window.removeEventListener('feedbacks:project-created', onCreated)
    }
  }, [])

  React.useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(DISMISS_KEY) === '1')
    } catch {
      setDismissed(false)
    }
  }, [])

  if (dismissed) return null

  const mcpHref = activeProjectId ? `/projects/${encodeURIComponent(activeProjectId)}/api` : '/projects/new'

  return (
    <div
      role="region"
      aria-label="Announcement"
      className="relative flex w-full flex-none items-center justify-center border-b border-border bg-flamingo/30 px-10 py-2 text-center text-xs text-foreground dark:bg-rose/25"
    >
      <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 leading-4">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-live" />
          <span className="border border-lapis/35 bg-lapis-soft px-1.5 py-px font-mono text-[9.5px] font-semibold uppercase tracking-wide text-lapis">New</span>
          Remote MCP (36 tools), 8 Form Styles &amp; Notion-Style Public Boards are live.
        </span>
        <span className="hidden text-muted-foreground sm:inline">
          Control your entire app from Claude Code, ChatGPT, Antigravity, Cursor, Codex App &amp; Claude Desktop.
        </span>
        <Link
          href={mcpHref}
          className="font-medium text-lapis underline-offset-4 hover:underline"
        >
          {activeProjectId ? 'Open MCP Hub' : 'Create first project'}
        </Link>
      </p>
      <button
        type="button"
        onClick={() => {
          setDismissed(true)
          try {
            window.localStorage.setItem(DISMISS_KEY, '1')
          } catch {
            // Ignore storage errors.
          }
        }}
        aria-label="Dismiss announcement"
        className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center text-foreground/65 transition-colors hover:bg-foreground/10 hover:text-foreground"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}
