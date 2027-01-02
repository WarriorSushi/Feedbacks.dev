'use client'

import { usePathname } from 'next/navigation'
import { ThemeToggle } from '@/components/theme-toggle'

const DASHBOARD_ROUTES = [
  '/analytics',
  '/api',
  '/api-docs',
  '/billing',
  '/board',
  '/dashboard',
  '/early-adopter',
  '/feedback',
  '/feedback-form',
  '/install',
  '/integrations',
  '/invites',
  '/onboarding',
  '/project-required',
  '/projects',
  '/release-notes',
  '/settings',
  '/signals',
  '/tutorials',
  '/updates',
]

const ACQUISITION_ROUTES_WITH_HEADER_TOGGLE = [
  '/pricing',
  '/feedback-widget',
  '/canny-alternative',
  '/featurebase-alternative',
  '/userjot-alternative',
  '/boards',
  '/docs',
  '/report',
]

export function PublicThemeControl() {
  const pathname = usePathname()
  const hasLandingAppearanceControl = pathname === '/'
  const hasHeaderAppearanceControl = ACQUISITION_ROUTES_WITH_HEADER_TOGGLE.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  )
  const hasDashboardAppearanceControl = DASHBOARD_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  )

  if (hasLandingAppearanceControl || hasHeaderAppearanceControl || hasDashboardAppearanceControl) return null

  if (pathname === '/auth') {
    return (
      <div className="auth-theme-control absolute right-5 top-5 z-40 sm:right-8 sm:top-8">
        <ThemeToggle landing />
      </div>
    )
  }

  return (
    <div data-toast-clearance className="public-theme-control fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 w-11 border border-border bg-popover p-1 shadow-[var(--shadow-float)]">
      <ThemeToggle collapsed />
    </div>
  )
}
