'use client'

import * as React from 'react'
import { DashboardTopbar } from '@/components/dashboard-topbar'
import { ConsoleContextRail } from '@/components/console-context-rail'

const STORAGE_KEY = 'fb_console_right_rail_open_v1'

interface ConsoleWorkspaceShellProps {
  projectId?: string
  projectName?: string
  boardSlug?: string
  appOrigin: string
  children: React.ReactNode
}

export function ConsoleWorkspaceShell({
  projectId,
  projectName,
  boardSlug,
  appOrigin,
  children,
}: ConsoleWorkspaceShellProps) {
  // Default open on xl desktop (>=1280px), collapsed on smaller screens so center canvas never feels cramped.
  const [railOpen, setRailOpen] = React.useState(false)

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
    setRailOpen(window.matchMedia('(min-width: 1440px)').matches)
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

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-surface-canvas pb-[env(safe-area-inset-bottom,0px)]">
        <DashboardTopbar
          projectId={projectId}
          projectName={projectName}
          contextRailOpen={railOpen}
          onToggleContextRail={toggleRail}
        />
        <div className="workspace-route-enter mx-auto w-full max-w-[1220px] px-4 py-6 pb-20 sm:px-6 md:px-8 md:py-7">
          {children}
        </div>
      </main>
      <ConsoleContextRail
        projectId={projectId}
        projectName={projectName}
        boardSlug={boardSlug}
        appOrigin={appOrigin}
        open={railOpen}
        onClose={closeRail}
      />
    </div>
  )
}
