'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ModalPortal } from '@/components/ui/modal-portal'
import { useDialogFocusTrap } from '@/hooks/use-dialog-focus-trap'
import { FORM_TEMPLATES } from '@feedbacks/shared'
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  DollarSign,
  FileCode2,
  Globe,
  KeyRound,
  Layers,
  ListChecks,
  Loader2,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
  TriangleAlert,
  Webhook,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatMrr } from '@/lib/signals-engine'
import { getProjectPublishableKey } from '@/lib/project-api-keys'
import { createClient } from '@/lib/supabase-browser'
import { SendTestFeedbackButton } from '@/components/send-test-feedback-button'
import { toast } from '@/hooks/use-toast'
import {
  closeContextSidebarPanel,
  openContextSidebarPanel,
  setPendingChangelogDraft,
  subscribeConsoleActiveApiKey,
  subscribeConsoleFormSelection,
  subscribeConsoleTriageSelection,
  subscribeContextSidebarPanel,
  type ConsoleFormSelection,
  type ConsoleTriageSelection,
  type SidebarGuidePanelId,
} from '@/lib/console-context-bridge'

interface ConsoleContextRailProps {
  projectId?: string
  projectName?: string
  boardSlug?: string
  appOrigin: string
  open: boolean
  onClose: () => void
}

