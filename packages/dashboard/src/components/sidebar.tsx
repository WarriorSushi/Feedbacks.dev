'use client'

import * as React from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { BrandWordmark } from '@/components/brand-wordmark'
import {
  House,
  BarChart3,
  ClipboardPenLine,
  Inbox,
  CreditCard,
  Settings,
  SlidersHorizontal,
  LogOut,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ArrowUpRight,
  Menu,
  X,
  PanelLeftClose,
  PanelLeft,
  Check,
  Globe,
  ExternalLink,
  Plus,
  Loader2,
  Webhook,
  Code2,
  CircleHelp,
  Library,
  Megaphone,
  Gift,
  Sparkles,
  FolderCog,
  MessageSquareText,
  KeyRound,
  Search,
  PanelRight,
} from 'lucide-react'
import type { Project } from '@/lib/types'
import { createClient } from '@/lib/supabase-browser'
import { ThemeToggle } from '@/components/theme-toggle'
import type { BillingStatus, PlanTier } from '@feedbacks/shared'
import { CURRENT_PROJECT_COOKIE } from '@/lib/project-selection'
import { DEFAULT_PROJECT_ICON } from '@/lib/project-icons'
import { getProjectDestination } from '@/lib/project-navigation'
import { getProjectRoute, getProjectRouteSection } from '@/lib/project-routes'
import {
  hasActivePro,
  PRO_CELEBRATION_COMPLETE_EVENT,
} from '@/lib/pro-activation'

type SidebarProject = Pick<Project, 'id' | 'name'> & { settings?: Project['settings'] | null }

type NavSubItem = {
  id: string
  label: string
  query?: string
  subpath?: string
  matchQuery?: [string, string]
  matchSubpath?: string
  defaultWhenNoQuery?: boolean
}

type NavItem = {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  tourId: string
  exact?: boolean
  projectTab?: string
  external?: boolean
  proBadge?: boolean
  children?: NavSubItem[]
}

type NavGroup = {
  label?: string
  items: NavItem[]
}

const primaryNavGroups: NavGroup[] = [
  {
    label: 'Feedbacks',
    items: [
      { href: '/dashboard', label: 'Home', icon: House, exact: true, tourId: 'nav-dashboard' },
      {
        href: '/feedback', label: 'Inbox', icon: Inbox, tourId: 'nav-feedback',
        children: [
          { id: 'inbox-all', label: 'All Feedbacks', defaultWhenNoQuery: true },
          { id: 'inbox-unread', label: 'Unread', query: 'read=unread', matchQuery: ['read', 'unread'] },
          { id: 'inbox-bugs', label: 'Bugs', query: 'type=bug', matchQuery: ['type', 'bug'] },
          { id: 'inbox-ideas', label: 'Ideas', query: 'type=idea', matchQuery: ['type', 'idea'] },
          { id: 'inbox-public', label: 'Public on Board', query: 'public=1', matchQuery: ['public', '1'] },
        ],
      },
      { href: '/signals', label: 'Top Issues', icon: Sparkles, tourId: 'nav-signals' },
      { href: '/analytics', label: 'Analytics', icon: BarChart3, tourId: 'nav-analytics', proBadge: true },
    ],
  },
  {
    label: 'Your App',
    items: [
      {
        href: '/feedback-form', label: 'Feedbacks Form', icon: ClipboardPenLine, tourId: 'nav-feedback-form', projectTab: 'feedback-form',
        children: [
          { id: 'form-placement', label: 'Placement', query: 'tab=placement', matchQuery: ['tab', 'placement'], defaultWhenNoQuery: true },
          { id: 'form-templates', label: 'Styles & Templates', query: 'tab=templates', matchQuery: ['tab', 'templates'] },
          { id: 'form-design', label: 'Design & Theme', query: 'tab=design', matchQuery: ['tab', 'design'] },
          { id: 'form-fields', label: 'Fields & Capture', query: 'tab=fields', matchQuery: ['tab', 'fields'] },
        ],
      },
      {
        href: '/board', label: 'Board Designer', icon: Globe, tourId: 'nav-boards', projectTab: 'board',
        children: [
          { id: 'board-blocks', label: 'Blocks & Feed', query: 'panel=blocks', matchQuery: ['panel', 'blocks'], defaultWhenNoQuery: true },
          { id: 'board-setup', label: 'Brand & Hero', query: 'panel=hero', matchQuery: ['panel', 'hero'] },
          { id: 'board-design', label: 'Design & Cover Art', query: 'panel=cover', matchQuery: ['panel', 'cover'] },
          { id: 'board-access', label: 'Publish & Access', query: 'panel=access', matchQuery: ['panel', 'access'] },
          { id: 'board-manage', label: 'Manage', query: 'panel=manage', matchQuery: ['panel', 'manage'] },
        ],
      },
      {
        href: '/release-notes', label: 'Updates', icon: Megaphone, tourId: 'nav-updates', projectTab: 'release-notes',
        children: [
          { id: 'updates-all', label: 'All Release Notes', defaultWhenNoQuery: true },
          { id: 'updates-new', label: 'New Release Note', subpath: '/new', matchSubpath: '/new' },
          { id: 'updates-settings', label: 'Email & Settings', subpath: '/settings', matchSubpath: '/settings' },
        ],
      },
    ],
  },
  {
    label: 'Connect',
    items: [
      { href: '/install', label: 'Install', icon: Code2, tourId: 'nav-install', projectTab: 'install' },
      {
        href: '/api', label: 'API & AI', icon: KeyRound, tourId: 'nav-api', projectTab: 'api',
        children: [
          { id: 'api-agents', label: 'AI Agents & MCP', defaultWhenNoQuery: true },
          { id: 'api-new-key', label: 'Create API Key', query: 'newKey=1', matchQuery: ['newKey', '1'] },
          { id: 'api-playground', label: 'Live Playground', query: 'playground=1', matchQuery: ['playground', '1'] },
        ],
      },
      { href: '/integrations', label: 'Webhooks & Sync', icon: Webhook, tourId: 'nav-integrations', projectTab: 'integrations' },
    ],
  },
]

const projectSettingsNavItem: NavItem = {
  href: '/project-overview',
  label: 'Project Settings',
  icon: SlidersHorizontal,
  tourId: 'nav-project-overview',
  projectTab: 'settings',
}

