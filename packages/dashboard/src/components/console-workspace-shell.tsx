'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { DashboardTopbar } from '@/components/dashboard-topbar'
import { ConsoleContextRail } from '@/components/console-context-rail'

const STORAGE_KEY = 'fb_console_right_rail_open_v2'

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
  const [railOpen, setRailOpen] = React.useState(false)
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
      setRailOpen((prev) => {
        const next = !prev
        try {
          window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
        } catch {
          // Ignore storage errors.
        }
        return next
      })
    }

    window.addEventListener('feedbacks:project-selected', onSelected)
    window.addEventListener('feedbacks:project-created', onCreated)
    window.addEventListener('feedbacks:project-updated', onUpdated)
    window.addEventListener('feedbacks:project-deleted', onDeleted)
    window.addEventListener('feedbacks:toggle-context-rail', onToggleRail)
    return () => {
      window.removeEventListener('feedbacks:project-selected', onSelected)
      window.removeEventListener('feedbacks:project-created', onCreated)
      window.removeEventListener('feedbacks:project-updated', onUpdated)
      window.removeEventListener('feedbacks:project-deleted', onDeleted)
      window.removeEventListener('feedbacks:toggle-context-rail', onToggleRail)
    }
  }, [])

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved === '1') {
        setRailOpen(true)
        return
      }
      if (saved === '0') {
        setRailOpen(false)
        return
      }
    } catch {
      // Ignore storage errors.
    }
    setRailOpen(false)
  }, [])

  const toggleRail = React.useCallback(() => {
    setRailOpen((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
      } catch {
        // Ignore storage errors.
      }
      return next
    })
  }, [])

  const closeRail = React.useCallback(() => {
    setRailOpen(false)
    try {
      window.localStorage.setItem(STORAGE_KEY, '0')
    } catch {
      // Ignore storage errors.
    }
  }, [])

  const activeProject = knownProjects.find((p) => p.id === selectedId) || knownProjects[0]
  const activeProjectId = activeProject?.id ?? selectedId ?? projectId
  const activeProjectName = activeProject?.name ?? (activeProjectId === projectId ? projectName : undefined)
  const activeBoardSlug = activeProjectId ? (boardSlugs[activeProjectId] ?? (activeProjectId === projectId ? boardSlug : undefined)) : undefined

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-surface-canvas pb-[env(safe-area-inset-bottom,0px)]">
        <DashboardTopbar
          projectId={activeProjectId}
          projectName={activeProjectName}
          contextRailOpen={railOpen}
          onToggleContextRail={toggleRail}
        />
        <div className="workspace-route-enter mx-auto w-full max-w-[1220px] px-4 py-6 pb-20 sm:px-6 md:px-8 md:py-7">
          {children}
        </div>
      </main>
      <ConsoleContextRail
        projectId={activeProjectId}
        projectName={activeProjectName}
        boardSlug={activeBoardSlug}
        appOrigin={appOrigin}
        open={railOpen}
        onClose={closeRail}
      />
    </div>
  )
}
