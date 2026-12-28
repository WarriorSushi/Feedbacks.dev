'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import {
  Bot,
  ClipboardPenLine,
  Code2,
  CreditCard,
  Globe,
  House,
  Inbox,
  Megaphone,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Webhook,
  X,
} from 'lucide-react'

type CommandItem = {
  id: string
  label: string
  hint: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  keywords: string
}

export function CommandPalette({
  currentProjectId,
  projects,
}: {
  currentProjectId?: string
  projects: Array<{ id: string; name: string }>
}) {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [selectedIndex, setSelectedIndex] = React.useState(0)
  const [liveProjects, setLiveProjects] = React.useState(projects)
  const [activeProjectId, setActiveProjectId] = React.useState(currentProjectId)
  const inputRef = React.useRef<HTMLInputElement | null>(null)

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
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 10)
    }
  }, [open])

  const projectId = activeProjectId || liveProjects[0]?.id
  const encodedProjectId = projectId ? encodeURIComponent(projectId) : null

  const commands = React.useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      { id: 'signals', label: 'Product Signals & AI Triage', hint: 'MRR-ranked clusters & Agent Fix Specs', href: '/signals', icon: Sparkles, keywords: 'signals clusters ai mrr agent fix spec' },
      { id: 'inbox', label: 'Feedback Inbox', hint: 'Keyboard-first triage & Flight-Recorder telemetry', href: encodedProjectId ? `/feedback?projectId=${encodedProjectId}` : '/feedback', icon: Inbox, keywords: 'inbox feedback bugs ideas triage' },
      { id: 'dashboard', label: 'Dashboard Overview', hint: 'Metrics & activity', href: '/dashboard', icon: House, keywords: 'home dashboard overview' },
      ...(encodedProjectId
        ? [
            { id: 'install', label: 'Install Widget & Mobile SDKs', hint: 'Embed snippet, iOS/Android & Feedbacks.identify()', href: `/projects/${encodedProjectId}/install`, icon: Code2, keywords: 'install snippet widget sdk mobile ios android identify' },
            { id: 'form', label: 'Form & Templates Studio', hint: '12 templates, live preview, colors & custom fields', href: `/projects/${encodedProjectId}/feedback-form`, icon: ClipboardPenLine, keywords: 'form customize templates design preview fields' },
            { id: 'mcp', label: 'Remote MCP & API Hub', hint: '28 tools, scoped keys, /api/mcp & live playground', href: `/projects/${encodedProjectId}/api`, icon: Bot, keywords: 'mcp api key chatbot claude cursor codex antigravity' },
            { id: 'board', label: 'Public Voting Board', hint: 'Roadmap & community voting', href: `/projects/${encodedProjectId}/board`, icon: Globe, keywords: 'board roadmap voting public' },
            { id: 'updates', label: 'Changelog & Release Notes', hint: 'Publish What’s New updates', href: `/projects/${encodedProjectId}/release-notes`, icon: Megaphone, keywords: 'changelog updates release notes' },
            { id: 'integrations', label: 'Integrations & Webhooks', hint: 'Slack, Discord, GitHub, Linear', href: `/projects/${encodedProjectId}/integrations`, icon: Webhook, keywords: 'webhooks slack discord github linear' },
            { id: 'project-settings', label: 'Project Settings', hint: 'Domain, keys, archive & danger zone', href: `/projects/${encodedProjectId}/settings`, icon: SlidersHorizontal, keywords: 'project settings domain key delete' },
          ]
        : []),
      { id: 'new-project', label: 'Create New Project', hint: 'Add another product or app', href: '/projects/new', icon: Plus, keywords: 'new create project' },
      { id: 'billing', label: 'Billing & Plan', hint: 'Flat-rate Free / Pro plans', href: '/billing', icon: CreditCard, keywords: 'billing plan upgrade pricing' },
      { id: 'settings', label: 'Account Settings', hint: 'Notifications & security', href: '/settings', icon: Settings, keywords: 'settings account preferences' },
      ...liveProjects.map((p) => ({
        id: `project-${p.id}`,
        label: `Switch to ${p.name}`,
        hint: 'Open project workspace',
        href: `/projects/${encodeURIComponent(p.id)}`,
        icon: House,
        keywords: `project switch ${p.name.toLowerCase()}`,
      })),
    ]
    return base
  }, [encodedProjectId, liveProjects])

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.hint.toLowerCase().includes(q) ||
        c.keywords.includes(q),
    )
  }, [commands, query])

  React.useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  if (!open) return null

  const runCommand = (item: CommandItem) => {
    setOpen(false)
    router.push(item.href)
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center bg-black/50 px-4 pt-[12vh] backdrop-blur-[1px]"
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-lg overflow-hidden border border-border bg-popover text-popover-foreground shadow-[var(--shadow-float)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            type="text"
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
            placeholder="Jump to Signals, Form Studio, Remote MCP Hub, Inbox..."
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

        <div className="max-h-80 overflow-y-auto divide-y divide-border/50 p-1">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center font-mono text-xs text-muted-foreground">No matching commands.</p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon
              const active = idx === selectedIndex
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => runCommand(item)}
                  className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors ${
                    active ? 'bg-lapis-soft text-lapis' : 'text-muted-foreground hover:bg-surface-raised'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-lapis' : 'text-muted-foreground'}`} />
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm font-medium ${active ? 'text-lapis' : 'text-foreground'}`}>{item.label}</p>
                    <p className="truncate text-xs text-muted-foreground">{item.hint}</p>
                  </div>
                </button>
              )
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-surface-raised px-3.5 py-2 font-mono text-[11px] text-muted-foreground">
          <span>↑↓ navigate · ↵ open · esc close</span>
          <span className="font-semibold text-foreground">⌘K</span>
        </div>
      </div>
    </div>
  )
}
