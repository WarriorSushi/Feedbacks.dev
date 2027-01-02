'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import { ModalPortal } from '@/components/ui/modal-portal'
import { useDialogFocusTrap } from '@/hooks/use-dialog-focus-trap'
import { generateInstallSnippets } from '@feedbacks/shared'
import {
  Bot,
  ChevronRight,
  ClipboardPenLine,
  Code2,
  Copy,
  CreditCard,
  Globe,
  House,
  Inbox,
  Keyboard,
  Link2,
  Megaphone,
  Moon,
  Palette,
  Play,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Webhook,
  X,
  Zap,
} from 'lucide-react'
import { getProjectPublishableKey } from '@/lib/project-api-keys'
import { CURRENT_PROJECT_COOKIE } from '@/lib/project-selection'
import { persistSharedAppearance } from '@/lib/appearance'
import { dispatchOpenShortcutsModal } from '@/lib/console-context-bridge'
import { toast } from '@/hooks/use-toast'

type CommandGroup = 'Instant Actions' | 'Navigation' | 'Settings & Deep Links' | 'Switch Project'

type CommandItem = {
  id: string
  group: CommandGroup
  label: string
  hint: string
  href?: string
  action?: () => void | Promise<void>
  icon: React.ComponentType<{ className?: string }>
  keywords: string
  shortcut?: string
}

