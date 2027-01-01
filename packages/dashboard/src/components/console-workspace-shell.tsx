'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { DashboardTopbar } from '@/components/dashboard-topbar'
import { ConsoleContextRail } from '@/components/console-context-rail'
import {
  subscribeContextSidebarPanel,
  subscribeRightDrawerState,
} from '@/lib/console-context-bridge'

const STORAGE_KEY = 'fb_console_copilot_pref_v3'

function shouldAutoOpenCopilot(pathname: string): boolean {
  if (pathname.includes('/feedback-form')) return false
  return false
}

interface ShellProject {
  id: string
  name: string
}

interface ConsoleWorkspaceShellProps {
  projectId?: string
  projectName?: string
  boardSlug?: string
  projects?: ShellProject[]
  boardSlugs?: Record<string, string>
  appOrigin: string
  children: React.ReactNode
}

export function ConsoleWorkspaceShell({
  projectId,
  projectName,
  boardSlug,
  projects = [],
  boardSlugs = {},
  appOrigin,
  children,
}: ConsoleWorkspaceShellProps) {
  const pathname = usePathname()
  const [userPref, setUserPref] = React.useState<'auto' | 'open' | 'closed'>('auto')
  const [isWideDesktop, setIsWideDesktop] = React.useState(false)
  const [drawerCount, setDrawerCount] = React.useState(0)
  const [hasGuidePanel, setHasGuidePanel] = React.useState(false)
  const [knownProjects, setKnownProjects] = React.useState<ShellProject[]>(projects)
  const [selectedId, setSelectedId] = React.useState<string | undefined>(projectId)

  React.useEffect(() => {
    setKnownProjects(projects)
  }, [projects])

  React.useEffect(() => {
    if (projectId) setSelectedId(projectId)
  }, [projectId])

  React.useEffect(() => {
    const raw = pathname.match(/^\/projects\/([^/]+)/)?.[1]
    if (raw && raw !== 'new') {
      setSelectedId(raw)
    }
  }, [pathname])

  React.useEffect(() => subscribeRightDrawerState(setDrawerCount), [])
  React.useEffect(() => {
    return subscribeContextSidebarPanel((panelId) => {
      setHasGuidePanel(Boolean(panelId))
      if (panelId) setUserPref('open')
    })
  }, [])

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved === 'open' || saved === 'closed') {
        setUserPref(saved)
      }
    } catch {
      // Ignore storage errors.
    }

    const media = window.matchMedia('(min-width: 1280px)')
    setIsWideDesktop(media.matches)
    const onChange = (event: MediaQueryListEvent) => setIsWideDesktop(event.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const persistPref = React.useCallback((next: 'open' | 'closed') => {
    setUserPref(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Ignore storage errors.
    }
  }, [])

  const autoOpen = isWideDesktop && shouldAutoOpenCopilot(pathname)
  const baseOpen = hasGuidePanel ? true : userPref === 'auto' ? autoOpen : userPref === 'open'
  const effectiveRailOpen = drawerCount > 0 ? false : baseOpen

  const toggleRail = React.useCallback(() => {
    persistPref(baseOpen ? 'closed' : 'open')
  }, [baseOpen, persistPref])

  const closeRail = React.useCallback(() => {
    persistPref('closed')
  }, [persistPref])

  React.useEffect(() => {
    const onSelected = (event: Event) => {
      const detail = (event as CustomEvent<{ projectId?: string; name?: string }>).detail
      if (!detail?.projectId) return
      setSelectedId(detail.projectId)
      if (detail.name) {
        setKnownProjects((prev) =>
          prev.some((p) => p.id === detail.projectId)
            ? prev.map((p) => (p.id === detail.projectId ? { ...p, name: detail.name! } : p))
            : [...prev, { id: detail.projectId!, name: detail.name! }],
        )
      }
    }
    const onCreated = (event: Event) => {
      const created = (event as CustomEvent<{ project?: { id?: string; name?: string } }>).detail?.project
      if (!created?.id || !created.name) return
      setKnownProjects((prev) =>
        prev.some((p) => p.id === created.id) ? prev : [{ id: created.id!, name: created.name! }, ...prev],
      )
      setSelectedId(created.id)
    }
    const onUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ projectId?: string; name?: string }>).detail
      if (!detail?.projectId || !detail.name) return
      setKnownProjects((prev) => prev.map((p) => (p.id === detail.projectId ? { ...p, name: detail.name! } : p)))
    }
    const onDeleted = (event: Event) => {
      const deletedId = (event as CustomEvent<{ projectId?: string }>).detail?.projectId
      if (!deletedId) return
      setKnownProjects((prev) => {
        const next = prev.filter((p) => p.id !== deletedId)
        setSelectedId((curr) => (curr === deletedId ? next[0]?.id : curr))
        return next
      })
    }
    const onToggleRail = () => {
      setUserPref((prev) => {
        const currentlyOpen = prev === 'auto' ? (window.matchMedia('(min-width: 1280px)').matches && shouldAutoOpenCopilot(pathname)) : prev === 'open'
        const next: 'open' | 'closed' = currentlyOpen ? 'closed' : 'open'
        try {
          window.localStorage.setItem(STORAGE_KEY, next)
        } catch {
          // Ignore storage errors.
        }
        return next
      })
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === '.') {
        event.preventDefault()
        onToggleRail()
      }
    }

    window.addEventListener('feedbacks:project-selected', onSelected)
    window.addEventListener('feedbacks:project-created', onCreated)
    window.addEventListener('feedbacks:project-updated', onUpdated)
    window.addEventListener('feedbacks:project-deleted', onDeleted)
    window.addEventListener('feedbacks:toggle-context-rail', onToggleRail)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('feedbacks:project-selected', onSelected)
      window.removeEventListener('feedbacks:project-created', onCreated)
      window.removeEventListener('feedbacks:project-updated', onUpdated)
      window.removeEventListener('feedbacks:project-deleted', onDeleted)
      window.removeEventListener('feedbacks:toggle-context-rail', onToggleRail)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [pathname])

  const activeProject = knownProjects.find((p) => p.id === selectedId) || knownProjects[0]
  const activeProjectId = activeProject?.id ?? selectedId ?? projectId
  const activeProjectName = activeProject?.name ?? (activeProjectId === projectId ? projectName : undefined)
  const activeBoardSlug = activeProjectId ? (boardSlugs[activeProjectId] ?? (activeProjectId === projectId ? boardSlug : undefined)) : undefined

  const isBoardStudio =
    /^\/projects\/[^/]+\/board(?:\/|$)/.test(pathname) ||
    pathname === '/board'

  const isFullWidthStudio =
    isBoardStudio ||
    pathname.includes('/feedback-form')

  return (
    <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
      <main
        id="main-content"
        className={
          isBoardStudio
            ? 'min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-[#15181F] pb-[env(safe-area-inset-bottom,0px)]'
            : 'min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-surface-canvas pb-[env(safe-area-inset-bottom,0px)]'
        }
        style={
          isBoardStudio
            ? {
                backgroundImage:
                  'radial-gradient(rgba(255,255,255,0.24) 1.25px, transparent 1.25px), linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
                backgroundSize: '24px 24px, 24px 24px, 24px 24px',
                backgroundPosition: '-1px -1px, 0 0, 0 0',
              }
            : undefined
        }
      >
        <DashboardTopbar
          projectId={activeProjectId}
          projectName={activeProjectName}
          contextRailOpen={effectiveRailOpen}
          onToggleContextRail={toggleRail}
        />
        <div
          className={
            isFullWidthStudio
              ? 'workspace-route-enter mx-auto w-full max-w-[1680px] px-4 py-4 pb-20 sm:px-6 md:py-5'
              : 'workspace-route-enter mx-auto w-full max-w-[1260px] px-5 py-6 pb-20 sm:px-6 md:px-8 md:py-7'
          }
        >
          {children}
        </div>
      </main>
      <ConsoleContextRail
        projectId={activeProjectId}
        projectName={activeProjectName}
        boardSlug={activeBoardSlug}
        appOrigin={appOrigin}
        open={effectiveRailOpen}
        onClose={closeRail}
      />
    </div>
  )
}
