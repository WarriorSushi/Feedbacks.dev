'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Keyboard, MessageSquareText, Search, Sparkles } from 'lucide-react'
import { ThemeToggle } from '@/components/theme-toggle'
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
  if (pathname === '/signals' || pathname.startsWith('/signals/')) return { label: 'AI Signals' }
  if (pathname.includes('/feedback-form')) return { label: 'Form Studio' }
  if (pathname.includes('/install')) return { label: 'Install & SDKs' }
  if (pathname.includes('/verify')) return { label: 'Verify' }
  if (pathname.includes('/board')) return { label: 'Public Board' }
  if (pathname.includes('/release-notes') || pathname.includes('/updates')) return { label: 'Changelog' }
  if (pathname.includes('/api')) return { label: 'Remote MCP & API' }
  if (pathname.includes('/integrations')) return { label: 'Integrations' }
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
    <div className="sticky top-0 z-20 hidden h-11 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/95 px-5 backdrop-blur-sm md:flex">
      <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
        <Link href="/dashboard" className="shrink-0 font-medium text-muted-foreground transition-colors hover:text-foreground">
          Console
        </Link>
        {showProject ? (
          <>
            <span className="text-muted-foreground/45">/</span>
            <Link
              href={projectId ? `/projects/${projectId}` : '/projects'}
              className="max-w-[200px] truncate font-medium text-foreground transition-colors hover:text-lapis"
            >
              {projectName}
            </Link>
          </>
        ) : null}
        {section ? (
          <>
            <span className="text-muted-foreground/45">/</span>
            <span className="truncate font-medium text-foreground">{section.label}</span>
          </>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={openPalette}
          className="inline-flex h-8 items-center gap-2 border border-border bg-surface-raised px-2.5 text-xs text-muted-foreground transition-colors hover:border-lapis/40 hover:bg-lapis-soft hover:text-foreground"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Search actions, keys, settings...</span>
          <kbd className="border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ⌘K
          </kbd>
        </button>

        {/* 1-click Light / Dark / System Theme Toggle always accessible */}
        <ThemeToggle className="h-8" />

        <button
          type="button"
          onClick={dispatchOpenShortcutsModal}
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts (?)"
          className="hidden h-8 items-center gap-1 border border-border bg-background px-2 font-mono text-[11px] font-medium text-muted-foreground transition-colors hover:border-lapis/40 hover:bg-lapis-soft hover:text-foreground lg:inline-flex"
        >
          <Keyboard className="h-3.5 w-3.5" />
          <span>?</span>
        </button>

        <button
          type="button"
          onClick={openFeedbackWidget}
          title="Send product feedback to feedbacks.dev"
          className="inline-flex h-8 items-center gap-1.5 border border-[#346BCB]/40 bg-[#346BCB]/10 px-2.5 text-xs font-medium text-lapis transition-colors hover:bg-[#346BCB] hover:text-white"
        >
          <MessageSquareText className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Feedback</span>
        </button>

        {onToggleContextRail ? (
          <button
            type="button"
            onClick={onToggleContextRail}
            aria-pressed={contextRailOpen}
            aria-label={contextRailOpen ? 'Hide AI Copilot' : 'Show AI Copilot'}
            title={contextRailOpen ? 'Hide AI Copilot (⌘.)' : 'Show AI Copilot (⌘.)'}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 border px-2.5 text-xs font-medium transition-colors',
              contextRailOpen
                ? 'border-lapis bg-lapis-soft text-lapis'
                : 'border-border bg-background text-foreground hover:border-lapis/50 hover:bg-lapis-soft hover:text-lapis',
            )}
          >
            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-live" />
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>AI Copilot</span>
            <kbd className="hidden border border-border/70 bg-background/80 px-1 py-0.5 font-mono text-[9.5px] text-muted-foreground lg:inline">
              ⌘.
            </kbd>
          </button>
        ) : null}
      </div>
    </div>
  )
}
