'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Keyboard, MessageSquareText, Search } from 'lucide-react'
import { dispatchOpenShortcutsModal } from '@/lib/console-context-bridge'
import { cn } from '@/lib/utils'

function resolveTopbarSection(pathname: string): { label: string; hideProject?: boolean } | null {
  if (pathname === '/dashboard') return { label: 'Home' }
  if (pathname === '/projects/new') return { label: 'New project', hideProject: true }
  if (pathname === '/projects') return { label: 'Projects', hideProject: true }
  if (pathname === '/project-required') return { label: 'Create project', hideProject: true }
  if (pathname === '/tutorials' || pathname.startsWith('/tutorials/')) return { label: 'Tutorials', hideProject: true }
  if (pathname === '/early-adopter' || pathname.startsWith('/early-adopter/')) return { label: 'Early Adopter', hideProject: true }
  if (pathname === '/settings' || pathname.startsWith('/settings/')) return { label: 'Settings', hideProject: true }
  if (pathname === '/billing' || pathname.startsWith('/billing/')) return { label: 'Billing', hideProject: true }
  if (pathname === '/invites' || pathname.startsWith('/invites/')) return { label: 'Pro for free', hideProject: true }
  if (pathname === '/feedback' || pathname.startsWith('/feedback/')) return { label: 'Inbox' }
  if (pathname === '/signals' || pathname.startsWith('/signals/')) return { label: 'Top Issues' }
  if (pathname === '/analytics' || pathname.startsWith('/analytics/') || pathname.includes('/analytics')) return { label: 'Analytics' }
  if (pathname.includes('/feedback-form')) return { label: 'Feedbacks Form' }
  if (pathname.includes('/install')) return { label: 'Install' }
  if (pathname.includes('/verify')) return { label: 'Test' }
  if (pathname.includes('/board')) return { label: 'Board Designer' }
  if (pathname.includes('/release-notes') || pathname.includes('/updates')) return { label: 'Updates' }
  if (pathname.includes('/api')) return { label: 'API & AI' }
  if (pathname.includes('/integrations')) return { label: 'Webhooks' }
  if (/^\/projects\/[^/]+\/settings(?:\/|$)/.test(pathname)) return { label: 'Project Settings' }
  return null
}

export function DashboardTopbar({
  projectName,
  projectId,
  contextRailOpen = false,
  onToggleContextRail,
}: {
  projectName?: string
  projectId?: string
  contextRailOpen?: boolean
  onToggleContextRail?: () => void
}) {
  const pathname = usePathname()
  const section = resolveTopbarSection(pathname)
  const showProject = Boolean(projectName && !section?.hideProject)

  const openPalette = () => {
    window.dispatchEvent(new CustomEvent('feedbacks:open-command-palette'))
  }

  const openFeedbackWidget = () => {
    const api = (window as Window & { Feedbacks?: { open?: () => void } }).Feedbacks
    if (typeof api?.open === 'function') {
      api.open()
      return
    }
    const trigger = document.getElementById('feedbacks-dev-account-feedback')
    if (trigger) {
      trigger.click()
    }
  }

  return (
    <div className="sticky top-0 z-20 hidden h-11 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface-sidebar/95 px-5 shadow-[0_1px_0_rgba(23,25,35,0.04)] backdrop-blur-sm md:flex">
      <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
        <Link href="/dashboard" className="shrink-0 font-medium text-muted-foreground transition-colors hover:text-foreground">
          Console
        </Link>
        {showProject ? (
          <>
            <span className="shrink-0 text-muted-foreground/45">/</span>
            <Link
              href={projectId ? `/projects/${projectId}` : '/projects'}
              className="max-w-[140px] truncate font-medium text-foreground transition-colors hover:text-lapis lg:max-w-[200px]"
            >
              {projectName}
            </Link>
          </>
        ) : null}
        {section ? (
          <>
            <span className="shrink-0 text-muted-foreground/45">/</span>
            <span className="shrink-0 font-medium text-foreground">{section.label}</span>
          </>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={openPalette}
          className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border border-border bg-card/85 px-2.5 text-xs text-muted-foreground shadow-[inset_0_1px_2px_rgba(23,25,35,0.03)] transition-colors hover:border-input hover:bg-card hover:text-foreground"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Search actions, keys, settings...</span>
          <kbd className="rounded-[4px] border border-border bg-surface-raised px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={dispatchOpenShortcutsModal}
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts (?)"
          className="hidden h-8 cursor-pointer items-center gap-1 rounded-md border border-transparent px-2 font-mono text-[11px] font-medium text-muted-foreground transition-colors hover:border-border hover:bg-card hover:text-foreground lg:inline-flex"
        >
          <Keyboard className="h-3.5 w-3.5" />
          <span>?</span>
        </button>

        <button
          type="button"
          onClick={openFeedbackWidget}
          title="Send product feedbacks to feedbacks.dev"
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-transparent px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-border hover:bg-card hover:text-foreground"
        >
          <MessageSquareText className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Feedbacks</span>
        </button>

        {onToggleContextRail ? (
          <button
            type="button"
            data-tour="agent-dock-trigger"
            onClick={onToggleContextRail}
            aria-pressed={contextRailOpen}
            aria-label={contextRailOpen ? 'Hide Agent Dock' : 'Show Agent Dock'}
            title={contextRailOpen ? 'Hide Agent Dock: Connect AI Agents & MCP (⌘.)' : 'Open Agent Dock: Connect AI Agents & MCP (⌘.)'}
            className={cn(
              'agent-dock-trigger inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md pl-2.5 pr-2 text-xs font-semibold transition-colors',
              contextRailOpen
                ? 'bg-lapis-soft text-lapis'
                : 'bg-card text-foreground hover:bg-lapis-soft/80 hover:text-lapis',
            )}
          >
            <span aria-hidden="true" className="live-signal-dot h-1.5 w-1.5 shrink-0 rounded-full bg-live" />
            <span aria-hidden="true" className="font-mono text-[11px] leading-none text-lapis">[◈]</span>
            <span className="whitespace-nowrap">Agent Dock</span>
            <kbd className="hidden shrink-0 rounded-[4px] border border-border/70 bg-surface-raised px-1.5 py-0.5 font-mono text-[9.5px] leading-none text-muted-foreground lg:inline">
              ⌘.
            </kbd>
          </button>
        ) : null}
      </div>
    </div>
  )
}