function useIsBelowXl() {
  const [below, setBelow] = React.useState(false)
  React.useEffect(() => {
    const mq = window.matchMedia('(max-width: 1279px)')
    const sync = () => setBelow(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  return below
}

type RailContext = {
  eyebrow: string
  title: string
  summary: string
  promptTitle: string
  promptCode: string
  copyLabel?: string
  links: Array<{ label: string; href: string; icon: React.ComponentType<{ className?: string }>; external?: boolean }>
}

type EmbedHealth = {
  state: 'loading' | 'connected' | 'stale' | 'not_detected' | 'error'
  lastSeenAt: string | null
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
  const router = useRouter()
  const [copied, setCopied] = React.useState(false)
  const [copiedConnect, setCopiedConnect] = React.useState(false)
  const [copiedKeyChip, setCopiedKeyChip] = React.useState<string | null>(null)
  const [copiedSelectionSpec, setCopiedSelectionSpec] = React.useState(false)
  const [mcpClient, setMcpClient] = React.useState<'claude' | 'chatgpt' | 'antigravity' | 'cursor' | 'codex' | 'claude_desktop'>('claude')
  const [showToolsPeek, setShowToolsPeek] = React.useState(false)
  const [triageSelection, setTriageSelection] = React.useState<ConsoleTriageSelection | null>(null)
  const [formSelection, setFormSelection] = React.useState<ConsoleFormSelection | null>(null)
  const [activeApiKey, setActiveApiKey] = React.useState<string | null>(null)
  const mobileDrawerRef = React.useRef<HTMLElement | null>(null)
  const isBelowXl = useIsBelowXl()

  useDialogFocusTrap({
    open: open && isBelowXl,
    containerRef: mobileDrawerRef,
    onClose,
    lockBodyScroll: true,
  })
  const [embedHealth, setEmbedHealth] = React.useState<EmbedHealth>({ state: 'loading', lastSeenAt: null })
  const [draftingChangelog, setDraftingChangelog] = React.useState(false)
  const [guidePanel, setGuidePanel] = React.useState<SidebarGuidePanelId | null>(null)

  React.useEffect(() => subscribeConsoleTriageSelection(setTriageSelection), [])
  React.useEffect(() => subscribeConsoleFormSelection(setFormSelection), [])
  React.useEffect(() => subscribeConsoleActiveApiKey(setActiveApiKey), [])
  React.useEffect(() => subscribeContextSidebarPanel(setGuidePanel), [])

  React.useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (document.querySelector('[role="dialog"][aria-modal="true"]:not([data-copilot-drawer="true"])')) return
        event.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const isInstallOrVerify = pathname.includes('/install') || pathname.includes('/verify')
  const isFormPage = pathname.includes('/feedback-form')
  const isTriagePage = pathname.startsWith('/signals') || pathname.startsWith('/feedback')
  const isChangelogPage = pathname.includes('/release-notes') || pathname.includes('/updates')
  const isApiPage = pathname.includes('/api')

  const embedAbortRef = React.useRef<AbortController | null>(null)

  const refreshEmbedHealth = React.useCallback(async () => {
    if (!projectId) return
    embedAbortRef.current?.abort()
    const controller = new AbortController()
    embedAbortRef.current = controller
    setEmbedHealth((curr) => ({ ...curr, state: 'loading' }))
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/embed-status`, {
        cache: 'no-store',
        signal: controller.signal,
      })
      if (!response.ok) throw new Error('status failed')
      const data = (await response.json()) as { state?: EmbedHealth['state']; lastSeenAt?: string | null }
      setEmbedHealth({
        state: data.state === 'connected' || data.state === 'stale' ? data.state : 'not_detected',
        lastSeenAt: data.lastSeenAt || null,
      })
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setEmbedHealth({ state: 'error', lastSeenAt: null })
    }
  }, [projectId])

  React.useEffect(() => {
    if (open && isInstallOrVerify && projectId) {
      void refreshEmbedHealth()
    }
    return () => {
      embedAbortRef.current?.abort()
    }
  }, [isInstallOrVerify, open, projectId, refreshEmbedHealth])

  const mcpUrl = `${appOrigin}/api/mcp`
  const pid = projectId ? encodeURIComponent(projectId) : null
  const publishableKey = React.useMemo(() => {
    if (!projectId) return null
    try {
      return getProjectPublishableKey(projectId)
    } catch {
      return null
    }
  }, [projectId])
  const apiHref = pid ? `/projects/${pid}/api` : '/projects/new'
  const installHref = pid ? `/projects/${pid}/install` : '/projects/new'
  const verifyHref = pid ? `/projects/${pid}/verify` : '/projects/new'
  const formHref = pid ? `/projects/${pid}/feedback-form` : '/projects/new'
  const integrationsHref = pid ? `/projects/${pid}/integrations` : '/projects/new'
  const safeName = projectName || 'my-app'
  const liveBoardUrl = boardSlug ? `https://www.feedbacks.dev/p/${boardSlug}` : null
  const effectiveKeyToken = activeApiKey || 'fb_live_YOUR_KEY'

  const connectSnippet = React.useMemo(() => {
    if (mcpClient === 'claude') {
      return activeApiKey
        ? `claude mcp add --transport http feedbacks \\\n  ${mcpUrl} \\\n  --header "Authorization: Bearer ${effectiveKeyToken}"`
        : `# Zero-key OAuth 2.1 browser connect:\nclaude mcp add --transport http feedbacks ${mcpUrl}`
    }
    if (mcpClient === 'chatgpt') {
      return `Remote MCP URL: ${mcpUrl}\nHeader: Authorization: Bearer ${effectiveKeyToken}`
    }
    if (mcpClient === 'antigravity') {
      return `{\n  "mcpServers": {\n    "feedbacks": {\n      "serverUrl": "${mcpUrl}",\n      "headers": { "Authorization": "Bearer ${effectiveKeyToken}" }\n    }\n  }\n}`
    }
    if (mcpClient === 'cursor') {
      return `{\n  "mcpServers": {\n    "feedbacks": {\n      "url": "${mcpUrl}",\n      "headers": { "Authorization": "Bearer ${effectiveKeyToken}" }\n    }\n  }\n}`
    }
    if (mcpClient === 'codex') {
      return `# ~/.codex/config.toml (macOS/Linux/Win)\n[mcp_servers.feedbacks]\nurl = "${mcpUrl}"\nhttp_headers = { Authorization = "Bearer ${effectiveKeyToken}" }`
    }
    return `# Claude Desktop -> Settings -> Connectors\n{\n  "mcpServers": {\n    "feedbacks": {\n      "command": "npx",\n      "args": ["-y", "mcp-remote", "${mcpUrl}", "--header", "Authorization: Bearer ${effectiveKeyToken}"]\n    }\n  }\n}`
  }, [activeApiKey, effectiveKeyToken, mcpClient, mcpUrl])

  const handleCopyConnect = async () => {
    try {
      await navigator.clipboard.writeText(connectSnippet)
      setCopiedConnect(true)
      window.setTimeout(() => setCopiedConnect(false), 1800)
    } catch {
      // Clipboard unavailable.
    }
  }

  const activeTriage = isTriagePage
    && triageSelection
    && ((pathname.startsWith('/signals') && triageSelection.source === 'signal')
      || (pathname.startsWith('/feedback') && triageSelection.source === 'feedback'))
    ? triageSelection
    : null

  const context: RailContext = React.useMemo(() => {
    if (isFormPage) {
      const selectedTemplate = FORM_TEMPLATES.find((t) => t.id === formSelection?.templateId)
      const stylePreset = formSelection?.stylePreset || 'rounded'
      const headerArt = formSelection?.headerArt || 'rocket'
      const customFields = formSelection?.customFields || []
      const fieldList = customFields.length > 0
        ? customFields.map((f) => `${f.id} (${f.type}${f.required ? ', required' : ''})`).join(', ')
        : 'none yet'

      return {
        eyebrow: 'FORM COPILOT',
        title: selectedTemplate ? selectedTemplate.name : 'Design with your AI agent',
        summary: 'Saved changes sync remotely to every installed embed. Copy this prompt to tune the form via Remote MCP.',
        promptTitle: 'AI MCP Form Prompt',
        copyLabel: 'Copy prompt',
        promptCode: `Connect to feedbacks.dev MCP (${mcpUrl}).\nCall configure_feedback_form for "${formSelection?.projectName || safeName}" with:\n- template_id: "${selectedTemplate?.id || 'bug-flight-recorder'}"\n- style_preset: "${stylePreset}"\n- header_art: "${headerArt}"\n- custom_fields: ${fieldList}\nKeep the installed embed script unchanged.`,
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
        summary: 'Verify on your real app or trigger a 1-click sample bug below to preview Inbox, Signals, and Fix Specs.',
        promptTitle: 'AI Verify Prompt',
        promptCode: `Verify feedbacks.dev in "${safeName}":\n1. Confirm the single shared embed is mounted in the root shell.\n2. Send one test feedback item and check ${appOrigin}${verifyHref}.`,
        links: [
          { label: 'Install & Mobile SDKs', href: installHref, icon: Code2 },
          { label: 'Open Form Studio', href: formHref, icon: Sparkles },
        ],
      }
    }

    if (pathname.includes('/install')) {
      return {
        eyebrow: 'INSTALL ASSISTANT',
        title: 'Hand setup to your agent',
        summary: 'Works for Web (HTML, React, Next.js, Vue) and Mobile (React Native, Flutter, SwiftUI, Compose) with zero manual wiring.',
        promptTitle: 'AI Install + Verify Prompt',
        copyLabel: 'Copy prompt',
        promptCode: `Add feedbacks.dev to "${safeName}".\n1. Install the snippet or mobile helper from ${appOrigin}${installHref}.\n2. Wire Feedbacks.identify({ userId, email, plan, mrr }).\n3. Trigger one test submission and verify it arrives.`,
        links: [
          { label: 'Customize in Form Studio', href: formHref, icon: Sparkles },
          { label: 'Mobile SDK docs', href: 'https://www.feedbacks.dev/docs/install/mobile', icon: Smartphone, external: true },
        ],
      }
    }

    if (isTriagePage) {
      return {
        eyebrow: 'TRIAGE COPILOT',
        title: 'Turn feedback into PRs',
        summary: 'Pull MRR-ranked signals, mobile telemetry, custom fields, and Flight-Recorder errors straight into Claude Code, ChatGPT, Antigravity, or Cursor.',
        promptTitle: 'Fix Top Bug Prompt',
        copyLabel: 'Copy prompt',
        promptCode: `Using feedbacks.dev MCP (${mcpUrl}):\n1. Call list_top_signals and list_actionable_bugs.\n2. Call get_agent_fix_packet on the #1 highest-MRR bug.\n3. Implement the fix, run tests, then call mark_shipped_and_notify.`,
        links: [
          { label: 'Open Remote MCP Hub', href: apiHref, icon: KeyRound },
          { label: 'Closed-loop webhooks', href: integrationsHref, icon: Webhook },
        ],
      }
    }

    if (isApiPage) {
      return {
        eyebrow: 'REMOTE MCP · 36 TOOLS',
        title: activeApiKey ? 'Ready with your active key' : 'Test or run live MCP calls',
        summary: activeApiKey
          ? 'Your newly revealed scoped key is auto-filled in the Connect box above. Paste straight into your agent.'
          : 'Create a scoped API key below, then paste the 1-line command above into Claude Code, Codex, Antigravity, or Cursor.',
        promptTitle: 'First Agent Verification Prompt',
        copyLabel: 'Copy prompt',
        promptCode: `Using feedbacks.dev MCP (${mcpUrl}):\nCall get_project_overview and list_top_signals, then summarize the top 3 customer priorities for "${safeName}".`,
        links: [],
      }
    }

    if (isChangelogPage) {
      return {
        eyebrow: 'CHANGELOG COPILOT',
        title: 'Ship updates in 1 click',
        summary: 'Release notes stream through your existing shared embed with zero extra script. Draft from shipped items below.',
        promptTitle: 'Auto-Draft Release Note Prompt',
        copyLabel: 'Copy prompt',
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
        summary: 'Connect GitHub, Linear, or Jira webhooks so closing an issue drafts a Changelog note and alerts voters automatically.',
        promptTitle: 'Auto-Draft Release Note Prompt',
        copyLabel: 'Copy prompt',
        promptCode: `Using feedbacks.dev MCP (${mcpUrl}):\nReview shipped feedback from this week via list_feedback(status: "closed") and call draft_release_note with a crisp What's New update.`,
        links: [
          ...(liveBoardUrl ? [{ label: `Open live board (/p/${boardSlug})`, href: liveBoardUrl, icon: ArrowUpRight, external: true }] : []),
          { label: 'Remote MCP & API keys', href: apiHref, icon: KeyRound },
        ],
      }
    }

    if (pathname.startsWith('/analytics')) {
      return {
        eyebrow: 'ANALYTICS AGENT',
        title: 'Ask your AI for product insights',
        summary: 'Your AI agent can query 365-day feedback trends, bug-prone URLs, MRR-at-risk, and changelog CTR via get_project_analytics.',
        promptTitle: 'Executive Product Review Prompt',
        copyLabel: 'Copy prompt',
        promptCode: `Using feedbacks.dev MCP (${mcpUrl}):\n1. Call get_project_analytics(days: 30) and list_top_signals.\n2. Identify the #1 page causing bugs and the #1 feature requested by paying MRR.\n3. Propose a 3-item sprint plan for this week.`,
        links: [
          { label: 'MCP Hub (36 tools)', href: apiHref, icon: KeyRound },
          { label: 'Top Issues & Signals', href: '/signals', icon: Sparkles },
        ],
      }
    }

    return {
      eyebrow: 'AGENT DOCK',
      title: 'Delegate tasks to your AI',
      summary: 'Copy ready-to-paste prompts and MCP configs for Codex App (Mac/Win/Linux), Claude Desktop, Claude Code, ChatGPT, Antigravity, or Cursor.',
      promptTitle: 'Vibe-Coder Master Prompt',
      copyLabel: 'Copy prompt',
      promptCode: `Connect to feedbacks.dev Remote MCP (${mcpUrl}) with my scoped key, call get_project_overview and list_actionable_bugs, and tell me the single highest-impact improvement we should ship today.`,
      links: [
        { label: 'Install & Mobile SDKs', href: installHref, icon: Code2 },
        { label: 'MCP Hub (36 tools)', href: apiHref, icon: KeyRound },
        { label: 'Personalized setup (9 steps)', href: '/onboarding', icon: Sparkles },
        { label: 'Docs', href: 'https://www.feedbacks.dev/docs', icon: BookOpen, external: true },
      ],
    }
  }, [activeApiKey, apiHref, appOrigin, boardSlug, formHref, formSelection, installHref, integrationsHref, isApiPage, isChangelogPage, isFormPage, isTriagePage, liveBoardUrl, mcpUrl, pathname, safeName, verifyHref])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(context.promptCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard unavailable.
    }
  }

  const handleCopyChip = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKeyChip(label)
      window.setTimeout(() => setCopiedKeyChip((curr) => (curr === label ? null : curr)), 1600)
    } catch {
      toast({ title: `Could not copy ${label}`, variant: 'destructive' })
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

  const handleDraftChangelogFromShipped = async () => {
    if (!projectId || draftingChangelog) return
    setDraftingChangelog(true)
    try {
      const supabase = createClient()
      const { data } = await supabase
        .from('feedback')
        .select('id, message, type')
        .eq('project_id', projectId)
        .eq('status', 'closed')
        .order('updated_at', { ascending: false })
        .limit(5)

      const rows = (data as Array<{ id: string; message: string; type: string | null }> | null) || []
      const highlights = rows.length > 0
        ? rows.map((row) => {
            const firstLine = row.message.split('\n')[0].trim()
            return firstLine.length > 100 ? `${firstLine.slice(0, 97)}...` : firstLine
          })
        : ['Improved reliability and fixed issues reported by users']

      setPendingChangelogDraft({
        title: rows.length > 0 ? `Shipped ${rows.length} ${rows.length === 1 ? 'fix' : 'improvements'} from feedback` : "What's new this week",
        summary: rows.length > 0
          ? 'Thanks for sending feedback! We resolved the latest items you flagged and rolled out these improvements.'
          : 'A quick summary of the latest fixes and improvements now live.',
        highlights,
        sourceFeedbackIds: rows.map((row) => row.id),
      })
      router.push(`/projects/${encodeURIComponent(projectId)}/release-notes/new`)
      toast({
        title: rows.length > 0 ? `Pre-filled from ${rows.length} shipped ${rows.length === 1 ? 'item' : 'items'}` : 'Opened new draft',
        description: 'Review the wording and publish when ready.',
      })
    } catch {
      toast({ title: 'Could not load shipped feedback', description: 'Opening a blank draft instead.', variant: 'destructive' })
      router.push(`/projects/${encodeURIComponent(projectId)}/release-notes/new`)
    } finally {
      setDraftingChangelog(false)
    }
  }

  const handleDraftFromSelection = () => {
    if (!projectId || !activeTriage) return
    const firstLine = activeTriage.title.split('\n')[0].trim()
    setPendingChangelogDraft({
      title: `Resolved: ${firstLine.slice(0, 80)}`,
      summary: `We shipped an update addressing "${firstLine}". Thank you to everyone who reported or voted on this.`,
      highlights: [firstLine.slice(0, 110)],
      sourceFeedbackIds: [activeTriage.id],
    })
    router.push(`/projects/${encodeURIComponent(projectId)}/release-notes/new`)
  }

  const railBody = (
    <div className="flex h-full flex-col bg-surface-sidebar">
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-border px-4">
        <div className="flex items-center gap-2 min-w-0">
          <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-live" />
          <Terminal className="h-3.5 w-3.5 shrink-0 text-lapis" />
          <span className="truncate font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground">
            Agent Dock
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Hide Agent Dock"
          title="Hide Agent Dock (⌘.)"
          className="flex h-7 w-7 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-lapis-soft hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 space-y-3.5 overflow-y-auto p-3.5">
        {guidePanel ? (
          <div className="space-y-3.5">
            <button
              type="button"
              onClick={closeContextSidebarPanel}
              className="inline-flex h-7 items-center gap-1.5 border border-border bg-card px-2.5 font-mono text-[10.5px] font-medium text-foreground transition-colors hover:border-lapis/50 hover:bg-lapis-soft hover:text-lapis"
            >
              <ArrowLeft className="h-3 w-3" />
              Back to Agent Dock
            </button>

            {guidePanel === 'captcha-guide' ? (
              <div className="space-y-3">
                <div className="border border-border bg-card p-3.5 shadow-[var(--shadow-card)]">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-lapis" />
                    <h2 className="text-[13px] font-semibold text-foreground">How to set up CAPTCHA</h2>
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                    Protect public feedback forms from bots. Pick Managed hCaptcha for zero setup, or bring your own Turnstile / hCaptcha keys.
                  </p>
                </div>

                <div className="space-y-2 border border-live/40 bg-live/10 p-3.5 text-xs">
                  <p className="font-semibold text-foreground">Option 1: Managed hCaptcha (Easiest)</p>
                  <p className="leading-5 text-muted-foreground">
                    Select <strong>hCaptcha</strong> and leave both key fields blank. feedbacks.dev uses our managed site &amp; secret key automatically.
                  </p>
                </div>

                <div className="space-y-2 border border-border bg-card p-3.5 text-xs shadow-[var(--shadow-card)]">
                  <p className="font-semibold text-foreground">Option 2: Cloudflare Turnstile (Free)</p>
                  <ol className="list-decimal space-y-1.5 pl-4 leading-5 text-muted-foreground">
                    <li>Open <a href="https://dash.cloudflare.com" target="_blank" rel="noopener noreferrer" className="font-medium text-lapis hover:underline">dash.cloudflare.com</a> and go to <strong>Turnstile</strong>.</li>
                    <li>Click <strong>Add widget</strong> and add your app domain (plus <code className="font-mono text-[10.5px]">localhost</code> for testing).</li>
                    <li>Pick <strong>Managed</strong> mode and create the widget.</li>
                    <li>Copy the <strong>Site Key</strong> (public) and <strong>Secret Key</strong> (stored encrypted with AES-256-GCM on our server).</li>
                    <li>Paste both into the Feedback Form panel and save.</li>
                  </ol>
                </div>

                <div className="space-y-2 border border-border bg-card p-3.5 text-xs shadow-[var(--shadow-card)]">
                  <p className="font-semibold text-foreground">Option 3: Your own hCaptcha</p>
                  <ol className="list-decimal space-y-1.5 pl-4 leading-5 text-muted-foreground">
                    <li>Open <a href="https://dashboard.hcaptcha.com" target="_blank" rel="noopener noreferrer" className="font-medium text-lapis hover:underline">dashboard.hcaptcha.com</a> and click <strong>Add Site</strong>.</li>
                    <li>Copy the <strong>Sitekey</strong> from Site Settings and <strong>Secret</strong> from Account Settings.</li>
                    <li>Paste both into Feedback Form and save.</li>
                  </ol>
                </div>

                <div className="border border-amber-500/40 bg-amber-500/10 p-3 text-[11px] leading-5 text-muted-foreground">
                  <strong className="text-foreground">Mobile app note:</strong> Native iOS &amp; Android SDKs cannot run browser captchas. Keep CAPTCHA off on projects shared with mobile apps.
                </div>
              </div>
            ) : guidePanel === 'platform-guide' ? (
              <div className="space-y-3">
                <div className="border border-border bg-card p-3.5 shadow-[var(--shadow-card)]">
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-lapis" />
                    <h2 className="text-[13px] font-semibold text-foreground">Web vs Mobile vs Both</h2>
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                    Every choice creates the same project and inbox. It only changes which install guide opens first.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      icon: Globe,
                      title: 'Web app / site',
                      body: 'Best for websites, SaaS dashboards, Next.js, React, Vue, and WordPress. Gives you the 20KB drop-in script with Flight-Recorder errors & screenshots.',
                    },
                    {
                      icon: Smartphone,
                      title: 'Mobile app (iOS / Android)',
                      body: 'Best for Expo, React Native, Flutter, SwiftUI, and Jetpack Compose. Gives you lightweight native helper code that sends device, OS, and app version.',
                    },
                    {
                      icon: Layers,
                      title: 'Web + Mobile',
                      body: 'Same project key, one shared Inbox, and unified Top Issues ranked by customer MRR. Shows quick-switch tabs for both Web script and Mobile SDKs.',
                    },
                  ].map((item) => (
                    <div key={item.title} className="border border-border bg-card p-3.5 text-xs shadow-[var(--shadow-card)]">
                      <p className="flex items-center gap-2 font-semibold text-foreground">
                        <item.icon className="h-3.5 w-3.5 text-lapis" />
                        {item.title}
                      </p>
                      <p className="mt-1 leading-5 text-muted-foreground">{item.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : guidePanel === 'plan-limits' ? (
              <div className="space-y-3">
                <div className="border border-border bg-card p-3.5 shadow-[var(--shadow-card)]">
                  <h2 className="text-[13px] font-semibold text-foreground">Free vs Pro plan</h2>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Start free, upgrade only when you outgrow 2 projects or want custom branding &amp; email alerts.
                  </p>
                </div>
                <div className="divide-y divide-border border border-border bg-card text-xs">
                  <div className="flex justify-between px-3.5 py-2.5"><span className="text-muted-foreground">Projects</span><span className="font-mono font-semibold">2 Free · Unlimited Pro*</span></div>
                  <div className="flex justify-between px-3.5 py-2.5"><span className="text-muted-foreground">Feedbacks / mo</span><span className="font-mono font-semibold">500 Free · Unlimited Pro*</span></div>
                  <div className="flex justify-between px-3.5 py-2.5"><span className="text-muted-foreground">White-label widget</span><span className="font-mono font-semibold">Pro only</span></div>
                  <div className="flex justify-between px-3.5 py-2.5"><span className="text-muted-foreground">Email alerts &amp; digest</span><span className="font-mono font-semibold">Pro only</span></div>
                  <div className="flex justify-between px-3.5 py-2.5"><span className="text-muted-foreground">API &amp; Remote MCP</span><span className="font-mono font-semibold">Included</span></div>
                </div>
                <Link
                  href="/billing?intent=pro"
                  className="flex h-9 w-full items-center justify-center gap-1.5 border border-primary bg-primary text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Upgrade to Pro ($19/mo)
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : guidePanel === 'mcp-cheatsheet' ? (
              <div className="space-y-3 border border-border bg-card p-3.5 text-xs shadow-[var(--shadow-card)]">
                <h2 className="text-[13px] font-semibold text-foreground">MCP Quick Cheatsheet</h2>
                <ul className="space-y-1.5 font-mono text-[11px] text-muted-foreground">
                  <li><strong className="text-foreground">list_top_signals</strong> - MRR ranked issues</li>
                  <li><strong className="text-foreground">get_agent_fix_packet</strong> - Full bug spec</li>
                  <li><strong className="text-foreground">configure_feedback_form</strong> - Edit form live</li>
                  <li><strong className="text-foreground">mark_shipped_and_notify</strong> - Close loop</li>
                </ul>
              </div>
            ) : null}
          </div>
        ) : (
        <>
        {/* 1. Crystal-clear purpose + ASCII header so any founder immediately gets Agent Dock */}
        <div className="border border-lapis/35 bg-card p-3.5 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-lapis">
              [◈] AI Agent Bridge · 36 Tools
            </p>
            {activeApiKey ? (
              <span className="inline-flex shrink-0 items-center gap-1 border border-live/40 bg-live/10 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-live">
                <Check className="h-2.5 w-2.5" />
                Key filled
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 text-xs leading-5 text-foreground">
            <strong>What is Agent Dock?</strong> Connect your AI coding agent directly to <strong>{safeName}</strong> so it can read bugs, redesign your form or public board, and ship changelogs from your IDE.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Link
              href={`${apiHref}${apiHref.includes('?') ? '&' : '?'}newKey=1`}
              className="inline-flex h-7 items-center gap-1 border border-primary bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              <KeyRound className="h-3 w-3" />
              Create API key
            </Link>
            <Link
              href={`${apiHref}${apiHref.includes('?') ? '&' : '?'}playground=1`}
              className="inline-flex h-7 items-center gap-1 border border-border bg-surface-raised px-2.5 text-[11px] font-medium text-foreground transition-colors hover:border-lapis/50 hover:text-lapis"
            >
              <Terminal className="h-3 w-3 text-lapis" />
              Test MCP tools
            </Link>
          </div>
        </div>

        {/* 2. Always-Visible 1-Click Connect Panel for Claude Code, ChatGPT, Antigravity, Cursor, Codex & Claude App */}
        <div className="overflow-hidden border border-border bg-surface-code text-surface-code-foreground">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#2A2E37] px-3 py-2">
            <span className="truncate font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-200">
              1. Connect your agent
            </span>
            <button
              type="button"
              onClick={() => void handleCopyConnect()}
              className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 border border-white/15 bg-white/10 px-2 text-[11px] font-medium text-[#FAF9F5] transition-colors hover:border-primary hover:bg-primary"
            >
              {copiedConnect ? <Check className="h-3 w-3 text-live" /> : <Copy className="h-3 w-3" />}
              {copiedConnect ? 'Copied' : 'Copy setup'}
            </button>
          </div>
          <div className="no-scrollbar flex overflow-x-auto border-b border-white/10 bg-[#232730] px-1.5 pt-1.5">
            {(['claude', 'chatgpt', 'antigravity', 'cursor', 'codex', 'claude_desktop'] as const).map((client) => (
              <button
                key={client}
                type="button"
                onClick={() => setMcpClient(client)}
                className={cn(
                  'shrink-0 border-b-2 px-2 pb-1.5 font-mono text-[9.5px] uppercase transition-colors',
                  mcpClient === client
                    ? 'border-lapis text-[#FAF9F5]'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200',
                )}
              >
                {client === 'claude'
                  ? 'Claude Code'
                  : client === 'chatgpt'
                    ? 'ChatGPT'
                    : client === 'antigravity'
                      ? 'Antigravity'
                      : client === 'cursor'
                        ? 'Cursor'
                        : client === 'codex'
                          ? 'Codex'
                          : 'Claude App'}
              </button>
            ))}
          </div>
          <pre className="max-h-[148px] overflow-auto p-3 font-mono text-[10.5px] leading-[1.55] text-surface-code-foreground whitespace-pre-wrap break-words">
            {connectSnippet}
          </pre>
        </div>

        {/* Live Embed Status + Instant Test Card on /install and /verify */}
        {isInstallOrVerify && projectId ? (
          <div className="border border-border bg-card shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-raised/70 px-3.5 py-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-foreground">
                {embedHealth.state === 'connected' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-live" />
                ) : embedHealth.state === 'stale' ? (
                  <TriangleAlert className="h-3.5 w-3.5 text-amber-500" />
                ) : embedHealth.state === 'loading' ? (
                  <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/60" />
                )}
                Embed status
              </span>
              <button
                type="button"
                onClick={() => void refreshEmbedHealth()}
                aria-label="Refresh embed status"
                className="flex h-6 w-6 items-center justify-center text-muted-foreground transition-colors hover:bg-lapis-soft hover:text-lapis"
              >
                <RefreshCw className={cn('h-3 w-3', embedHealth.state === 'loading' && 'animate-spin')} />
              </button>
            </div>
            <div className="space-y-3 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className={cn(
                  'font-medium',
                  embedHealth.state === 'connected' ? 'text-live' : embedHealth.state === 'stale' ? 'text-amber-600 dark:text-amber-400' : 'text-foreground',
                )}>
                  {embedHealth.state === 'connected'
                    ? 'Connected & live'
                    : embedHealth.state === 'stale'
                      ? 'Ping is stale'
                      : embedHealth.state === 'loading'
                        ? 'Checking...'
                        : 'Waiting for first ping'}
                </span>
                {embedHealth.lastSeenAt ? (
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {new Date(embedHealth.lastSeenAt).toLocaleDateString()}
                  </span>
                ) : null}
              </div>
              <SendTestFeedbackButton projectId={projectId} variant="compact" />
            </div>
          </div>
        ) : null}

        {/* Compact Live Form Readiness Checklist on /feedback-form */}
        {isFormPage && formSelection ? (
          <div className="border border-border bg-card shadow-[var(--shadow-card)]">
            <div className="border-b border-border bg-surface-raised/70 px-3.5 py-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Form readiness
              </p>
            </div>
            <div className="divide-y divide-border/60 text-xs">
              <div className="flex items-center justify-between px-3.5 py-2">
                <span className="text-muted-foreground">Style preset</span>
                <span className="font-mono text-[11px] font-semibold uppercase text-foreground">
                  {formSelection.stylePreset || 'rounded'}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2">
                <span className="text-muted-foreground">Header art</span>
                <span className="font-mono text-[11px] font-semibold uppercase text-foreground">
                  {formSelection.headerArt || 'rocket'}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2">
                <span className="text-muted-foreground">Custom fields</span>
                <span className="font-mono text-[11px] font-semibold text-foreground">
                  {formSelection.customFields.length} / 3
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2">
                <span className="text-muted-foreground">Contrast &amp; mobile</span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-live">
                  <CheckCircle2 className="h-3 w-3" />
                  AA · 44px
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2">
                <span className="text-muted-foreground">Delivery</span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-live">
                  <span className="h-1.5 w-1.5 rounded-full bg-live" />
                  Remote sync
                </span>
              </div>
            </div>
            <div className="border-t border-border p-2.5">
              <button
                type="button"
                onClick={() => openContextSidebarPanel('captcha-guide')}
                className="flex h-8 w-full items-center justify-center gap-1.5 border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-lapis/50 hover:bg-lapis-soft hover:text-lapis"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-lapis" />
                How to get CAPTCHA keys
              </button>
            </div>
          </div>
        ) : null}

        {/* 1-Click Draft Changelog from Shipped Feedback on /release-notes */}
        {isChangelogPage && projectId ? (
          <div className="border border-lapis/35 bg-lapis-soft/35 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Megaphone className="h-3.5 w-3.5 text-lapis" />
              Close the loop in 1 click
            </p>
            <p className="mt-1 text-[11px] leading-4 text-muted-foreground">
              Pull your latest shipped feedback items into a pre-filled release note draft.
            </p>
            <button
              type="button"
              disabled={draftingChangelog}
              onClick={() => void handleDraftChangelogFromShipped()}
              className="mt-2.5 flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 border border-primary bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {draftingChangelog ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {draftingChangelog ? 'Building draft...' : 'Draft changelog from shipped'}
            </button>
          </div>
        ) : null}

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
            <div className="space-y-2.5 p-3.5">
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
              {projectId ? (
                <button
                  type="button"
                  onClick={handleDraftFromSelection}
                  className="flex h-8 w-full items-center justify-center gap-1.5 border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-lapis/50 hover:bg-lapis-soft hover:text-lapis"
                >
                  <Megaphone className="h-3.5 w-3.5" />
                  Draft changelog note
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* 3. Ready-to-Run Context Prompt for Current Page */}
        <div className="overflow-hidden border border-border bg-surface-code text-surface-code-foreground">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#2A2E37] px-3 py-2">
            <span className="truncate font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-300">
              2. {context.promptTitle}
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 border border-white/15 bg-white/10 px-2 text-[11px] font-medium text-[#FAF9F5] transition-colors hover:border-primary hover:bg-primary"
            >
              {copied ? <Check className="h-3 w-3 text-live" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : context.copyLabel || 'Copy prompt'}
            </button>
          </div>
          <pre className="max-h-[160px] overflow-auto p-3 font-mono text-[10.5px] leading-[1.55] text-surface-code-foreground whitespace-pre-wrap break-words">
            {context.promptCode}
          </pre>
        </div>

        {/* 4. 1-Click Copy Essentials (including llms.txt copied cleanly, not dumped as raw page) */}
        <div className="border border-border bg-card shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between border-b border-border bg-surface-raised/60 px-3.5 py-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
              Quick copy
            </p>
            <button
              type="button"
              onClick={() => setShowToolsPeek((v) => !v)}
              className="font-mono text-[10px] font-semibold text-lapis hover:underline"
            >
              {showToolsPeek ? 'Hide tools' : 'What can it do?'}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 p-2.5">
            {publishableKey ? (
              <button
                type="button"
                onClick={() => void handleCopyChip('Key', publishableKey)}
                className="inline-flex h-7 items-center gap-1 border border-border bg-background px-2 font-mono text-[10px] font-medium text-foreground transition-colors hover:border-lapis/50 hover:bg-lapis-soft hover:text-lapis"
                title={publishableKey}
              >
                {copiedKeyChip === 'Key' ? <Check className="h-3 w-3 text-live" /> : <Copy className="h-3 w-3" />}
                {copiedKeyChip === 'Key' ? 'Copied' : 'fb_pub_ key'}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void handleCopyChip('MCP URL', mcpUrl)}
              className="inline-flex h-7 items-center gap-1 border border-border bg-background px-2 font-mono text-[10px] font-medium text-foreground transition-colors hover:border-lapis/50 hover:bg-lapis-soft hover:text-lapis"
              title={mcpUrl}
            >
              {copiedKeyChip === 'MCP URL' ? <Check className="h-3 w-3 text-live" /> : <Copy className="h-3 w-3" />}
              {copiedKeyChip === 'MCP URL' ? 'Copied' : '/api/mcp'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyChip('llms.txt', 'https://www.feedbacks.dev/llms.txt')}
              className="inline-flex h-7 items-center gap-1 border border-border bg-background px-2 font-mono text-[10px] font-medium text-foreground transition-colors hover:border-lapis/50 hover:bg-lapis-soft hover:text-lapis"
              title="Copy machine-readable llms.txt URL for your AI agent"
            >
              {copiedKeyChip === 'llms.txt' ? <Check className="h-3 w-3 text-live" /> : <FileCode2 className="h-3 w-3" />}
              {copiedKeyChip === 'llms.txt' ? 'Copied' : 'llms.txt URL'}
            </button>
            {liveBoardUrl ? (
              <button
                type="button"
                onClick={() => void handleCopyChip('Board URL', liveBoardUrl)}
                className="inline-flex h-7 items-center gap-1 border border-border bg-background px-2 font-mono text-[10px] font-medium text-foreground transition-colors hover:border-lapis/50 hover:bg-lapis-soft hover:text-lapis"
                title={liveBoardUrl}
              >
                {copiedKeyChip === 'Board URL' ? <Check className="h-3 w-3 text-live" /> : <Globe className="h-3 w-3" />}
                {copiedKeyChip === 'Board URL' ? 'Copied' : `/p/${boardSlug}`}
              </button>
            ) : null}
          </div>
          {showToolsPeek ? (
            <div className="border-t border-border bg-surface-raised/50 px-3 py-2.5 text-[11px] text-muted-foreground">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-foreground">
                Popular MCP actions your agent can run
              </p>
              <ul className="mt-1.5 space-y-1 font-mono text-[10.5px]">
                <li><strong className="text-foreground">list_top_signals</strong> · MRR-ranked bugs</li>
                <li><strong className="text-foreground">get_agent_fix_packet</strong> · Full repro &amp; logs</li>
                <li><strong className="text-foreground">configure_feedback_form</strong> · Live UI edits</li>
                <li><strong className="text-foreground">configure_public_board</strong> · Cover &amp; roadmap</li>
                <li><strong className="text-foreground">mark_shipped_and_notify</strong> · Close loop</li>
              </ul>
            </div>
          ) : null}
        </div>
        </>
        )}
      </div>

      <div className="shrink-0 border-t border-border px-4 py-2.5">
        <p className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="live-signal-dot relative inline-block h-1.5 w-1.5 rounded-full bg-live" />
            MCP 36 tools live
          </span>
          <span>⌘. toggle</span>
        </p>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop docked right Agent Dock sidebar (>=1280px / xl:) */}
      {open ? (
        <aside
          aria-label="Agent Dock sidebar"
          className="hidden shrink-0 border-l border-border bg-surface-sidebar xl:block xl:w-[308px]"
        >
          {railBody}
        </aside>
      ) : null}

      {/* Slide-over drawer for screens < 1280px when user explicitly opens Agent Dock */}
      {open ? (
        <ModalPortal>
        <div className="xl:hidden">
          <div
            className="fixed inset-0 z-[90] bg-black/40 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside
            ref={mobileDrawerRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            data-copilot-drawer="true"
            aria-label="Agent Dock sidebar"
            className="fixed inset-y-0 right-0 z-[95] w-[308px] max-w-[90vw] border-l border-border bg-surface-sidebar shadow-[var(--shadow-float)] focus:outline-none"
          >
            {railBody}
          </aside>
        </div>
        </ModalPortal>
      ) : null}
    </>
  )
}