export function CommandPalette({
  currentProjectId,
  projects,
  boardSlugs = {},
  appOrigin = 'https://app.feedbacks.dev',
}: {
  currentProjectId?: string
  projects: Array<{ id: string; name: string }>
  boardSlugs?: Record<string, string>
  appOrigin?: string
}) {
  const router = useRouter()
  const { resolvedTheme, setTheme } = useTheme()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [selectedIndex, setSelectedIndex] = React.useState(0)
  const [liveProjects, setLiveProjects] = React.useState(projects)
  const [activeProjectId, setActiveProjectId] = React.useState(currentProjectId)
  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const dialogRef = React.useRef<HTMLDivElement | null>(null)
  const closePalette = React.useCallback(() => setOpen(false), [])

  useDialogFocusTrap({
    open,
    containerRef: dialogRef,
    onClose: closePalette,
    initialFocusRef: inputRef,
    lockBodyScroll: true,
  })

  React.useEffect(() => {
    setLiveProjects(projects)
  }, [projects])

  React.useEffect(() => {
    setActiveProjectId(currentProjectId)
  }, [currentProjectId])

  React.useEffect(() => {
    const onCreated = (event: Event) => {
      const created = (event as CustomEvent<{ project?: { id?: string; name?: string } }>).detail?.project
      if (!created?.id || !created.name) return
      setLiveProjects((prev) =>
        prev.some((p) => p.id === created.id) ? prev : [{ id: created.id!, name: created.name! }, ...prev],
      )
      setActiveProjectId(created.id)
    }
    const onUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ projectId?: string; name?: string }>).detail
      if (!detail?.projectId || !detail.name) return
      setLiveProjects((prev) => prev.map((p) => (p.id === detail.projectId ? { ...p, name: detail.name! } : p)))
    }
    const onDeleted = (event: Event) => {
      const deletedId = (event as CustomEvent<{ projectId?: string }>).detail?.projectId
      if (!deletedId) return
      setLiveProjects((prev) => {
        const next = prev.filter((p) => p.id !== deletedId)
        setActiveProjectId((curr) => (curr === deletedId ? next[0]?.id : curr))
        return next
      })
    }
    const onSelected = (event: Event) => {
      const nextId = (event as CustomEvent<{ projectId?: string }>).detail?.projectId
      if (nextId) setActiveProjectId(nextId)
    }
    window.addEventListener('feedbacks:project-created', onCreated)
    window.addEventListener('feedbacks:project-updated', onUpdated)
    window.addEventListener('feedbacks:project-deleted', onDeleted)
    window.addEventListener('feedbacks:project-selected', onSelected)
    return () => {
      window.removeEventListener('feedbacks:project-created', onCreated)
      window.removeEventListener('feedbacks:project-updated', onUpdated)
      window.removeEventListener('feedbacks:project-deleted', onDeleted)
      window.removeEventListener('feedbacks:project-selected', onSelected)
    }
  }, [])

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((prev) => !prev)
        setQuery('')
        setSelectedIndex(0)
      } else if (e.key === 'Escape' && open) {
        setOpen(false)
      }
    }
    const onCustomOpen = () => {
      setOpen(true)
      setQuery('')
      setSelectedIndex(0)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('feedbacks:open-command-palette', onCustomOpen)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('feedbacks:open-command-palette', onCustomOpen)
    }
  }, [open])

  React.useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => inputRef.current?.focus(), 10)
    return () => window.clearTimeout(timer)
  }, [open])

  const projectId = activeProjectId || liveProjects[0]?.id
  const encodedProjectId = projectId ? encodeURIComponent(projectId) : null
  const activeBoardSlug = projectId ? boardSlugs[projectId] : undefined

  const copyText = React.useCallback(async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast({ title: `${label} copied`, description: text.length > 64 ? `${text.slice(0, 64)}...` : text })
    } catch {
      toast({ title: `Could not copy ${label}`, description: 'Clipboard permission was denied.', variant: 'destructive' })
    }
  }, [])

  const commands = React.useMemo<CommandItem[]>(() => {
    const publishableKey = (() => {
      if (!projectId) return null
      try {
        return getProjectPublishableKey(projectId)
      } catch {
        return null
      }
    })()

    const websiteSnippet = publishableKey
      ? generateInstallSnippets({ projectKey: publishableKey, appOrigin }).find((s) => s.label === 'Website')?.code || ''
      : ''

    const mcpUrl = `${appOrigin}/api/mcp`
    const publicBoardUrl = activeBoardSlug ? `https://www.feedbacks.dev/p/${activeBoardSlug}` : null
    const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark'

    const instantActions: CommandItem[] = [
      ...(publishableKey
        ? [
            {
              id: 'copy-pub-key',
              group: 'Instant Actions' as const,
              label: 'Copy Publishable Key',
              hint: `Browser-safe key (${publishableKey.slice(0, 14)}...)`,
              icon: Copy,
              keywords: 'copy key publishable fb_pub token',
              action: () => copyText(publishableKey, 'Publishable key'),
            },
            {
              id: 'copy-embed-snippet',
              group: 'Instant Actions' as const,
              label: 'Copy Website Embed Snippet',
              hint: 'Paste once into your HTML or root layout',
              icon: Code2,
              keywords: 'copy embed snippet script html install',
              action: () => copyText(websiteSnippet, 'Embed snippet'),
            },
          ]
        : []),
      {
        id: 'copy-mcp-url',
        group: 'Instant Actions',
        label: 'Copy Remote MCP Endpoint',
        hint: mcpUrl,
        icon: Bot,
        keywords: 'copy mcp url endpoint claude cursor',
        action: () => copyText(mcpUrl, 'Remote MCP endpoint'),
      },
      ...(publicBoardUrl
        ? [
            {
              id: 'copy-board-url',
              group: 'Instant Actions' as const,
              label: 'Copy Live Public Board URL',
              hint: publicBoardUrl,
              icon: Globe,
              keywords: 'copy board url public link slug',
              action: () => copyText(publicBoardUrl, 'Public board URL'),
            },
          ]
        : []),
      ...(projectId
        ? [
            {
              id: 'send-live-test',
              group: 'Instant Actions' as const,
              label: 'Send Live Test Feedback',
              hint: 'Insert a sample bug with Flight-Recorder & MRR',
              icon: Zap,
              keywords: 'send test feedback sample ping verify',
              action: async () => {
                try {
                  const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/test-feedback`, { method: 'POST' })
                  const payload = (await res.json().catch(() => null)) as { id?: string; error?: string } | null
                  if (!res.ok || !payload?.id) throw new Error(payload?.error || 'Could not send test feedback.')
                  window.dispatchEvent(new CustomEvent('feedbacks:submitted', { detail: { id: payload.id } }))
                  window.dispatchEvent(new CustomEvent('feedbacks:unread-count-changed'))
                  toast({ title: 'Test feedback sent', description: 'Opening the new item in Inbox.' })
                  router.push(`/feedback/${payload.id}`)
                } catch (err) {
                  toast({
                    title: 'Test feedback failed',
                    description: err instanceof Error ? err.message : 'Please try again.',
                    variant: 'destructive',
                  })
                }
              },
            },
          ]
        : []),
      {
        id: 'toggle-copilot',
        group: 'Instant Actions',
        label: 'Toggle Agent Dock Rail',
        hint: 'Show or hide live prompts, MCP configs & test ping',
        icon: Sparkles,
        shortcut: '⌘.',
        keywords: 'agent dock copilot rail sidebar ai toggle right',
        action: () => window.dispatchEvent(new CustomEvent('feedbacks:toggle-context-rail')),
      },
      {
        id: 'toggle-theme',
        group: 'Instant Actions',
        label: `Switch to ${nextTheme === 'dark' ? 'Dark' : 'Light'} Mode`,
        hint: 'Toggle console appearance across tabs',
        icon: nextTheme === 'dark' ? Moon : Sun,
        keywords: 'theme dark light mode appearance',
        action: () => {
          setTheme(nextTheme)
          persistSharedAppearance(nextTheme)
        },
      },
      {
        id: 'open-shortcuts',
        group: 'Instant Actions',
        label: 'Open Keyboard Shortcuts',
        hint: 'View all Inbox, Detail & Global shortcuts',
        icon: Keyboard,
        shortcut: '?',
        keywords: 'keyboard shortcuts hotkeys help cheatsheet',
        action: () => dispatchOpenShortcutsModal(),
      },
    ]

    const navigation: CommandItem[] = [
      { id: 'dashboard', group: 'Navigation', label: 'Home', hint: 'Metrics, setup checklist & rotating ASCII signal stream', href: '/dashboard', icon: House, keywords: 'home dashboard overview' },
      { id: 'inbox', group: 'Navigation', label: 'Inbox', hint: 'Keyboard-first triage & Flight-Recorder telemetry', href: encodedProjectId ? `/feedback?projectId=${encodedProjectId}` : '/feedback', icon: Inbox, keywords: 'inbox feedback bugs ideas triage' },
      { id: 'signals', group: 'Navigation', label: 'AI Signals', hint: 'MRR-ranked clusters & Agent Fix Specs', href: encodedProjectId ? `/signals?projectId=${encodedProjectId}` : '/signals', icon: Sparkles, keywords: 'signals clusters ai mrr agent fix spec top issues' },
      { id: 'analytics', group: 'Navigation', label: 'Product Analytics', hint: '7d-365d velocity, URL bug heatmaps, MRR & CSV/JSON export', href: encodedProjectId ? `/analytics?projectId=${encodedProjectId}` : '/analytics', icon: Sparkles, keywords: 'analytics stats charts trends export csv json mrr' },
      { id: 'onboarding', group: 'Navigation', label: 'Personalized Setup (9 Steps)', hint: 'Tailor AI prompts, widget style & workspace', href: '/onboarding', icon: Sparkles, keywords: 'onboarding welcome setup quiz personalize' },
      { id: 'tutorials', group: 'Navigation', label: 'Interactive Tutorials', hint: '8 real-product spotlight lessons', href: '/tutorials', icon: House, keywords: 'tutorials guides checklist learn' },
      ...(encodedProjectId
        ? [
            { id: 'form', group: 'Navigation' as const, label: 'Form Studio', hint: '12 templates, live preview, colors & custom fields', href: `/projects/${encodedProjectId}/feedback-form`, icon: ClipboardPenLine, keywords: 'form studio customize templates design preview' },
            { id: 'board', group: 'Navigation' as const, label: 'Board Designer', hint: 'Design hero, cover, blocks & publishing', href: `/projects/${encodedProjectId}/board`, icon: Globe, keywords: 'board designer roadmap voting public' },
            { id: 'board-manage', group: 'Navigation' as const, label: 'Manage Public Board', hint: 'See upvotes, posts, replies & moderation', href: `/projects/${encodedProjectId}/board?panel=manage`, icon: Globe, keywords: 'board manage upvotes posts replies moderation' },
            { id: 'updates', group: 'Navigation' as const, label: 'Changelog', hint: 'Publish What’s New release notes', href: `/projects/${encodedProjectId}/release-notes`, icon: Megaphone, keywords: 'changelog updates release notes' },
            { id: 'install', group: 'Navigation' as const, label: 'Install & SDKs', hint: 'Embed snippet, Capture Links, Mobile SDKs & verify', href: `/projects/${encodedProjectId}/install`, icon: Code2, keywords: 'install snippet widget sdk capture link' },
            { id: 'mcp', group: 'Navigation' as const, label: 'Remote MCP & API', hint: '36 tools, OAuth 2.1, scoped keys & live playground', href: `/projects/${encodedProjectId}/api`, icon: Bot, keywords: 'mcp api key oauth 2.1 chatbot claude cursor codex antigravity' },
            { id: 'integrations', group: 'Navigation' as const, label: 'Integrations', hint: 'Slack, Discord, GitHub, Linear, Jira & Stripe/Dodo MRR', href: `/projects/${encodedProjectId}/integrations`, icon: Webhook, keywords: 'webhooks slack discord github linear jira stripe dodo mrr' },
            { id: 'project-settings', group: 'Navigation' as const, label: 'Project Settings', hint: 'Domain, keys & lifecycle', href: `/projects/${encodedProjectId}/settings`, icon: SlidersHorizontal, keywords: 'project settings' },
          ]
        : []),
      { id: 'new-project', group: 'Navigation', label: 'Create New Project', hint: 'Add another product or app', href: '/projects/new', icon: Plus, keywords: 'new create project' },
      { id: 'billing', group: 'Navigation', label: 'Billing & Plan', hint: 'Flat-rate Free / Pro plans', href: '/billing', icon: CreditCard, keywords: 'billing plan upgrade pricing' },
      { id: 'settings', group: 'Navigation', label: 'Account Settings', hint: 'Notifications & security', href: '/settings', icon: Settings, keywords: 'settings account preferences' },
    ]

    const deepLinks: CommandItem[] = encodedProjectId
      ? [
          { id: 'dl-mobile', group: 'Settings & Deep Links', label: 'Mobile SDKs (iOS & Android)', hint: 'React Native, Expo, Flutter, SwiftUI & Compose', href: `/projects/${encodedProjectId}/install?platform=mobile`, icon: Smartphone, keywords: 'mobile ios android flutter react native expo swift kotlin' },
          { id: 'dl-templates', group: 'Settings & Deep Links', label: 'Form Templates (12 presets)', hint: 'Jump directly to templates gallery', href: `/projects/${encodedProjectId}/feedback-form?tab=templates`, icon: ClipboardPenLine, keywords: 'templates presets form gallery' },
          { id: 'dl-colors', group: 'Settings & Deep Links', label: 'Form Colors & Button Style', hint: 'Accent color, header art & style presets', href: `/projects/${encodedProjectId}/feedback-form?tab=design`, icon: Palette, keywords: 'colors style branding button design theme' },
          { id: 'dl-captcha', group: 'Settings & Deep Links', label: 'Captcha & Anti-Spam Protection', hint: 'Turnstile, hCaptcha & placement mode', href: `/projects/${encodedProjectId}/feedback-form?tab=placement`, icon: ShieldCheck, keywords: 'captcha turnstile hcaptcha spam security protection' },
          { id: 'dl-domain', group: 'Settings & Deep Links', label: 'Domain & Allowed Origins', hint: 'Restrict widget origins to your production sites', href: `/projects/${encodedProjectId}/settings#origin-restriction`, icon: Globe, keywords: 'domain origin allowlist restriction cors' },
          { id: 'dl-delete', group: 'Settings & Deep Links', label: 'Delete Project (Danger Zone)', hint: 'Permanently delete project & feedback', href: `/projects/${encodedProjectId}/settings#delete-project`, icon: Trash2, keywords: 'delete remove danger zone archive' },
          { id: 'dl-new-key', group: 'Settings & Deep Links', label: 'Create Scoped MCP / API Key', hint: 'Issue least-privilege key for agents', href: `/projects/${encodedProjectId}/api?newKey=1`, icon: Bot, keywords: 'create api key mcp secret token new' },
          { id: 'dl-playground', group: 'Settings & Deep Links', label: 'Open MCP Playground (36 tools)', hint: 'Test live Remote MCP tools in browser', href: `/projects/${encodedProjectId}/api?playground=1`, icon: Play, keywords: 'playground mcp test tool run' },
          { id: 'dl-capture-links', group: 'Settings & Deep Links', label: 'Zero-Install Capture Links', hint: 'Shareable /report/[token] links with screenshot paste', href: `/projects/${encodedProjectId}/install?section=capture`, icon: Link2, keywords: 'capture link shareable report screenshot zero install qa' },
          { id: 'dl-import', group: 'Settings & Deep Links', label: 'Import Feedbacks (Canny, Featurebase, CSV, GitHub)', hint: 'Migrate existing posts, votes & statuses into Inbox', href: `/feedback?projectId=${encodedProjectId}`, icon: Upload, keywords: 'import migrate canny featurebase userjot csv json github issues' },
          { id: 'dl-draft-note', group: 'Settings & Deep Links', label: 'Draft New Changelog Release Note', hint: 'Open composer for What’s New popup', href: `/projects/${encodedProjectId}/release-notes/new`, icon: Megaphone, keywords: 'draft new release note changelog update' },
        ]
      : []

    const projectSwitches: CommandItem[] = liveProjects.map((p) => ({
      id: `project-${p.id}`,
      group: 'Switch Project',
      label: `Switch to ${p.name}`,
      hint: 'Open project workspace',
      icon: House,
      keywords: `project switch ${p.name.toLowerCase()}`,
      action: () => {
        document.cookie = `${CURRENT_PROJECT_COOKIE}=${encodeURIComponent(p.id)}; path=/; max-age=31536000; samesite=lax`
        setActiveProjectId(p.id)
        window.dispatchEvent(new CustomEvent('feedbacks:project-selected', { detail: { projectId: p.id } }))
        router.push(`/projects/${encodeURIComponent(p.id)}`)
      },
    }))

    return [...instantActions, ...navigation, ...deepLinks, ...projectSwitches]
  }, [activeBoardSlug, appOrigin, copyText, encodedProjectId, liveProjects, projectId, resolvedTheme, router, setTheme])

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.hint.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q) ||
        c.keywords.includes(q),
    )
  }, [commands, query])

  const grouped = React.useMemo(() => {
    const map = new Map<CommandGroup, Array<{ item: CommandItem; flatIndex: number }>>()
    filtered.forEach((item, flatIndex) => {
      const list = map.get(item.group) || []
      list.push({ item, flatIndex })
      map.set(item.group, list)
    })
    return Array.from(map.entries())
  }, [filtered])

  React.useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  React.useEffect(() => {
    if (!open) return
    const activeEl = dialogRef.current?.querySelector<HTMLElement>(`[data-cmd-idx="${selectedIndex}"]`)
    activeEl?.scrollIntoView({ block: 'nearest' })
  }, [open, selectedIndex])

  if (!open) return null

  const activeCommand = filtered[selectedIndex]

  const runCommand = (item: CommandItem) => {
    setOpen(false)
    if (item.action) {
      void item.action()
      return
    }
    if (item.href) {
      router.push(item.href)
    }
  }

  return (
    <ModalPortal>
    <div
      className="fixed inset-0 z-[110] flex items-start justify-center bg-black/50 px-4 pt-[11vh] backdrop-blur-[1px]"
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[min(80vh,520px)] w-full max-w-xl flex-col overflow-hidden border border-border bg-popover text-popover-foreground shadow-[var(--shadow-float)] focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center gap-2.5 border-b border-border px-3.5 py-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls="command-palette-listbox"
            aria-activedescendant={activeCommand ? `cmd-option-${activeCommand.id}` : undefined}
            aria-autocomplete="list"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setSelectedIndex((i) => Math.min(filtered.length - 1, i + 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setSelectedIndex((i) => Math.max(0, i - 1))
              } else if (e.key === 'Enter' && filtered[selectedIndex]) {
                e.preventDefault()
                runCommand(filtered[selectedIndex])
              }
            }}
            placeholder="Copy key, jump to domain, captcha, mobile SDKs, MCP..."
            className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-surface-raised hover:text-foreground"
            aria-label="Close command palette"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div id="command-palette-listbox" role="listbox" aria-label="Commands" className="min-h-0 flex-1 overflow-y-auto p-1.5 pb-2.5">
          {grouped.length === 0 ? (
            <p className="px-3 py-8 text-center font-mono text-xs text-muted-foreground">
              No matching actions or settings. Try &quot;key&quot;, &quot;domain&quot;, &quot;captcha&quot;, or &quot;slack&quot;.
            </p>
          ) : (
            grouped.map(([groupLabel, items]) => (
              <div key={groupLabel} className="mb-2 last:mb-0">
                <p className="px-2.5 pb-1 pt-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {groupLabel}
                </p>
                <div className="space-y-0.5">
                  {items.map(({ item, flatIndex }) => {
                    const Icon = item.icon
                    const active = flatIndex === selectedIndex
                    return (
                      <button
                        key={item.id}
                        id={`cmd-option-${item.id}`}
                        type="button"
                        role="option"
                        aria-selected={active}
                        data-cmd-idx={flatIndex}
                        onMouseEnter={() => setSelectedIndex(flatIndex)}
                        onClick={() => runCommand(item)}
                        className={`group flex w-full items-center gap-3 px-2.5 py-2 text-left transition-colors ${
                          active ? 'bg-lapis-soft text-lapis' : 'text-muted-foreground hover:bg-surface-raised'
                        }`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-lapis' : 'text-muted-foreground'}`} />
                        <div className="min-w-0 flex-1">
                          <p className={`truncate text-sm font-medium ${active ? 'text-lapis' : 'text-foreground'}`}>
                            {item.label}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{item.hint}</p>
                        </div>
                        {item.shortcut ? (
                          <kbd className="shrink-0 border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                            {item.shortcut}
                          </kbd>
                        ) : (
                          <ChevronRight className={`h-3.5 w-3.5 shrink-0 transition-transform ${active ? 'translate-x-0.5 text-lapis' : 'opacity-0'}`} />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-border bg-surface-raised px-3.5 py-2 font-mono text-[11px] text-muted-foreground">
          <span>↑↓ navigate · ↵ run · esc close</span>
          <span className="font-semibold text-foreground">⌘K</span>
        </div>
      </div>
    </div>
    </ModalPortal>
  )
}