const accountMenuItems: NavItem[] = [
  { href: '/billing', label: 'Billing', icon: CreditCard, tourId: 'nav-billing' },
  { href: '/invites', label: 'Pro for free', icon: Gift, tourId: 'nav-invites' },
  { href: '/settings', label: 'Settings', icon: Settings, tourId: 'nav-settings-menu' },
]

const bottomNavItems: NavItem[] = [
  { href: 'https://www.feedbacks.dev/docs', label: 'Docs', icon: Library, tourId: 'nav-docs', external: true },
]

interface SidebarProps {
  user: { email?: string; user_metadata?: { avatar_url?: string; full_name?: string } }
  projects: SidebarProject[]
  currentProjectId?: string
  boardSlugs?: Record<string, string>
  billingAccount?: {
    plan_tier: PlanTier
    billing_status: BillingStatus
    complimentary_pro_until: string | null
    grace_ends_at: string | null
  } | null
  planUsage?: {
    planLabel: string
    feedbackThisMonth: number
    feedbackMonthlyLimit: number | null
  } | null
  earlyAdopterProgrammeActive?: boolean
  earlyAdopterProgramme?: {
    status: 'accepted' | 'onboarding' | 'active' | 'grace' | 'finishing' | 'completed' | 'removed'
    proMonthsEarned: number
    feedbackOpensAt: string | null
    graceEndsAt: string | null
    programmeEndsAt: string | null
    feedbackOpen: boolean
  } | null
}

function formatProgrammeDate(value: string | null) {
  if (!value) return null
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(value))
}

function getProgrammeSummary(programme: NonNullable<SidebarProps['earlyAdopterProgramme']>) {
  const onboarding = programme.status === 'accepted' || programme.status === 'onboarding'
  const attention = onboarding || programme.status === 'grace' || programme.feedbackOpen
  if (onboarding) return { detail: 'Guided onboarding required', attention }
  if (programme.status === 'grace') {
    return { detail: `Renew by ${formatProgrammeDate(programme.graceEndsAt) || 'the grace deadline'}`, attention }
  }
  if (programme.feedbackOpen) return { detail: 'Feedback check-in ready', attention }
  if (programme.status === 'finishing') return { detail: 'All 12 Pro months earned', attention }
  if (programme.status === 'completed') return { detail: 'Programme complete', attention }
  if (programme.status === 'removed') return { detail: 'Programme ended', attention }
  const nextCheckIn = formatProgrammeDate(programme.feedbackOpensAt)
  return {
    detail: `Pro month ${programme.proMonthsEarned} of 12 · ${nextCheckIn ? `Next ${nextCheckIn}` : 'Active'}`,
    attention,
  }
}

