'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { FORM_TEMPLATES } from '@feedbacks/shared'
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Bot,
  Check,
  Code2,
  Copy,
  DollarSign,
  FileCode2,
  KeyRound,
  ListChecks,
  Smartphone,
  Sparkles,
  Terminal,
  Webhook,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { FeedbacksMascot, type MascotMood } from '@/components/feedbacks-mascot'
import { formatMrr } from '@/lib/signals-engine'
import {
  dispatchApplyFormTemplate,
  subscribeConsoleFormSelection,
  subscribeConsoleTriageSelection,
  type ConsoleFormSelection,
  type ConsoleTriageSelection,
} from '@/lib/console-context-bridge'

interface ConsoleContextRailProps {
  projectId?: string
  projectName?: string
  boardSlug?: string
  appOrigin: string
  open: boolean
  onClose: () => void
}

type RailContext = {
  eyebrow: string
  title: string
  mood: MascotMood
  summary: string
  promptTitle: string
  promptCode: string
  copyLabel?: string
  links: Array<{ label: string; href: string; icon: React.ComponentType<{ className?: string }>; external?: boolean }>
}

export function ConsoleContextRail({
  projectId,
  projectName,
  boardSlug,
  appOrigin,
  open,
  onClose,
}: ConsoleContextRailProps) {
  const pathname = usePathname()
  const [copied, setCopied] = React.useState(false)
  const [copiedSelectionSpec, setCopiedSelectionSpec] = React.useState(false)
  const [mcpClient, setMcpClient] = React.useState<'claude' | 'cursor' | 'antigravity'>('claude')
  const [triageSelection, setTriageSelection] = React.useState<ConsoleTriageSelection | null>(null)
  const [formSelection, setFormSelection] = React.useState<ConsoleFormSelection | null>(null)

  React.useEffect(() => subscribeConsoleTriageSelection(setTriageSelection), [])
  React.useEffect(() => subscribeConsoleFormSelection(setFormSelection), [])

  const mcpUrl = `${appOrigin}/api/mcp`
  const pid = projectId ? encodeURIComponent(projectId) : null
  const apiHref = pid ? `/projects/${pid}/api` : '/projects/new'
  const installHref = pid ? `/projects/${pid}/install` : '/projects/new'
  const verifyHref = pid ? `/projects/${pid}/verify` : '/projects/new'
  const formHref = pid ? `/projects/${pid}/feedback-form` : '/projects/new'
  const integrationsHref = pid ? `/projects/${pid}/integrations` : '/projects/new'
  const safeName = projectName || 'my-app'

  const isFormPage = pathname.includes('/feedback-form')
  const isTriagePage = pathname.startsWith('/signals') || pathname.startsWith('/feedback')
  const activeTriage = isTriagePage
    && triageSelection
    && ((pathname.startsWith('/signals') && triageSelection.source === 'signal')
      || (pathname.startsWith('/feedback') && triageSelection.source === 'feedback'))
    ? triageSelection
    : null

  const context: RailContext = React.useMemo(() => {
    if (isFormPage) {
      const selectedTemplate = FORM_TEMPLATES.find((t) => t.id === formSelection?.templateId)
      const stylePreset = formSelection?.stylePreset || 'sharp'
      const headerArt = formSelection?.headerArt || 'mascot'
      const customFields = formSelection?.customFields || []
      const fieldList = customFields.length > 0
        ? customFields.map((f) => `${f.id} (${f.type}${f.required ? ', required' : ''})`).join(', ')
        : 'none yet'

      return {
        eyebrow: 'FORM DESIGN COPILOT',
        title: selectedTemplate ? `Template: ${selectedTemplate.name}` : 'Design with your AI agent',
        mood: 'mechanic',
        summary: 'Pick a curated template below or copy a scoped MCP prompt so your coding agent applies this exact form remotely.',
        promptTitle: 'AI MCP Form Prompt',
        copyLabel: 'Copy AI MCP Form Prompt',
        promptCode: `Connect to feedbacks.dev MCP (${mcpUrl}).\nCall configure_feedback_form for "${formSelection?.projectName || safeName}" with:\n- template_id: "${selectedTemplate?.id || 'saas-bug-reporter'}"\n- style_preset: "${stylePreset}"\n- header_art: "${headerArt}"\n- custom_fields: ${fieldList}\nKeep the installed embed script unchanged.`,
        links: [
          { label: 'Install & SDK snippets', href: installHref, icon: Code2 },
          { label: 'Test live submission', href: verifyHref, icon: Sparkles },
        ],
      }
    }

    if (pathname.includes('/verify')) {
      return {
        eyebrow: 'LIVE VERIFICATION',
        title: 'Listening for your first ping',
        mood: 'radar',
        summary: 'Open your app, send one test submission, and verify that Flight-Recorder errors, mobile context, and customer MRR arrive.',
        promptTitle: 'AI Verify Prompt',
        promptCode: `Verify feedbacks.dev in "${safeName}":\n1. Confirm the single shared embed is mounted in the root shell.\n2. Send one test feedback item and check ${appOrigin}${verifyHref}.`,
        links: [
          { label: 'Install & Mobile SDKs', href: installHref, icon: Code2 },
          { label: 'Customize form templates', href: formHref, icon: Sparkles },
        ],
      }
    }

    if (pathname.includes('/install')) {
      return {
        eyebrow: 'INSTALL ASSISTANT',
        title: 'Hand setup to your agent',
        mood: 'navigator',
        summary: 'Works for Web (HTML, React, Next.js, Vue) and Mobile (React Native, Flutter, SwiftUI, Jetpack Compose) with zero manual wiring.',
        promptTitle: 'AI Install + Verify Prompt',
        promptCode: `Add feedbacks.dev to "${safeName}".\n1. Install the snippet or mobile helper from ${appOrigin}${installHref}.\n2. Wire Feedbacks.identify({ userId, email, plan, mrr }).\n3. Trigger one test submission and verify it arrives.`,
        links: [
          { label: 'Customize form templates', href: formHref, icon: Sparkles },
          { label: 'Mobile SDK docs', href: 'https://www.feedbacks.dev/docs/install/mobile', icon: Smartphone, external: true },
        ],
      }
    }

    if (isTriagePage) {
      return {
        eyebrow: 'AGENT TRIAGE COPILOT',
        title: 'Turn feedback into PRs',
        mood: 'umbrella',
        summary: 'Pull MRR-ranked signals, mobile telemetry, custom fields, and Flight-Recorder errors straight into Claude Code, Cursor, or Antigravity.',
        promptTitle: 'Fix Top Bug Prompt',
        promptCode: `Using feedbacks.dev MCP (${mcpUrl}):\n1. Call list_top_signals and list_actionable_bugs.\n2. Call get_agent_fix_packet on the #1 highest-MRR bug.\n3. Implement the fix, run tests, then call mark_shipped_and_notify.`,
        links: [
          { label: 'Open Remote MCP Hub', href: apiHref, icon: KeyRound },
          { label: 'Closed-loop webhooks', href: integrationsHref, icon: Webhook },
        ],
      }
    }

    if (pathname.includes('/api')) {
      const clientSnippet = mcpClient === 'claude'
        ? `claude mcp add --transport http feedbacks \\\n  ${mcpUrl} \\\n  --header "Authorization: Bearer fb_live_YOUR_KEY"`
        : mcpClient === 'cursor'
          ? `{\n  "mcpServers": {\n    "feedbacks": {\n      "url": "${mcpUrl}",\n      "headers": { "Authorization": "Bearer fb_live_YOUR_KEY" }\n    }\n  }\n}`
          : `// Antigravity MCP Server\nURL: ${mcpUrl}\nHeader: Authorization: Bearer fb_live_YOUR_KEY\nTools: 23 Streamable HTTP tools`

      return {
        eyebrow: 'REMOTE MCP · 23 TOOLS',
        title: 'Quick Client Config',
        mood: 'typing',
        summary: 'Every scoped key is SHA-256 hashed at rest and supports least-privilege presets for chatbots, coding agents, and analytics.',
        promptTitle: `${mcpClient.toUpperCase()} Config`,
        promptCode: clientSnippet,
        links: [
          { label: 'Machine-readable llms.txt', href: '/llms.txt', icon: FileCode2, external: true },
          { label: 'Remote MCP Docs', href: 'https://www.feedbacks.dev/docs/api/mcp', icon: BookOpen, external: true },
        ],
      }
    }

    if (pathname.includes('/release-notes') || pathname.includes('/updates')) {
      return {
        eyebrow: 'IN-APP CHANGELOG',
        title: 'Announce without a 2nd script',
        mood: 'megaphone',
        summary: 'Published release notes stream through your existing shared embed. Draft updates manually or let your coding agent write them after shipping.',
        promptTitle: 'Auto-Draft Release Note Prompt',
        promptCode: `Using feedbacks.dev MCP (${mcpUrl}):\nReview shipped feedback from this week via list_feedback(status: "closed") and call draft_release_note with a crisp What's New update.`,
        links: [
          { label: 'Install & SDKs', href: installHref, icon: Code2 },
          { label: 'Remote MCP & API keys', href: apiHref, icon: KeyRound },
        ],
      }
    }

    if (pathname.includes('/integrations') || pathname.includes('/board')) {
      return {
        eyebrow: 'CLOSED-LOOP SHIPPING',
        title: 'Auto-ship & notify users',
        mood: 'host',
        summary: 'Connect your own GitHub or Linear webhook secret so closing an issue automatically drafts a Changelog note and notifies voters.',
        promptTitle: 'Auto-Draft Release Note Prompt',
        promptCode: `Using feedbacks.dev MCP (${mcpUrl}):\nReview shipped feedback from this week via list_feedback(status: "closed") and call draft_release_note with a crisp What's New update.`,
        links: [
          ...(boardSlug ? [{ label: `Open live board (/p/${boardSlug})`, href: `/p/${boardSlug}`, icon: ArrowUpRight, external: true }] : []),
          { label: 'Remote MCP & API keys', href: apiHref, icon: KeyRound },
        ],
      }
    }

    return {
      eyebrow: 'QUICKSTART COPILOT',
      title: 'Connect your AI coding agent',
      mood: 'hello',
      summary: 'Offload widget installation, form templates, bug triage, and changelog drafting to Claude Code, Cursor, or Antigravity.',
      promptTitle: 'Claude Code / Cursor MCP',
      promptCode: `claude mcp add --transport http feedbacks \\\n  ${mcpUrl} \\\n  --header "Authorization: Bearer fb_live_YOUR_KEY"`,
      links: [
        { label: 'Install & Mobile SDKs', href: installHref, icon: Code2 },
        { label: 'MCP Hub (23 tools)', href: apiHref, icon: KeyRound },
        { label: 'llms.txt', href: '/llms.txt', icon: FileCode2, external: true },
        { label: 'Docs', href: 'https://www.feedbacks.dev/docs', icon: BookOpen, external: true },
      ],
    }
  }, [apiHref, appOrigin, boardSlug, formHref, formSelection, installHref, integrationsHref, isFormPage, isTriagePage, mcpClient, mcpUrl, pathname, safeName, verifyHref])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(context.promptCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard unavailable.
    }
  }

  const handleCopySelectionSpec = async () => {
    if (!activeTriage?.fixSpecMarkdown) return
    try {
      await navigator.clipboard.writeText(activeTriage.fixSpecMarkdown)
      setCopiedSelectionSpec(true)
      window.setTimeout(() => setCopiedSelectionSpec(false), 1800)
    } catch {
      // Clipboard unavailable.
    }
  }

  const railBody = (
    <div className="flex h-full flex-col bg-surface-sidebar">
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-border px-4">
        <div className="flex items-center gap-2">
          <Bot className="h-3.5 w-3.5 text-lapis" />
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
            {context.eyebrow}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Hide context panel"
          className="flex h-7 w-7 items-center justify-center text-muted-foreground transition-colors hover:bg-lapis-soft hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* Mascot + Contextual Summary */}
        <div className="border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-start gap-3.5">
            <FeedbacksMascot mood={context.mood} interactive size={54} className="shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-medium tracking-[-0.015em] text-foreground">
                {context.title}
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {context.summary}
              </p>
            </div>
          </div>
        </div>

        {/* Live Selection Sync Card for Inbox & Signals */}
        {activeTriage ? (
          <div className="border border-border bg-card shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-raised/70 px-3.5 py-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-foreground">
                <Terminal className="h-3 w-3 text-lapis" />
                {activeTriage.source === 'signal' ? 'Selected Signal' : 'Selected Feedback'}
              </span>
              {activeTriage.mrrCents > 0 ? (
                <span className="inline-flex items-center gap-0.5 border border-live bg-live/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-live">
                  <DollarSign className="h-2.5 w-2.5" />
                  {formatMrr(activeTriage.mrrCents).replace(/^\$/, '')}/mo
                </span>
              ) : null}
            </div>
            <div className="space-y-3 p-3.5">
              <p className="line-clamp-2 text-xs font-medium leading-5 text-foreground">
                {activeTriage.title}
              </p>
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                {activeTriage.category ? (
                  <span className="border border-border bg-surface-raised px-1.5 py-0.5 uppercase text-foreground">
                    {activeTriage.category}
                  </span>
                ) : null}
                {activeTriage.status ? (
                  <span className="border border-border bg-surface-raised px-1.5 py-0.5 uppercase text-muted-foreground">
                    {activeTriage.status}
                  </span>
                ) : null}
                {activeTriage.errorCount > 0 ? (
                  <span className="inline-flex items-center gap-1 border border-destructive/40 bg-destructive/10 px-1.5 py-0.5 font-bold text-destructive">
                    <AlertCircle className="h-2.5 w-2.5" />
                    {activeTriage.errorCount} ERR
                  </span>
                ) : null}
                {activeTriage.mobileSummary ? (
                  <span className="inline-flex items-center gap-1 border border-lapis/40 bg-lapis-soft px-1.5 py-0.5 font-semibold text-lapis">
                    <Smartphone className="h-2.5 w-2.5" />
                    {activeTriage.mobileSummary}
                  </span>
                ) : null}
                {activeTriage.customFieldCount > 0 ? (
                  <span className="inline-flex items-center gap-1 border border-border bg-surface-raised px-1.5 py-0.5 text-foreground">
                    <ListChecks className="h-2.5 w-2.5 text-lapis" />
                    {activeTriage.customFieldCount} fields
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => void handleCopySelectionSpec()}
                className="flex h-8 w-full items-center justify-center gap-1.5 border border-foreground bg-foreground px-3 font-mono text-[11px] font-semibold text-background transition-opacity hover:opacity-90"
              >
                {copiedSelectionSpec ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-live" />
                    Copied Agent Fix Spec
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Agent Fix Spec
                  </>
                )}
              </button>
            </div>
          </div>
        ) : null}

        {/* Quick Form Template Shortcuts on /feedback-form */}
        {isFormPage ? (
          <div className="border border-border bg-card shadow-[var(--shadow-card)]">
            <div className="border-b border-border bg-surface-raised/60 px-3.5 py-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Quick Form Templates
              </p>
            </div>
            <div className="grid grid-cols-1 divide-y divide-border">
              {FORM_TEMPLATES.map((tpl) => {
                const isSelected = formSelection?.templateId === tpl.id
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => dispatchApplyFormTemplate(tpl.id)}
                    className={cn(
                      'flex items-center justify-between gap-2 px-3.5 py-2 text-left text-xs transition-colors',
                      isSelected
                        ? 'bg-lapis-soft font-semibold text-lapis'
                        : 'text-foreground hover:bg-surface-raised',
                    )}
                  >
                    <span className="truncate">{tpl.name}</span>
                    <span className="shrink-0 font-mono text-[10px] uppercase text-muted-foreground">
                      {isSelected ? 'Active' : tpl.badge}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}

        {/* Non-overlapping Code / AI Prompt Box */}
        <div className="overflow-hidden border border-border bg-surface-code text-surface-code-foreground">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#222224] px-3 py-2">
            <span className="truncate font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-300">
              {context.promptTitle}
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex h-6 shrink-0 items-center gap-1 border border-white/15 bg-white/10 px-2 text-[11px] font-medium text-white transition-colors hover:border-flamingo hover:bg-flamingo hover:text-black"
            >
              {copied ? <Check className="h-3 w-3 text-live" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : context.copyLabel ? 'Copy' : 'Copy'}
            </button>
          </div>
          {pathname.includes('/api') ? (
            <div className="flex border-b border-white/10 bg-[#1a1a1c] px-2 pt-1.5">
              {(['claude', 'cursor', 'antigravity'] as const).map((client) => (
                <button
                  key={client}
                  type="button"
                  onClick={() => setMcpClient(client)}
                  className={cn(
                    'border-b-2 px-2.5 pb-1.5 font-mono text-[10px] uppercase transition-colors',
                    mcpClient === client
                      ? 'border-flamingo text-white'
                      : 'border-transparent text-zinc-400 hover:text-zinc-200',
                  )}
                >
                  {client}
                </button>
              ))}
            </div>
          ) : null}
          <pre className="max-h-[220px] overflow-auto p-3.5 font-mono text-[11px] leading-[1.6] text-surface-code-foreground whitespace-pre-wrap break-words">
            {context.promptCode}
          </pre>
          {isFormPage ? (
            <div className="border-t border-white/10 bg-[#1a1a1c] p-2.5">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="flex h-8 w-full items-center justify-center gap-1.5 border border-flamingo/60 bg-flamingo/15 px-3 font-mono text-[11px] font-semibold text-white transition-colors hover:bg-flamingo hover:text-black"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-live" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied MCP Form Prompt' : 'Copy AI MCP Form Prompt'}
              </button>
            </div>
          ) : null}
        </div>

        {/* Contextual Quick Links */}
        <div className="border border-border bg-card shadow-[var(--shadow-card)]">
          <div className="border-b border-border bg-surface-raised/60 px-3.5 py-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
              Next actions
            </p>
          </div>
          <div className="divide-y divide-border">
            {context.links.map((item) => {
              const Icon = item.icon
              const content = (
                <>
                  <Icon className="h-3.5 w-3.5 shrink-0 text-lapis" />
                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground group-hover:text-lapis">
                    {item.label}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-lapis" />
                </>
              )
              if (item.external) {
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center gap-2.5 px-3.5 py-2.5 transition-colors hover:bg-lapis-soft"
                  >
                    {content}
                  </a>
                )
              }
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className="group flex items-center gap-2.5 px-3.5 py-2.5 transition-colors hover:bg-lapis-soft"
                >
                  {content}
                </Link>
              )
            })}
          </div>
        </div>
      </div>

      <div className="shrink-0 border-t border-border px-4 py-2.5">
        <p className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-live" />
            MCP 23 tools live
          </span>
          <span>&lt;20KB widget</span>
        </p>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop docked right contextual sidebar (only >=1440px so 1280px laptops never collapse center columns) */}
      {open ? (
        <aside
          aria-label="Context sidebar"
          className="hidden shrink-0 border-l border-border bg-surface-sidebar min-[1440px]:block min-[1440px]:w-[316px]"
        >
          {railBody}
        </aside>
      ) : null}

      {/* Slide-over drawer for screens < 1440px when user explicitly opens the context rail */}
      {open ? (
        <div className="min-[1440px]:hidden">
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Context sidebar"
            className="fixed inset-y-0 right-0 z-50 w-[316px] max-w-[90vw] border-l border-border bg-surface-sidebar shadow-[var(--shadow-float)]"
          >
            {railBody}
          </aside>
        </div>
      ) : null}
    </>
  )
}
