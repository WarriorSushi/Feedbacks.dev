'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import {
  Bot,
  Code2,
  CreditCard,
  Globe,
  House,
  Inbox,
  Megaphone,
  Plus,
  Search,
  Settings,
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
  const inputRef = React.useRef<HTMLInputElement | null>(null)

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

  const projectId = currentProjectId || projects[0]?.id

  const commands = React.useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      { id: 'signals', label: 'Product Signals & AI Triage', hint: 'MRR-ranked clusters & Agent Fix Specs', href: '/signals', icon: Sparkles, keywords: 'signals clusters ai mrr agent fix spec' },
      { id: 'inbox', label: 'Feedback Inbox', hint: 'Keyboard-first split-pane triage & telemetry', href: projectId ? `/feedback?projectId=${projectId}` : '/feedback', icon: Inbox, keywords: 'inbox feedback bugs ideas triage' },
      { id: 'dashboard', label: 'Dashboard Overview', hint: 'Metrics & activity', href: '/dashboard', icon: House, keywords: 'home dashboard overview' },
      ...(projectId
        ? [
            { id: 'mcp', label: 'Remote MCP & API Hub', hint: 'Scoped keys, /api/mcp & live playground', href: `/projects/${projectId}?tab=api`, icon: Bot, keywords: 'mcp api key chatbot claude cursor chatgpt' },
            { id: 'install', label: 'Install Widget & Identify SDK', hint: 'Embed snippet & Feedbacks.identify()', href: `/projects/${projectId}?tab=install`, icon: Code2, keywords: 'install snippet widget sdk identify' },
            { id: 'board', label: 'Public Voting Board', hint: 'Roadmap & community voting', href: `/projects/${projectId}?tab=board`, icon: Globe, keywords: 'board roadmap voting public' },
            { id: 'updates', label: 'Changelog & Release Notes', hint: 'Publish What’s New updates', href: `/projects/${projectId}?tab=updates`, icon: Megaphone, keywords: 'changelog updates release notes' },
            { id: 'integrations', label: 'Integrations & Webhooks', hint: 'Slack, Discord, GitHub, Linear', href: `/projects/${projectId}?tab=integrations`, icon: Webhook, keywords: 'webhooks slack discord github linear' },
          ]
        : []),
      { id: 'new-project', label: 'Create New Project', hint: 'Add another product or app', href: '/projects/new', icon: Plus, keywords: 'new create project' },
      { id: 'billing', label: 'Billing & Plan', hint: 'Flat-rate Free / Pro plans', href: '/billing', icon: CreditCard, keywords: 'billing plan upgrade pricing' },
      { id: 'settings', label: 'Account Settings', hint: 'Notifications & security', href: '/settings', icon: Settings, keywords: 'settings account preferences' },
      ...projects.map((p) => ({
        id: `project-${p.id}`,
        label: `Switch to ${p.name}`,
        hint: 'Open project workspace',
        href: `/projects/${p.id}`,
        icon: House,
        keywords: `project switch ${p.name.toLowerCase()}`,
      })),
    ]
    return base
  }, [projectId, projects])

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
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[14vh]"
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="v3-os-window w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="v3-os-titlebar">
          <span>COMMAND_PALETTE // FB.DEV</span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="inline-flex h-5 w-5 items-center justify-center border border-[#F386A1]/70 text-[#F386A1] hover:bg-[#F386A1] hover:text-ink"
            aria-label="Close"
          >
            <X className="h-3 w-3" />
          </button>
        </div>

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
            placeholder="Jump to Signals, Remote MCP Hub, Inbox, or a project..."
            className="w-full bg-transparent font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground"
          />
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-border/20 p-1">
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
                    active ? 'bg-flamingo text-ink' : 'text-muted-foreground hover:bg-surface-raised'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-ink' : ''}`} />
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm font-semibold ${active ? 'text-ink' : 'text-foreground'}`}>{item.label}</p>
                    <p className={`truncate font-mono text-[11px] ${active ? 'text-ink/80' : 'text-muted-foreground'}`}>{item.hint}</p>
                  </div>
                </button>
              )
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-surface-raised px-3.5 py-2 font-mono text-[11px] text-muted-foreground">
          <span>[↑↓] navigate · [↵] open · [esc] close</span>
          <span className="font-semibold text-foreground">⌘K</span>
        </div>
      </div>
    </div>
  )
}