export function Sidebar({
  user,
  projects,
  currentProjectId,
  boardSlugs = {},
  billingAccount,
  planUsage = null,
  earlyAdopterProgrammeActive = false,
  earlyAdopterProgramme = null,
}: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const search = searchParams.toString()
  const currentHref = search ? `${pathname}?${search}` : pathname
  const rawRouteProjectId = pathname.match(/^\/projects\/([^/]+)/)?.[1]
  const routeProjectId = rawRouteProjectId && rawRouteProjectId !== 'new' ? rawRouteProjectId : undefined
  const boardProjectId = pathname === '/dashboard/boards' ? searchParams.get('project') || undefined : undefined
  const dashboardProjectId = pathname === '/dashboard' ? searchParams.get('project') || undefined : undefined
  const feedbackProjectId = pathname === '/feedback'
    ? (() => {
        const param = searchParams.get('projectId')
        return param && param !== 'all' ? param : undefined
      })()
    : undefined
  const [selectedProjectOverride, setSelectedProjectOverride] = React.useState<string | undefined>(undefined)
  const resolvedCurrentProjectId = routeProjectId || boardProjectId || dashboardProjectId || feedbackProjectId || selectedProjectOverride || currentProjectId
  const [visibleProjects, setVisibleProjects] = React.useState(projects)
  const [pendingHref, setPendingHref] = React.useState<string | null>(null)
  const [projectOpen, setProjectOpen] = React.useState(false)
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [collapsed, setCollapsed] = React.useState(false)
  const [collapsedNavGroups, setCollapsedNavGroups] = React.useState<Set<string>>(() => new Set())
  const [expandedSubMenus, setExpandedSubMenus] = React.useState<Record<string, boolean>>({})
  const [boardPanelOverride, setBoardPanelOverride] = React.useState<string | null>(null)
  const [proActivatedInSession, setProActivatedInSession] = React.useState(false)
  const dropdownRef = React.useRef<HTMLDivElement>(null)
  const mobileDrawerRef = React.useRef<HTMLElement>(null)
  const mobileMenuButtonRef = React.useRef<HTMLButtonElement>(null)
  const supabase = React.useMemo(() => createClient(), [])

  React.useEffect(() => {
    setVisibleProjects(projects)
  }, [projects])

  React.useEffect(() => {
    setBoardPanelOverride(null)
  }, [pathname])

  React.useEffect(() => {
    const onPanelChange = (event: Event) => {
      const panel = (event as CustomEvent<{ panel?: string }>).detail?.panel
      if (panel) setBoardPanelOverride(panel)
    }
    window.addEventListener('feedbacks:board-panel-change', onPanelChange)
    return () => window.removeEventListener('feedbacks:board-panel-change', onPanelChange)
  }, [])

  React.useEffect(() => {
    const removeDeletedProject = (event: Event) => {
      const projectId = (event as CustomEvent<{ projectId?: string }>).detail?.projectId
      if (!projectId) return
      setVisibleProjects((current) => current.filter((project) => project.id !== projectId))
      setProjectOpen(false)
    }

    const updateProject = (event: Event) => {
      const detail = (event as CustomEvent<{ projectId?: string; name?: string }>).detail
      if (!detail?.projectId || !detail.name) return
      setVisibleProjects((current) => current.map((project) =>
        project.id === detail.projectId ? { ...project, name: detail.name! } : project,
      ))
    }

    const addProject = (event: Event) => {
      const project = (event as CustomEvent<{ project?: SidebarProject }>).detail?.project
      if (!project?.id || !project.name) return
      setVisibleProjects((current) =>
        current.some((item) => item.id === project.id) ? current : [...current, project],
      )
    }

    const syncSelectedProject = (event: Event) => {
      const nextId = (event as CustomEvent<{ projectId?: string }>).detail?.projectId
      if (nextId && nextId !== 'all' && nextId !== 'new') {
        setSelectedProjectOverride(nextId)
      }
    }

    window.addEventListener('feedbacks:project-deleted', removeDeletedProject)
    window.addEventListener('feedbacks:project-updated', updateProject)
    window.addEventListener('feedbacks:project-created', addProject)
    window.addEventListener('feedbacks:project-selected', syncSelectedProject)
    return () => {
      window.removeEventListener('feedbacks:project-deleted', removeDeletedProject)
      window.removeEventListener('feedbacks:project-updated', updateProject)
      window.removeEventListener('feedbacks:project-created', addProject)
      window.removeEventListener('feedbacks:project-selected', syncSelectedProject)
    }
  }, [])

  const currentProject = visibleProjects.find((p) => p.id === resolvedCurrentProjectId) || visibleProjects[0]
  const currentUnreadProjectId = currentProject?.id
  const [unreadCount, setUnreadCount] = React.useState(0)
  const lastUnreadFetchRef = React.useRef(0)
  const showProBrand = hasActivePro(billingAccount) || proActivatedInSession
  const hasPaidPlan = showProBrand || Boolean(planUsage?.planLabel && planUsage.planLabel.toLowerCase() !== 'free')

  React.useEffect(() => {
    if (!currentUnreadProjectId) {
      setUnreadCount(0)
      return
    }

    let cancelled = false
    setUnreadCount(0)

    const refreshUnreadCount = async (force = false) => {
      const now = Date.now()
      if (!force && now - lastUnreadFetchRef.current < 15_000) return
      lastUnreadFetchRef.current = now
      try {
        const response = await fetch(`/api/projects/${currentUnreadProjectId}/unread-count`, { cache: 'no-store' })
        if (!response.ok) return
        const payload = await response.json() as { count?: unknown }
        if (!cancelled && typeof payload.count === 'number' && Number.isFinite(payload.count)) {
          setUnreadCount(Math.max(0, Math.floor(payload.count)))
        }
      } catch {
        // Preserve the last confirmed count during a temporary connection failure.
      }
    }

    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void refreshUnreadCount(false)
    }
    const refreshImmediately = () => {
      void refreshUnreadCount(true)
    }

    void refreshUnreadCount(true)
    const interval = window.setInterval(refreshWhenVisible, 60_000)
    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    window.addEventListener('feedbacks:submitted', refreshImmediately)
    window.addEventListener('feedbacks:unread-count-changed', refreshImmediately)
    return () => {
      cancelled = true
      window.clearInterval(interval)
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
      window.removeEventListener('feedbacks:submitted', refreshImmediately)
      window.removeEventListener('feedbacks:unread-count-changed', refreshImmediately)
    }
  }, [currentUnreadProjectId])

  React.useEffect(() => {
    const landProBrand = () => setProActivatedInSession(true)
    window.addEventListener(PRO_CELEBRATION_COMPLETE_EVENT, landProBrand)
    return () => {
      window.removeEventListener(PRO_CELEBRATION_COMPLETE_EVENT, landProBrand)
    }
  }, [])

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/auth')
  }

  const displayName =
    user.user_metadata?.full_name || user.email?.split('@')[0] || 'User'

  React.useEffect(() => {
    if (!projectOpen) return
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProjectOpen(false)
      }
    }
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setProjectOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [projectOpen])

  React.useEffect(() => {
    setMobileOpen(false)
    setPendingHref(null)
  }, [currentHref])

  React.useEffect(() => {
    if (!pendingHref) return
    const target = pendingHref
    const timer = window.setTimeout(() => {
      if (window.location.pathname + window.location.search !== target) {
        window.location.assign(target)
      }
    }, 3500)
    return () => window.clearTimeout(timer)
  }, [pendingHref])

  React.useEffect(() => {
    if (!mobileOpen) return

    const drawer = mobileDrawerRef.current
    const menuButton = mobileMenuButtonRef.current
    const main = document.querySelector<HTMLElement>('main')
    const focusable = () => Array.from(drawer?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ) || [])
    const previousMainAriaHidden = main?.getAttribute('aria-hidden')
    if (main) {
      main.inert = true
      main.setAttribute('aria-hidden', 'true')
    }
    document.body.style.overflow = 'hidden'
    window.requestAnimationFrame(() => focusable()[0]?.focus())

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setMobileOpen(false)
        return
      }
      if (event.key !== 'Tab') return
      const items = focusable()
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
      if (main) {
        main.inert = false
        if (previousMainAriaHidden == null) main.removeAttribute('aria-hidden')
        else main.setAttribute('aria-hidden', previousMainAriaHidden)
      }
      window.requestAnimationFrame(() => {
        menuButton?.focus()
      })
    }
  }, [mobileOpen])

  React.useEffect(() => {
    const expandForTour = () => {
      setCollapsed(false)
      if (window.matchMedia('(max-width: 767px)').matches) {
        setMobileOpen(true)
      }
    }
    const closeMobileForTour = () => setMobileOpen(false)
    window.addEventListener('feedbacks:expand-sidebar', expandForTour)
    window.addEventListener('feedbacks:close-mobile-sidebar', closeMobileForTour)
    return () => {
      window.removeEventListener('feedbacks:expand-sidebar', expandForTour)
      window.removeEventListener('feedbacks:close-mobile-sidebar', closeMobileForTour)
    }
  }, [])

  const beginNavigation = React.useCallback(
    (href: string) => {
      if (href === currentHref) return
      setPendingHref(href)
      router.prefetch(href)
    },
    [currentHref, router],
  )

  const rememberProject = React.useCallback((projectId: string) => {
    if (!projectId || projectId === 'new') return
    document.cookie = `${CURRENT_PROJECT_COOKIE}=${encodeURIComponent(projectId)}; Path=/; Max-Age=31536000; SameSite=Lax`
    setSelectedProjectOverride(projectId)
    const matched = visibleProjects.find((p) => p.id === projectId)
    window.dispatchEvent(new CustomEvent('feedbacks:project-selected', {
      detail: {
        projectId,
        name: matched?.name,
        boardSlug: boardSlugs[projectId],
      },
    }))
  }, [boardSlugs, visibleProjects])

  const projectDestination = React.useCallback((projectId: string) => {
    return getProjectDestination({
      projectId,
      pathname,
      activeProjectTab: routeProjectId ? getProjectRouteSection(pathname) || searchParams.get('tab') : null,
    })
  }, [pathname, routeProjectId, searchParams])

  React.useEffect(() => {
    if (routeProjectId) rememberProject(routeProjectId)
  }, [rememberProject, routeProjectId])

  const projectIcon = (project?: SidebarProject) => project?.settings?.icon || DEFAULT_PROJECT_ICON
  const programmeSummary = earlyAdopterProgramme ? getProgrammeSummary(earlyAdopterProgramme) : null
  const toggleNavGroup = React.useCallback((label: string) => {
    setCollapsedNavGroups((current) => {
      const next = new Set(current)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return next
    })
  }, [])

  const toggleSubMenu = React.useCallback((key: string, currentlyOpen: boolean) => {
    setExpandedSubMenus((current) => ({
      ...current,
      [key]: !currentlyOpen,
    }))
  }, [])

  const sidebarContent = (
    <>
      {/* TypeSafe Console Sidebar Header: Brand left, collapse toggle right */}
      <div className={cn('flex h-14 shrink-0 items-center justify-between px-3', collapsed && 'justify-center px-2')}>
        {!collapsed ? (
          <Link
            href="/dashboard"
            onClick={() => beginNavigation('/dashboard')}
            onMouseEnter={() => router.prefetch('/dashboard')}
            onFocus={() => router.prefetch('/dashboard')}
            className="flex items-center whitespace-nowrap transition-opacity hover:opacity-85 active:opacity-70"
            aria-label="Go to Home"
            title="Home"
          >
            <BrandWordmark
              className="text-[14px]"
              markClassName={cn('h-5 w-5', showProBrand && 'rounded-none')}
              markSrc={showProBrand ? '/feedbacks.dev_pro_monthly.svg' : undefined}
              markAnchor
              uppercase
              intro
            />
          </Link>
        ) : null}
        <Button
          variant="ghost"
          size="icon"
          className="h-11 w-11 shrink-0 text-muted-foreground hover:text-foreground md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="hidden h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground md:flex"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeft className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </Button>
      </div>

      {/* Minimal hairline Project Switcher */}
      {visibleProjects.length > 0 && !collapsed && (
        <div data-tour="project-switcher" className="shrink-0 border-b border-border/60 px-2.5 pb-2.5" ref={dropdownRef}>
          <button
            onClick={() => setProjectOpen(!projectOpen)}
            aria-expanded={projectOpen}
            aria-label="Switch project"
            className={cn(
              'group flex h-9 w-full cursor-pointer items-center justify-between rounded-md border border-border bg-card px-2.5 text-left text-[13px] shadow-[0_1px_2px_rgba(23,25,35,0.05)]',
              'transition-colors duration-150 hover:border-input hover:bg-surface-overlay',
              projectOpen && 'border-lapis/50 bg-surface-overlay ring-1 ring-ring/20'
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-flamingo/25 text-xs leading-none">
                {projectIcon(currentProject)}
              </span>
              <span className="truncate font-medium text-foreground">
                {currentProject?.name ?? 'Select project'}
              </span>
            </span>
            {projectOpen ? (
              <ChevronUp className="ml-1.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronDown className="ml-1.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            )}
          </button>

          <div
            className={cn(
              'overflow-hidden transition-[grid-template-rows] duration-200 [transition-timing-function:cubic-bezier(0.25,1,0.5,1)]',
              projectOpen ? 'grid grid-rows-[1fr]' : 'grid grid-rows-[0fr]'
            )}
          >
            <div className="min-h-0">
              <div className="mt-1 overflow-hidden border border-border bg-popover shadow-[var(--shadow-float)]">
                {visibleProjects.map((p) => {
                  const isSelected = p.id === resolvedCurrentProjectId
                  const destination = projectDestination(p.id)
                  return (
                    <Link
                      key={p.id}
                      href={destination}
                      onClick={() => {
                        rememberProject(p.id)
                        beginNavigation(destination)
                        setProjectOpen(false)
                      }}
                      onMouseEnter={() => router.prefetch(destination)}
                      onFocus={() => router.prefetch(destination)}
                      className={cn(
                        'flex min-h-9 items-center justify-between px-2.5 py-1.5 text-[13px]',
                        'transition-colors duration-100 hover:bg-lapis-soft hover:text-lapis',
                        isSelected && 'bg-foreground/[0.06] font-medium text-foreground'
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span aria-hidden="true" className="flex h-4 w-4 shrink-0 items-center justify-center text-xs leading-none">
                          {projectIcon(p)}
                        </span>
                        <span className="truncate">{p.name}</span>
                      </span>
                      {pendingHref === destination ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-lapis" />
                      ) : isSelected && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-lapis" />
                      )}
                    </Link>
                  )
                })}
                <div className="border-t border-border p-1">
                  <Link
                    href="/projects"
                    onClick={() => beginNavigation('/projects')}
                    className="flex min-h-8 items-center px-2 text-xs text-muted-foreground transition-colors hover:bg-lapis-soft hover:text-lapis"
                  >
                    <FolderCog className="mr-2 h-3.5 w-3.5" /> Manage projects
                  </Link>
                  <Link
                    href="/projects/new"
                    onClick={() => beginNavigation('/projects/new')}
                    className="flex min-h-8 items-center px-2 text-xs font-medium text-lapis transition-colors hover:bg-lapis-soft"
                  >
                    <Plus className="mr-2 h-3.5 w-3.5" /> New project
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {visibleProjects.length === 0 && !collapsed && (
        <div className="shrink-0 space-y-1.5 border-b border-border/60 px-2.5 pb-2.5">
          <Link
            href="/projects/new"
            onClick={() => beginNavigation('/projects/new')}
            onMouseEnter={() => router.prefetch('/projects/new')}
            onFocus={() => router.prefetch('/projects/new')}
            className="flex h-9 items-center gap-2 border border-border bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-85 active:scale-[0.98]"
          >
            {pendingHref === '/projects/new' ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5 shrink-0" />
            )}
            Create first project
          </Link>
          <p className="px-0.5 text-[11px] leading-snug text-muted-foreground">
            Create a project to unlock Inbox, Signals, Form Studio, and Install.
          </p>
        </div>
      )}

      {/* Primary TypeSafe Console Navigation */}
      <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-4 pt-2">
        <div>
          {primaryNavGroups.map((group, groupIndex) => {
            const groupLabel = group.label
            const groupCollapsed = Boolean(groupLabel && collapsedNavGroups.has(groupLabel))
            const groupCanCollapse = Boolean(groupLabel && group.items.length > 1)

            return (
              <div key={groupLabel || 'home'}>
                {groupIndex > 0 ? (
                  <div
                    aria-hidden="true"
                    className={cn(
                      collapsed
                        ? 'mx-auto my-2 h-px w-5 bg-border/80'
                        : 'mx-2 my-2 h-px bg-border/70',
                    )}
                  />
                ) : null}
                {!collapsed && group.label && (
                  groupCanCollapse ? (
                    <button
                      type="button"
                      onClick={() => toggleNavGroup(group.label!)}
                      className="mb-1 flex h-7 w-full items-center justify-between rounded-md px-2.5 text-left transition-colors hover:bg-foreground/[0.04] focus-visible:outline focus-visible:outline-2 focus-visible:outline-transparent focus-visible:ring-2 focus-visible:ring-ring/40"
                      aria-expanded={!groupCollapsed}
                      aria-label={`${groupCollapsed ? 'Expand' : 'Collapse'} ${group.label}`}
                    >
                      <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground/80">
                        {group.label}
                      </span>
                      <span className="flex items-center gap-1.5">
                        {groupCollapsed ? (
                          <span className="font-mono text-[10px] tabular-nums text-muted-foreground/60">
                            {group.items.length}
                          </span>
                        ) : null}
                        <ChevronDown className={cn('h-3 w-3 text-muted-foreground/65 transition-transform duration-150', groupCollapsed && '-rotate-90')} />
                      </span>
                    </button>
                  ) : (
                    <div className="mb-1 flex h-7 items-center px-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground/80">
                        {group.label}
                      </p>
                    </div>
                  )
                )}
                {collapsed || !groupCollapsed ? (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                  const projectTab = item.projectTab
                  const itemUnreadCount = item.tourId === 'nav-feedback' ? unreadCount : 0
                  const scopedHref = projectTab && currentProject
                    ? projectTab === 'home'
                      ? `/projects/${encodeURIComponent(currentProject.id)}`
                      : getProjectRoute(currentProject.id, projectTab as Parameters<typeof getProjectRoute>[1])
                    : projectTab
                      ? `/project-required?feature=${encodeURIComponent(item.label)}`
                    : item.href
                  const activeProjectSection = getProjectRouteSection(pathname)
                  const isActive = projectTab
                    ? projectTab === 'home'
                      ? Boolean(currentProject && pathname === `/projects/${encodeURIComponent(currentProject.id)}` && !searchParams.get('tab'))
                      : activeProjectSection === projectTab
                    : item.exact
                      ? pathname === item.href
                      : pathname === item.href || pathname.startsWith(item.href + '/')
                  const isBoardRow = projectTab === 'board'
                  const liveBoardSlug = isBoardRow && currentProject ? boardSlugs[currentProject.id] : undefined
                  const hasChildren = Boolean(item.children && item.children.length > 0 && (!projectTab || currentProject))
                  const isSubMenuOpen = hasChildren
                    ? (expandedSubMenus[item.tourId] ?? isActive)
                    : false
                  const rowContent = (
                    <Link
                      key={item.href}
                      href={scopedHref}
                      data-tour={item.tourId}
                      data-active={isActive ? 'true' : undefined}
                      title={collapsed ? item.label : undefined}
                      aria-label={collapsed
                        ? itemUnreadCount > 0
                          ? `${item.label}, ${itemUnreadCount} unread`
                          : item.label
                        : undefined}
                      aria-current={isActive ? 'page' : undefined}
                      target={item.external ? '_blank' : undefined}
                      rel={item.external ? 'noopener noreferrer' : undefined}
                      onClick={() => {
                        if (!item.external) beginNavigation(scopedHref)
                        if (hasChildren) {
                          setExpandedSubMenus((current) => ({ ...current, [item.tourId]: true }))
                        }
                      }}
                      onMouseEnter={() => { if (!item.external) router.prefetch(scopedHref) }}
                      onFocus={() => { if (!item.external) router.prefetch(scopedHref) }}
                      className={cn(
                        'group relative flex min-h-9 flex-1 min-w-0 items-center gap-2.5 rounded-md py-1.5 text-[13.5px] md:min-h-8',
                        'transition-colors duration-150',
                        collapsed ? 'justify-center px-2' : 'px-2.5',
                        isActive
                          ? 'border-l-2 border-lapis bg-lapis-soft/75 font-medium text-lapis'
                          : 'border-l-2 border-transparent text-foreground/75 hover:bg-card/80 hover:text-foreground dark:hover:bg-surface-raised/70',
                      )}
                    >
                      {pendingHref === scopedHref ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-lapis" />
                      ) : (
                        <item.icon className={cn('h-4 w-4 shrink-0 transition-colors duration-150', isActive ? 'text-lapis' : 'text-muted-foreground group-hover:text-lapis')} />
                      )}
                      {!collapsed && <span className="truncate">{item.label}</span>}
                      {!collapsed && item.proBadge && !hasPaidPlan ? (
                        <span className="ml-auto border border-lapis/40 bg-lapis-soft/75 px-1.5 py-0.2 font-mono text-[9px] font-bold uppercase tracking-wider text-lapis">
                          PRO
                        </span>
                      ) : null}
                      {itemUnreadCount > 0 ? (
                        <>
                          <span
                            aria-hidden="true"
                            className={cn(
                              'flex h-4 min-w-4 items-center justify-center bg-[#F386A1] px-1 font-mono text-[10px] font-semibold tabular-nums text-[#141414]',
                              collapsed ? 'absolute right-0.5 top-0.5 text-[9px]' : 'ml-auto',
                            )}
                          >
                            {itemUnreadCount > 99 ? '99+' : itemUnreadCount}
                          </span>
                          {!collapsed ? <span className="sr-only">{itemUnreadCount} unread feedbacks</span> : null}
                        </>
                      ) : null}
                      {!collapsed && item.external ? <ExternalLink className="ml-auto h-3 w-3 shrink-0 opacity-60" /> : null}
                    </Link>
                  )

                  if (!collapsed && (hasChildren || liveBoardSlug)) {
                    const subItems = item.children || []
                    const anySubMatched = isActive && subItems.some((sub) => {
                      if (sub.matchSubpath) return pathname.endsWith(sub.matchSubpath)
                      if (sub.matchQuery) {
                        const actualVal = sub.matchQuery[0] === 'panel'
                          ? (boardPanelOverride ?? searchParams.get('panel'))
                          : searchParams.get(sub.matchQuery[0])
                        return actualVal === sub.matchQuery[1]
                      }
                      return false
                    })
                    return (
                      <div key={item.href} className="space-y-0.5">
                        <div className="flex items-center gap-0.5">
                          {rowContent}
                          {liveBoardSlug ? (
                            <a
                              href={`/p/${liveBoardSlug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`View live board (/p/${liveBoardSlug})`}
                              title={`Open live board (/p/${liveBoardSlug})`}
                              className="flex h-8 w-7 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-lapis-soft hover:text-lapis"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          ) : null}
                          {hasChildren ? (
                            <button
                              type="button"
                              aria-expanded={isSubMenuOpen}
                              aria-label={`${isSubMenuOpen ? 'Collapse' : 'Expand'} ${item.label} sub-menu`}
                              onClick={() => toggleSubMenu(item.tourId, isSubMenuOpen)}
                              className="flex h-8 w-7 shrink-0 items-center justify-center text-muted-foreground/75 transition-colors hover:bg-lapis-soft hover:text-lapis"
                            >
                              <ChevronRight
                                className={cn(
                                  'h-3.5 w-3.5 transition-transform duration-150',
                                  isSubMenuOpen && 'rotate-90 text-lapis',
                                )}
                              />
                            </button>
                          ) : null}
                        </div>

                        {hasChildren ? (
                          <div
                            className={cn(
                              'grid transition-[grid-template-rows] duration-200 [transition-timing-function:cubic-bezier(0.25,1,0.5,1)]',
                              isSubMenuOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
                            )}
                          >
                            <div className="min-h-0 overflow-hidden">
                              <div className="ml-4 mt-0.5 space-y-0.5 border-l border-border/90 pl-2.5 pb-1">
                                {subItems.map((sub) => {
                                  const subHref = sub.subpath
                                    ? `${scopedHref}${sub.subpath}`
                                    : sub.query
                                      ? `${scopedHref}${scopedHref.includes('?') ? '&' : '?'}${sub.query}`
                                      : scopedHref
                                  const subActive = isActive && (
                                    sub.matchSubpath
                                      ? pathname.endsWith(sub.matchSubpath)
                                      : (sub.matchQuery
                                          ? (sub.matchQuery[0] === 'panel'
                                              ? (boardPanelOverride ?? searchParams.get('panel'))
                                              : searchParams.get(sub.matchQuery[0])) === sub.matchQuery[1]
                                          : false)
                                        || Boolean(sub.defaultWhenNoQuery && !anySubMatched)
                                  )
                                  return (
                                    <Link
                                      key={sub.id}
                                      href={subHref}
                                      aria-current={subActive ? 'page' : undefined}
                                      onClick={(event) => {
                                        if (isActive && projectTab === 'board' && sub.matchQuery?.[0] === 'panel') {
                                          event.preventDefault()
                                          const nextPanel = sub.matchQuery[1]
                                          window.history.replaceState(null, '', subHref)
                                          setBoardPanelOverride(nextPanel)
                                          setMobileOpen(false)
                                          window.dispatchEvent(new CustomEvent('feedbacks:board-panel-select', { detail: { panel: nextPanel } }))
                                          return
                                        }
                                        beginNavigation(subHref)
                                      }}
                                      onMouseEnter={() => router.prefetch(subHref)}
                                      className={cn(
                                        'flex min-h-7 items-center justify-between gap-2 px-2 py-1 text-[12px] transition-colors duration-150',
                                        subActive
                                          ? 'bg-lapis-soft/70 font-medium text-lapis'
                                          : 'text-muted-foreground hover:bg-lapis-soft/60 hover:text-foreground',
                                      )}
                                    >
                                      <span className="truncate">{sub.label}</span>
                                      {subActive ? (
                                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-lapis" aria-hidden="true" />
                                      ) : null}
                                    </Link>
                                  )
                                })}
                                {liveBoardSlug ? (
                                  <a
                                    href={`/p/${liveBoardSlug}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex min-h-7 items-center justify-between gap-2 px-2 py-1 text-[12px] text-muted-foreground transition-colors duration-150 hover:bg-lapis-soft/60 hover:text-lapis"
                                  >
                                    <span className="truncate">Open Live Page</span>
                                    <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
                                  </a>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    )
                  }
                  return rowContent
                    })}
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </nav>

      {/* Bottom-Anchored Project Settings + Secondary Links + Active Early Adopter Banner */}
      <div className="mt-auto shrink-0 border-t border-border/70 px-2 pb-1 pt-2">
        <div className="space-y-0.5">
          {(() => {
            const settingsHref = currentProject
              ? getProjectRoute(currentProject.id, 'settings')
              : `/project-required?feature=${encodeURIComponent(projectSettingsNavItem.label)}`
            const settingsActive = getProjectRouteSection(pathname) === 'settings'
            return (
              <Link
                href={settingsHref}
                data-tour={projectSettingsNavItem.tourId}
                data-active={settingsActive ? 'true' : undefined}
                title={collapsed ? projectSettingsNavItem.label : undefined}
                aria-label={collapsed ? projectSettingsNavItem.label : undefined}
                aria-current={settingsActive ? 'page' : undefined}
                onClick={() => beginNavigation(settingsHref)}
                onMouseEnter={() => router.prefetch(settingsHref)}
                onFocus={() => router.prefetch(settingsHref)}
                className={cn(
                  'group mb-1 flex min-h-9 items-center gap-2.5 border-b border-border/60 pb-2 pt-1.5 text-[13px] transition-colors duration-150 md:min-h-8',
                  collapsed ? 'justify-center px-2' : 'px-2.5',
                  settingsActive
                    ? 'border-l-2 border-lapis bg-lapis-soft/75 font-medium text-lapis'
                    : 'border-l-2 border-transparent text-foreground/75 hover:bg-lapis-soft hover:text-lapis',
                )}
              >
                {pendingHref === settingsHref ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-lapis" />
                ) : (
                  <projectSettingsNavItem.icon className={cn('h-4 w-4 shrink-0 transition-colors', settingsActive ? 'text-lapis' : 'text-muted-foreground group-hover:text-lapis')} />
                )}
                {!collapsed && <span className="truncate">{projectSettingsNavItem.label}</span>}
              </Link>
            )
          })()}
          {earlyAdopterProgramme && programmeSummary && !['removed', 'completed'].includes(earlyAdopterProgramme.status) ? (
            <Link
              href="/early-adopter"
              onClick={() => beginNavigation('/early-adopter')}
              title={collapsed ? `Early Adopter Programme. ${programmeSummary.detail}` : undefined}
              aria-label={collapsed ? `Early Adopter Programme. ${programmeSummary.detail}` : undefined}
              className={cn(
                'early-adopter-sidebar-item group relative mb-1 flex min-h-9 items-center gap-2.5 overflow-hidden border border-border bg-card py-1.5 text-xs transition-colors hover:bg-surface-raised',
                collapsed ? 'justify-center px-2' : 'px-2.5',
                programmeSummary.attention && 'early-adopter-sidebar-item-attention',
              )}
            >
              <Sparkles className={cn('relative z-[1] h-4 w-4 shrink-0', programmeSummary.attention ? 'text-rose' : 'text-muted-foreground group-hover:text-foreground')} />
              {!collapsed ? (
                <span className="relative z-[1] min-w-0 leading-tight">
                  <span className="block truncate font-medium text-foreground">Early Adopter Programme</span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{programmeSummary.detail}</span>
                </span>
              ) : null}
            </Link>
          ) : null}
          {bottomNavItems
            .filter((item) => item.href !== '/invites' || !earlyAdopterProgrammeActive)
            .map((item) => {
              const isActive = !item.external && (pathname === item.href || pathname.startsWith(item.href + '/'))
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  data-tour={item.tourId}
                  title={collapsed ? item.label : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  target={item.external ? '_blank' : undefined}
                  rel={item.external ? 'noopener noreferrer' : undefined}
                  onClick={() => { if (!item.external) beginNavigation(item.href) }}
                  className={cn(
                    'group flex min-h-8 items-center gap-2.5 rounded-md py-1.5 text-[13px] transition-colors duration-150',
                    collapsed ? 'justify-center px-2' : 'px-2.5',
                    isActive
                      ? 'border-l-2 border-lapis bg-lapis-soft/75 font-medium text-lapis'
                      : 'border-l-2 border-transparent text-foreground/70 hover:bg-lapis-soft hover:text-lapis',
                  )}
                >
                  {pendingHref === item.href ? <Loader2 className="h-4 w-4 animate-spin text-lapis" /> : <item.icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-lapis' : 'text-muted-foreground group-hover:text-lapis')} />}
                  {!collapsed && <span className="truncate">{item.label}</span>}
                  {!collapsed && item.external ? <ExternalLink className="ml-auto h-3 w-3 opacity-60" /> : null}
                </Link>
              )
            })}
        </div>
      </div>

      {/* Sidebar Footer: Icon-Only Theme Switcher + Plan Card + Account Popover */}
      <div className="shrink-0 space-y-2 p-2 pb-3">
        <div data-tour="theme-switcher">
          <ThemeToggle collapsed={collapsed} className="w-full" />
        </div>

        {!collapsed && !hasPaidPlan && (
          <Link
            href="/billing?intent=pro"
            onClick={() => beginNavigation('/billing?intent=pro')}
            className="group block border border-border bg-card px-3 py-2.5 transition-[background-color,border-color,color,box-shadow,transform] hover:border-lapis/60 hover:bg-surface-raised active:scale-[0.99]"
          >
            <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span className="font-medium">{planUsage?.planLabel || 'Free'} plan</span>
              <span className="inline-flex items-center gap-1 border border-primary bg-primary px-2 py-0.5 font-mono text-[10px] font-semibold text-primary-foreground transition-opacity group-hover:opacity-90">
                Upgrade
                <ArrowUpRight className="h-2.5 w-2.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <p className="text-base font-medium tracking-[-0.02em] text-foreground tabular-nums">
                {planUsage?.feedbackMonthlyLimit
                  ? `${planUsage.feedbackThisMonth} / ${planUsage.feedbackMonthlyLimit} mo`
                  : 'Unlimited'}
              </p>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-lapis" />
            </div>
          </Link>
        )}

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className={cn(
                'flex w-full items-center gap-2.5 rounded-md p-1.5 text-left transition-colors hover:bg-foreground/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
                collapsed && 'justify-center p-1',
              )}
              aria-label={`Open account menu for ${displayName}`}
              title={user.email || displayName}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-flamingo/30 font-logo text-xs font-semibold text-foreground dark:bg-rose/30">
                {displayName[0].toUpperCase()}
              </span>
              {!collapsed ? (
                <>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-[13px] font-medium text-foreground">{displayName}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {showProBrand ? 'Pro workspace' : 'Free workspace'} · {visibleProjects.length} {visibleProjects.length === 1 ? 'project' : 'projects'}
                    </span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                </>
              ) : null}
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              side={collapsed ? 'right' : 'top'}
              align={collapsed ? 'end' : 'start'}
              sideOffset={8}
              collisionPadding={16}
              className="z-[70] max-h-[min(420px,var(--radix-dropdown-menu-content-available-height,calc(100dvh-32px)))] w-[268px] overflow-y-auto border border-border bg-popover p-1.5 text-popover-foreground shadow-[var(--shadow-float)]"
            >
              <div className="px-2.5 py-2">
                <p className="truncate text-sm font-medium text-foreground">{displayName}</p>
                {user.email ? <p className="mt-0.5 truncate text-xs text-muted-foreground">{user.email}</p> : null}
              </div>

              <DropdownMenu.Separator className="my-1 h-px bg-border" />

              {!showProBrand ? (
                <DropdownMenu.Item asChild>
                  <Link
                    href="/billing?intent=pro"
                    onClick={() => beginNavigation('/billing?intent=pro')}
                    className="mb-1 flex min-h-8 cursor-pointer items-center gap-2.5 bg-primary px-2.5 text-xs font-medium text-primary-foreground outline-none transition-opacity hover:opacity-90"
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    Upgrade to Pro ($19/mo flat)
                  </Link>
                </DropdownMenu.Item>
              ) : null}

              {accountMenuItems.map((item) => (
                <DropdownMenu.Item key={item.href} asChild>
                  <Link
                    href={item.href}
                    data-tour={item.tourId}
                    target={item.external ? '_blank' : undefined}
                    rel={item.external ? 'noopener noreferrer' : undefined}
                    onClick={() => { if (!item.external) beginNavigation(item.href) }}
                    className="flex min-h-8 cursor-pointer items-center gap-2.5 px-2.5 text-[13px] outline-none transition-colors focus:bg-lapis-soft focus:text-lapis"
                  >
                    <item.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="flex-1">{item.label}</span>
                  </Link>
                </DropdownMenu.Item>
              ))}

              <DropdownMenu.Item asChild>
                <Link
                  href="/onboarding"
                  onClick={() => beginNavigation('/onboarding')}
                  className="flex min-h-8 cursor-pointer items-center gap-2.5 px-2.5 text-[13px] outline-none transition-colors focus:bg-lapis-soft focus:text-lapis"
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-lapis" />
                  Personalized setup
                </Link>
              </DropdownMenu.Item>

              <DropdownMenu.Item asChild>
                <Link
                  href="/tutorials"
                  onClick={() => beginNavigation('/tutorials')}
                  className="flex min-h-8 cursor-pointer items-center gap-2.5 px-2.5 text-[13px] outline-none transition-colors focus:bg-lapis-soft focus:text-lapis"
                >
                  <Library className="h-4 w-4 shrink-0 text-muted-foreground" />
                  Interactive tutorials
                </Link>
              </DropdownMenu.Item>

              <DropdownMenu.Item asChild>
                <Link
                  href="/dashboard?tour=1"
                  data-tour="take-product-tour"
                  onClick={() => {
                    if (pathname === '/dashboard') window.dispatchEvent(new CustomEvent('feedbacks:start-product-tour'))
                    beginNavigation('/dashboard?tour=1')
                  }}
                  className="flex min-h-8 cursor-pointer items-center gap-2.5 px-2.5 text-[13px] outline-none transition-colors focus:bg-lapis-soft focus:text-lapis"
                >
                  <CircleHelp className="h-4 w-4 shrink-0 text-muted-foreground" />
                  Product tour
                </Link>
              </DropdownMenu.Item>

              <DropdownMenu.Item asChild>
                <button
                  id="feedbacks-dev-account-feedback"
                  type="button"
                  onClick={() => {
                    const api = (window as Window & { Feedbacks?: { open?: () => void } }).Feedbacks
                    if (typeof api?.open === 'function') api.open()
                  }}
                  className="flex min-h-8 w-full cursor-pointer items-center gap-2.5 px-2.5 text-left text-[13px] outline-none transition-colors focus:bg-lapis-soft focus:text-lapis"
                >
                  <MessageSquareText className="h-4 w-4 shrink-0 text-muted-foreground" />
                  Send feedback
                </button>
              </DropdownMenu.Item>

              <DropdownMenu.Separator className="my-1 h-px bg-border" />

              <DropdownMenu.Item asChild>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="flex min-h-8 w-full cursor-pointer items-center gap-2.5 px-2.5 text-left text-[13px] text-destructive outline-none transition-colors focus:bg-destructive/10"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  Sign out
                </button>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </>
  )

  return (
    <>
      {/* Mobile top bar */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface-sidebar px-3 md:hidden">
        <div className="flex min-w-0 items-center gap-1.5">
          <Button
            ref={mobileMenuButtonRef}
            variant="ghost"
            size="icon"
            className="h-11 w-11 shrink-0"
            onClick={() => {
              setCollapsed(false)
              setMobileOpen(!mobileOpen)
            }}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation-drawer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </Button>
          <Link
            href="/dashboard"
            onClick={() => beginNavigation('/dashboard')}
            className="min-w-0 shrink truncate font-semibold transition-opacity active:opacity-70"
            aria-label="Go to Home"
          >
            <BrandWordmark
              className="text-[14px]"
              markClassName="h-5 w-5"
              markSrc={showProBrand ? '/feedbacks.dev_pro_monthly.svg' : undefined}
              markAnchor
              uppercase
            />
          </Link>
          {currentProject ? (
            <button
              type="button"
              onClick={() => {
                setCollapsed(false)
                setMobileOpen(true)
              }}
              className="hidden max-w-[110px] truncate border border-border bg-background px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground sm:inline-block"
              title={`Active project: ${currentProject.name}`}
            >
              {currentProject.name}
            </button>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11"
            onClick={() => window.dispatchEvent(new CustomEvent('feedbacks:open-command-palette'))}
            aria-label="Open command search"
            title="Search (⌘K)"
          >
            <Search className="h-4 w-4" />
          </Button>
          <ThemeToggle className="hidden h-8 sm:inline-flex" />
          <Button
            variant="ghost"
            size="sm"
            className="h-10 gap-1.5 border border-border bg-background px-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-foreground hover:border-lapis/50 hover:bg-lapis-soft hover:text-lapis"
            onClick={() => window.dispatchEvent(new CustomEvent('feedbacks:toggle-context-rail'))}
            aria-label="Toggle Agent Dock"
            title="Agent Dock"
          >
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-live" />
            <PanelRight className="h-3.5 w-3.5" />
            <span>Agent</span>
          </Button>
        </div>
      </div>

      {/* Mobile overlay */}
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-200 md:hidden',
          mobileOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        )}
        onClick={() => setMobileOpen(false)}
      />

      {/* Mobile drawer */}
      {mobileOpen && (
        <aside
          ref={mobileDrawerRef}
          id="mobile-navigation-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Main navigation"
          className="fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-surface-sidebar md:hidden"
        >
          {sidebarContent}
        </aside>
      )}

      {/* Desktop TypeSafe Console sidebar (256px <-> 52px) */}
      <aside
        className={cn(
          'hidden md:flex md:shrink-0 md:flex-col md:border-r md:border-border md:bg-surface-sidebar',
          'transition-[width] duration-200 [transition-timing-function:cubic-bezier(0.25,1,0.5,1)]',
          collapsed ? 'md:w-[52px]' : 'md:w-[256px]'
        )}
      >
        {sidebarContent}
      </aside>
    </>
  )
}
