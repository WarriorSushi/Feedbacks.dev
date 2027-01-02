'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Flame,
  Laptop,
  Layers,
  Mail,
  Rocket,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react'
import { WIDGET_STYLE_PRESETS, type WidgetStylePreset } from '@feedbacks/shared'
import { Button } from '@/components/ui/button'
import { BrandWordmark } from '@/components/brand-wordmark'
import { ThemeToggle } from '@/components/theme-toggle'
import { toast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

interface OnboardingClientProps {
  initialName: string
  userEmail: string
  savedOnboarding: Record<string, string>
  activeProject: {
    id: string
    name: string
    publishableKey: string
  } | null
  isAlreadyPro: boolean
  appOrigin: string
}

const TOTAL_SCREENS = 9

const DISCOVERY_OPTIONS = [
  { id: 'product_hunt', label: 'Product Hunt', sub: 'Launch feed or daily leaderboard' },
  { id: 'x_twitter', label: 'X / Twitter', sub: 'Founder or vibe-coder thread' },
  { id: 'yc_hn', label: 'Y Combinator / HN', sub: 'Show HN, Bookface, or YC community' },
  { id: 'ai_search', label: 'ChatGPT / Claude / Perplexity', sub: 'Recommended by an AI assistant' },
  { id: 'youtube', label: 'YouTube / Video', sub: 'Build-in-public demo or tutorial' },
  { id: 'friend', label: 'Friend or Teammate', sub: 'Word-of-mouth invite' },
  { id: 'github', label: 'GitHub / Open Source', sub: 'Repo, README, or widget badge' },
  { id: 'other', label: 'Google or Other', sub: 'Web search, blog, or directory' },
] as const

const PERSONA_OPTIONS = [
  {
    id: 'vibe_coder',
    label: 'Vibe Coder / AI Builder',
    sub: 'I ship fast with Codex, Claude, Cursor, Bolt, or Lovable and want zero friction.',
    badge: 'Most popular',
  },
  {
    id: 'solo_founder',
    label: 'Solo Founder / Indie Maker',
    sub: 'I run product, support, and code myself and hate bloated enterprise tools.',
  },
  {
    id: 'product_engineer',
    label: 'Product & Full-Stack Engineer',
    sub: 'I want console errors, failed network calls, and clean agent fix specs.',
  },
  {
    id: 'startup_team',
    label: 'Startup Product Team',
    sub: 'We want MRR-ranked signals, a Notion-clean public board, and automated changelogs.',
  },
] as const

const STACK_OPTIONS = ['Next.js', 'React / Vite', 'Vue / Nuxt', 'Plain HTML / Any Site', 'iOS / Android Mobile'] as const

const AI_TOOL_OPTIONS = [
  { id: 'codex_app', label: 'Codex App (Mac / Win / Linux)', sub: 'OpenAI Codex desktop app & CLI' },
  { id: 'claude_desktop', label: 'Claude Desktop App', sub: 'Anthropic desktop app on macOS or Windows' },
  { id: 'claude_code', label: 'Claude Code (Terminal)', sub: '1-command HTTP Remote MCP' },
  { id: 'cursor', label: 'Cursor IDE', sub: '.cursor/mcp.json native agent tools' },
  { id: 'antigravity', label: 'Google Antigravity', sub: 'Agentic IDE with streamable MCP' },
  { id: 'chatgpt', label: 'ChatGPT Desktop / Web', sub: 'Custom MCP connector' },
] as const

const PAIN_OPTIONS = [
  {
    id: 'vague_bugs',
    label: 'Users say "it is broken" with zero logs or screenshots',
    impactHours: 7.5,
    fixHeadline: 'Flight-Recorder attaches console errors & failed API calls automatically.',
  },
  {
    id: 'scattered_dms',
    label: 'Feedbacks get buried across DMs, Discord, email & Notion',
    impactHours: 5.5,
    fixHeadline: 'One ~20 KB gzip widget + public voting board funnels every signal into one inbox.',
  },
  {
    id: 'what_to_ship',
    label: 'Hard to tell which feature request actually drives revenue',
    impactHours: 6.0,
    fixHeadline: 'AI Signals cluster duplicates and rank every theme by real customer MRR.',
  },
  {
    id: 'voter_tax',
    label: 'Canny & legacy boards charge $99-$399/mo per tracked voter',
    impactHours: 4.5,
    fixHeadline: 'Flat $0 Free or $19/mo Pro forever - unlimited tracked voters included.',
  },
  {
    id: 'autonomous_agent',
    label: 'I want my AI coding agent to read bugs and ship fixes for me',
    impactHours: 8.5,
    fixHeadline: '36-tool Remote MCP lets Codex, Claude, and Cursor triage, fix, and publish updates.',
  },
] as const

export function OnboardingClient({
  initialName,
  userEmail,
  savedOnboarding,
  activeProject,
  isAlreadyPro,
  appOrigin,
}: OnboardingClientProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const isReadOnlyPreview = searchParams.get('preview') === '1'
  const [step, setStep] = useState(1)

  useEffect(() => {
    const requestedStep = Number(searchParams.get('step'))
    if (requestedStep >= 1 && requestedStep <= TOTAL_SCREENS) {
      setStep(requestedStep)
    }
  }, [searchParams])
  const [displayName, setDisplayName] = useState(initialName)
  const [discoverySource, setDiscoverySource] = useState(savedOnboarding.discoverySource || 'product_hunt')
  const [builderPersona, setBuilderPersona] = useState(savedOnboarding.builderPersona || 'vibe_coder')
  const [primaryStack, setPrimaryStack] = useState(savedOnboarding.primaryStack || 'Next.js')
  const [primaryAiTool, setPrimaryAiTool] = useState(savedOnboarding.primaryAiTool || 'codex_app')
  const [osPlatform, setOsPlatform] = useState<'mac' | 'windows' | 'linux'>('mac')
  const [topPainPoint, setTopPainPoint] = useState(savedOnboarding.topPainPoint || 'vague_bugs')
  const [selectedStylePreset, setSelectedStylePreset] = useState<WidgetStylePreset>(
    (savedOnboarding.selectedStylePreset as WidgetStylePreset) || 'rounded',
  )
  const [saving, setSaving] = useState(false)
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly')
  const [copiedPrompt, setCopiedPrompt] = useState(false)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)

  const firstName = (displayName.trim().split(/\s+/)[0] || 'Builder').slice(0, 28)
  const chosenPain = PAIN_OPTIONS.find((p) => p.id === topPainPoint) || PAIN_OPTIONS[0]
  const chosenAi = AI_TOOL_OPTIONS.find((a) => a.id === primaryAiTool) || AI_TOOL_OPTIONS[0]
  const chosenPreset = WIDGET_STYLE_PRESETS.find((p) => p.id === selectedStylePreset) || WIDGET_STYLE_PRESETS[0]

  // Endowed progress effect: start at 14% on screen 1 so momentum feels immediate
  const progressPct = Math.min(100, Math.round(14 + ((step - 1) / (TOTAL_SCREENS - 1)) * 86))

  const persistProgress = async (completed = false) => {
    if (isReadOnlyPreview) return
    try {
      await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: displayName.trim() || undefined,
          discoverySource,
          builderPersona,
          primaryStack,
          primaryAiTool,
          topPainPoint,
          selectedStylePreset,
          projectId: activeProject?.id,
          completed,
        }),
      })
    } catch {
      // Non-blocking save
    }
  }

  const goNext = async () => {
    void persistProgress(step >= TOTAL_SCREENS)
    if (step < TOTAL_SCREENS) {
      setStep((s) => s + 1)
    }
  }

  const goBack = () => {
    if (step > 1) setStep((s) => s - 1)
  }

  const vibeInstallPrompt = useMemo(() => {
    const key = activeProject?.publishableKey || 'YOUR_PROJECT_PUBLIC_KEY'
    const osPathHint =
      primaryAiTool === 'codex_app'
        ? osPlatform === 'windows'
          ? 'Config file: %USERPROFILE%\\.codex\\config.toml'
          : 'Config file: ~/.codex/config.toml'
        : primaryAiTool === 'claude_desktop'
          ? osPlatform === 'windows'
            ? 'Config file: %APPDATA%\\Claude\\claude_desktop_config.json'
            : osPlatform === 'linux'
              ? 'Config file: ~/.config/Claude/claude_desktop_config.json'
              : 'Config file: ~/Library/Application Support/Claude/claude_desktop_config.json'
          : ''

    return [
      `Add the feedbacks.dev widget (${selectedStylePreset} style) to my ${primaryStack} app.`,
      `1. Place <div data-feedbacks-host="${key}"></div> and <script src="${appOrigin}/widget/latest.js" data-project="${key}" defer></script> in my root layout so it loads once across every page.`,
      `2. Verify there are zero TypeScript or CSP warnings and tell me where to click to send my first test report.`,
      osPathHint ? `3. (${chosenAi.label} · ${osPlatform.toUpperCase()}) ${osPathHint} -> Remote MCP endpoint: ${appOrigin}/api/mcp` : `3. Remote MCP endpoint (36 tools): ${appOrigin}/api/mcp`,
    ].join('\n')
  }, [activeProject?.publishableKey, appOrigin, chosenAi.label, osPlatform, primaryAiTool, primaryStack, selectedStylePreset])

  const handleFinishFree = async () => {
    setSaving(true)
    await persistProgress(true)
    router.push(activeProject ? '/dashboard' : '/projects/new')
  }

  const handleUpgradePro = async () => {
    setCheckoutLoading(true)
    setCheckoutError(null)
    await persistProgress(true)
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ billingPeriod }),
      })
      const payload = (await res.json().catch(() => ({}))) as { url?: string; checkoutUrl?: string; error?: string; message?: string }
      const redirectUrl = payload.url || payload.checkoutUrl
      if (res.ok && redirectUrl) {
        window.location.assign(redirectUrl)
        return
      }
      setCheckoutError(payload.message || payload.error || 'Checkout is currently unavailable in this environment. You can start on Free and upgrade anytime from Billing.')
    } catch {
      setCheckoutError('Could not reach billing checkout. Continue on Free and upgrade anytime from Billing.')
    } finally {
      setCheckoutLoading(false)
    }
  }

  return (
    <div className="min-h-dvh bg-surface-canvas text-foreground flex flex-col">
      {/* Top Shell */}
      <header className="border-b border-border bg-card/85 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight">
            <BrandWordmark className="text-sm" />
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="shrink-0 whitespace-nowrap font-mono text-[11px] font-medium text-muted-foreground">
              STEP {step} OF {TOTAL_SCREENS}
            </span>
            <div className="sm:hidden">
              <ThemeToggle collapsed />
            </div>
            <div className="hidden sm:block">
              <ThemeToggle className="h-8" />
            </div>
            <button
              type="button"
              onClick={handleFinishFree}
              className="shrink-0 whitespace-nowrap text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <span className="sm:hidden">Skip</span>
              <span className="hidden sm:inline">Skip to console</span>
            </button>
          </div>
        </div>
        <div className="h-1 w-full bg-border/60" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
          <div
            className="h-full bg-primary transition-[width] duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Center Stage */}
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="rounded-sm border border-border bg-card p-6 shadow-[var(--shadow-card)] sm:p-9">
          {/* SCREEN 1: Name */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-lapis">
                  01 / Welcome to feedbacks.dev
                </p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  First, what should we call you?
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  We will tailor your AI agent prompts, widget vibe, and workspace around how you build. Takes 45 seconds.
                </p>
              </div>

              <div className="space-y-2">
                <label htmlFor="onb-name" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Your name or handle
                </label>
                <input
                  id="onb-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void goNext()
                  }}
                  placeholder="Alex"
                  maxLength={80}
                  autoFocus
                  className="h-12 w-full rounded-sm border border-input bg-background px-3.5 text-base font-medium text-foreground focus:border-lapis focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <p className="text-xs text-muted-foreground">
                  Signed in as <span className="font-mono text-foreground">{userEmail}</span>
                </p>
              </div>

              <div className="rounded-sm border border-border bg-surface-raised/70 p-3.5 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">Hey {firstName}</span> - by screen 9 you will have a ready-to-paste prompt for your exact AI coding app and a custom widget style.
              </div>
            </div>
          )}

          {/* SCREEN 2: Attribution */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-lapis">
                  02 / Quick Question
                </p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  Nice to meet you, {firstName}. How did you find us?
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Helps us double down on the communities where builders actually hang out.
                </p>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {DISCOVERY_OPTIONS.map((item) => {
                  const selected = discoverySource === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDiscoverySource(item.id)}
                      className={cn(
                        'flex items-start justify-between gap-3 rounded-sm border p-3.5 text-left transition-[background-color,border-color,color,box-shadow]',
                        selected
                          ? 'border-lapis bg-lapis-soft/55 ring-1 ring-lapis'
                          : 'border-border bg-background hover:border-foreground/30 hover:bg-surface-raised/60',
                      )}
                    >
                      <div>
                        <p className="text-sm font-semibold text-foreground">{item.label}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{item.sub}</p>
                      </div>
                      <span
                        className={cn(
                          'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                          selected ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40',
                        )}
                      >
                        {selected && <Check className="h-2.5 w-2.5" />}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* SCREEN 3: Persona & Stack */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-lapis">
                  03 / How You Ship
                </p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  Which describes how you build best?
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Whether you vibe-code in prompts or run a multi-repo SaaS, we remove the jargon that does not matter to you.
                </p>
              </div>

              <div className="space-y-2.5">
                {PERSONA_OPTIONS.map((item) => {
                  const selected = builderPersona === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setBuilderPersona(item.id)}
                      className={cn(
                        'flex w-full items-start justify-between gap-3 rounded-sm border p-3.5 text-left transition-[background-color,border-color,color,box-shadow]',
                        selected
                          ? 'border-lapis bg-lapis-soft/55 ring-1 ring-lapis'
                          : 'border-border bg-background hover:border-foreground/30',
                      )}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-foreground">{item.label}</p>
                          {'badge' in item && item.badge ? (
                            <span className="rounded-sm bg-[#F386A1]/30 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                              {item.badge}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">{item.sub}</p>
                      </div>
                      <span
                        className={cn(
                          'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                          selected ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40',
                        )}
                      >
                        {selected && <Check className="h-2.5 w-2.5" />}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="space-y-2 pt-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Primary app stack
                </p>
                <div className="flex flex-wrap gap-2">
                  {STACK_OPTIONS.map((stack) => (
                    <button
                      key={stack}
                      type="button"
                      onClick={() => setPrimaryStack(stack)}
                      className={cn(
                        'rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors',
                        primaryStack === stack
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-foreground hover:bg-surface-raised',
                      )}
                    >
                      {stack}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SCREEN 4: Primary AI Agent App */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-lapis">
                  04 / Your AI Teammate
                </p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  Which AI app do you build with most?
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Your AI can control this entire product over Remote MCP - installing the widget, styling your form, fixing bugs, and publishing release notes.
                </p>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {AI_TOOL_OPTIONS.map((tool) => {
                  const selected = primaryAiTool === tool.id
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => setPrimaryAiTool(tool.id)}
                      className={cn(
                        'flex items-start justify-between gap-3 rounded-sm border p-3.5 text-left transition-[background-color,border-color,color,box-shadow]',
                        selected
                          ? 'border-lapis bg-lapis-soft/55 ring-1 ring-lapis'
                          : 'border-border bg-background hover:border-foreground/30',
                      )}
                    >
                      <div>
                        <p className="text-sm font-semibold text-foreground">{tool.label}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{tool.sub}</p>
                      </div>
                      <Bot className={cn('h-4 w-4 shrink-0', selected ? 'text-lapis' : 'text-muted-foreground')} />
                    </button>
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-surface-raised/60 px-3.5 py-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Laptop className="h-3.5 w-3.5" />
                  Your operating system:
                </span>
                <div className="inline-flex rounded-sm border border-border bg-background p-0.5">
                  {([
                    ['mac', 'macOS'],
                    ['windows', 'Windows'],
                    ['linux', 'Linux'],
                  ] as const).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setOsPlatform(id)}
                      className={cn(
                        'rounded-sm px-2.5 py-1 text-xs font-medium transition-colors',
                        osPlatform === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SCREEN 5: Biggest Feedback Pain */}
          {step === 5 && (
            <div className="space-y-6">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-lapis">
                  05 / Bottleneck Diagnosis
                </p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  What frustrates you most about user feedbacks right now?
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Pick the #1 bottleneck you want eliminated this week.
                </p>
              </div>

              <div className="space-y-2.5">
                {PAIN_OPTIONS.map((pain) => {
                  const selected = topPainPoint === pain.id
                  return (
                    <button
                      key={pain.id}
                      type="button"
                      onClick={() => setTopPainPoint(pain.id)}
                      className={cn(
                        'flex w-full flex-col gap-1 rounded-sm border p-3.5 text-left transition-[background-color,border-color,color,box-shadow]',
                        selected
                          ? 'border-lapis bg-lapis-soft/55 ring-1 ring-lapis'
                          : 'border-border bg-background hover:border-foreground/30',
                      )}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold text-foreground">{pain.label}</span>
                        <span className="font-mono text-[11px] font-semibold text-lapis">
                          ~{pain.impactHours}h/wk saved
                        </span>
                      </div>
                      {selected && (
                        <p className="text-xs font-medium text-muted-foreground">
                          How we solve it: {pain.fixHeadline}
                        </p>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* SCREEN 6: Pick Form Style Vibe */}
          {step === 6 && (
            <div className="space-y-6">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-lapis">
                  06 / Widget Aesthetic
                </p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  Pick a feedbacks form style that matches your vibe
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Includes our brand-new Ultra Minimal, Terminal Mono, Frosted Glass, and Warm Editorial styles. Change anytime remotely without touching code.
                </p>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {WIDGET_STYLE_PRESETS.map((preset) => {
                  const selected = selectedStylePreset === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedStylePreset(preset.id)}
                      className={cn(
                        'flex flex-col justify-between gap-2 rounded-sm border p-3.5 text-left transition-[background-color,border-color,color,box-shadow]',
                        selected
                          ? 'border-lapis bg-lapis-soft/55 ring-1 ring-lapis'
                          : 'border-border bg-background hover:border-foreground/30',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">{preset.label}</span>
                        {preset.badge ? (
                          <span className="rounded-sm border border-border bg-surface-raised px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                            {preset.badge}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">{preset.description}</p>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* SCREEN 7: Cal AI Personalized Value Blueprint */}
          {step === 7 && (
            <div className="space-y-6">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
                  07 / Your Custom Blueprint Is Ready
                </p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  {firstName}&apos;s AI-Native Feedbacks Loop
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Calibrated for <strong className="text-foreground">{primaryStack}</strong> + <strong className="text-foreground">{chosenAi.label}</strong> with the <strong className="text-foreground">{chosenPreset.label}</strong> widget.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-sm border border-border bg-surface-raised/65 p-4">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    DEBUGGING SAVED
                  </p>
                  <p className="mt-1 text-2xl font-bold text-foreground">
                    {Math.round(chosenPain.impactHours * 4)} hrs<span className="text-xs font-normal text-muted-foreground">/mo</span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">Auto-captured console & network traces</p>
                </div>

                <div className="rounded-sm border border-border bg-surface-raised/65 p-4">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    VOTER TAX SAVED
                  </p>
                  <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                    $4,560<span className="text-xs font-normal text-muted-foreground">/yr</span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">vs. $399/mo per-voter roadmaps</p>
                </div>

                <div className="rounded-sm border border-border bg-surface-raised/65 p-4">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    AGENT CONTROL
                  </p>
                  <p className="mt-1 text-2xl font-bold text-lapis">
                    36 tools
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">Full-app MCP for {chosenAi.label.split(' ')[0]}</p>
                </div>
              </div>

              <div className="space-y-2.5 rounded-sm border border-border bg-background p-4">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-foreground">
                  How your closed loop runs:
                </p>
                <div className="grid gap-2 text-xs text-muted-foreground">
                  <div className="flex items-start gap-2.5">
                    <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lapis" />
                    <span><strong className="text-foreground">1. Capture:</strong> Users send feedbacks through your ~20 KB gzip <strong className="text-foreground">{chosenPreset.label}</strong> widget with zero page slowdown.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Terminal className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lapis" />
                    <span><strong className="text-foreground">2. Delegate to AI:</strong> Ask <strong className="text-foreground">{chosenAi.label}</strong> to pull the top bug fix packet and patch your {primaryStack} repo.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Rocket className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lapis" />
                    <span><strong className="text-foreground">3. Close the loop:</strong> Publish a What&apos;s New note and notify every voter & board subscriber in one click.</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SCREEN 8: 1-Paste Vibe-Coder AI Setup */}
          {step === 8 && (
            <div className="space-y-6">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-lapis">
                  08 / Zero-Code Vibe Install
                </p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  Let {chosenAi.label.split(' ')[0]} wire everything up for you
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  No hunting through docs. Copy this single prompt into {chosenAi.label} ({osPlatform === 'mac' ? 'macOS' : osPlatform === 'windows' ? 'Windows' : 'Linux'}) and your AI does the setup.
                </p>
              </div>

              <div className="rounded-sm border border-border bg-[#1E222A] p-4 text-[#FAF9F5]">
                <div className="flex items-center justify-between gap-2 border-b border-[#343A46] pb-2.5">
                  <span className="font-mono text-[11px] text-[#BAC1CE]">
                    {chosenAi.label} · {primaryStack} prompt
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(vibeInstallPrompt)
                        setCopiedPrompt(true)
                        window.setTimeout(() => setCopiedPrompt(false), 2000)
                      } catch {
                        toast({
                          title: 'Could not copy prompt',
                          description: 'Select and copy the prompt text manually.',
                          variant: 'destructive',
                        })
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-sm bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground transition-transform active:scale-95"
                  >
                    {copiedPrompt ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedPrompt ? 'Copied prompt' : 'Copy prompt'}
                  </button>
                </div>
                <pre className="mt-3 overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#E6E8EE]">
                  {vibeInstallPrompt}
                </pre>
              </div>

              {!activeProject ? (
                <div className="flex flex-col gap-3 rounded-sm border border-lapis/40 bg-lapis-soft/35 p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                  <p className="leading-5 text-foreground">
                    <strong className="font-semibold">Heads up:</strong> The prompt above uses a placeholder key until you create your first project. Create it now to get your real <code className="font-mono">fb_pub_...</code> key.
                  </p>
                  <Button asChild size="sm" className="shrink-0">
                    <Link href="/projects/new">Create project now</Link>
                  </Button>
                </div>
              ) : null}

              <p className="text-xs text-muted-foreground">
                You can also find this prompt anytime in the right-hand <strong className="text-foreground">Agent Dock</strong> inside your console.
              </p>
            </div>
          )}

          {/* SCREEN 9: High-Converting Cal AI Plan Reveal (Pro $19/mo vs Free $0) */}
          {step === 9 && (
            <div className="space-y-6">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-lapis">
                  09 / Choose How You Start
                </p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  Unlock the full Pro growth engine, or start $0 Free forever
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Transparent flat pricing with zero per-seat or per-voter taxes. Pick whichever fits where your product is today.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-[1.18fr_0.82fr]">
                {/* Pro Card */}
                <div className="relative flex flex-col justify-between rounded-sm border-2 border-lapis bg-surface-raised/55 p-5 shadow-[var(--shadow-card)]">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-lapis">
                        <Crown className="h-3.5 w-3.5" />
                        Pro Flat · Best for shipping fast
                      </span>
                      <span className="rounded-sm bg-[#F386A1]/35 px-2 py-0.5 font-mono text-[10px] font-bold text-foreground">
                        SAVE $4,560/YR
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-bold tracking-tight tabular-nums">
                          ${billingPeriod === 'yearly' ? '15' : '19'}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {billingPeriod === 'yearly' ? '/ mo billed annually ($180/yr)' : '/ month flat · unlimited voters & seats'}
                        </span>
                      </div>
                      <div role="tablist" aria-label="Pro billing period" className="segmented-track">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={billingPeriod === 'monthly'}
                          onClick={() => setBillingPeriod('monthly')}
                          className="segmented-item h-7 px-2.5 text-[11px]"
                        >
                          Monthly
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={billingPeriod === 'yearly'}
                          onClick={() => setBillingPeriod('yearly')}
                          className="segmented-item h-7 px-2.5 text-[11px]"
                        >
                          Annual (-21%)
                        </button>
                      </div>
                    </div>

                    <ul className="mt-4 space-y-2 text-xs text-foreground">
                      <li className="flex items-start gap-2">
                        <BarChart3 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lapis" />
                        <span><strong>Full 365-Day Analytics Suite:</strong> MRR-at-risk attribution, top pages with bugs, 90-day changelog CTR & funnels</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lapis" />
                        <span><strong>Automated Closed-Loop & Changelog Emails:</strong> Notify subscribers & voters when features ship + daily digests</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lapis" />
                        <span><strong>100% Custom White-Label Branding:</strong> Remove &quot;Powered by feedbacks.dev&quot; across widget, updates & public board</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lapis" />
                        <span><strong>Unlimited Everything:</strong> Unlimited projects, monthly feedbacks, webhooks, scheduled releases & delivery logs</span>
                      </li>
                    </ul>
                  </div>

                  <div className="mt-5 space-y-2">
                    {isAlreadyPro ? (
                      <Button onClick={handleFinishFree} className="w-full border border-primary bg-primary text-primary-foreground hover:bg-primary/90">
                        Pro is active on your workspace - Enter Console
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    ) : (
                      <Button
                        onClick={handleUpgradePro}
                        disabled={checkoutLoading}
                        className="w-full border border-primary bg-primary text-primary-foreground hover:bg-primary/90"
                      >
                        {checkoutLoading
                          ? 'Opening Dodo checkout...'
                          : billingPeriod === 'yearly'
                            ? 'Unlock Pro - $15/mo ($180/yr)'
                            : 'Unlock Pro - $19/mo flat'}
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    )}
                    <p className="text-center text-[11px] text-muted-foreground">
                      Secure checkout via Dodo Payments. Cancel anytime in 1 click; downgrades never delete data.
                    </p>
                  </div>
                </div>

                {/* Free Card */}
                <div className="flex flex-col justify-between rounded-sm border border-border bg-background p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Free Forever
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        No card needed
                      </span>
                    </div>

                    <div className="mt-3 flex items-baseline gap-1.5">
                      <span className="text-3xl font-bold tracking-tight">$0</span>
                      <span className="text-xs text-muted-foreground">/ forever</span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      Just getting started or validating a side project? Free works great on its own with zero trial countdown:
                    </p>

                    <ul className="mt-3.5 space-y-2 text-xs text-muted-foreground">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span><strong className="text-foreground">2 live projects</strong> & <strong className="text-foreground">500 feedbacks/mo</strong></span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>All <strong className="text-foreground">8 widget styles</strong> + Flight-Recorder</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>All <strong className="text-foreground">36 Remote MCP tools</strong> for your AI agent</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>Notion-style <strong className="text-foreground">Public Board</strong> + 7d basic stats</span>
                      </li>
                    </ul>
                  </div>

                  <div className="mt-5">
                    <Button
                      variant="outline"
                      onClick={handleFinishFree}
                      disabled={saving}
                      className="w-full"
                    >
                      {saving ? 'Entering console...' : 'Start on $0 Free Forever'}
                    </Button>
                  </div>
                </div>
              </div>

              {checkoutError ? (
                <div className="rounded-sm border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-foreground">
                  {checkoutError}
                </div>
              ) : null}
            </div>
          )}

          {/* Footer Navigation Controls (Steps 1-8) */}
          <div className="mt-8 flex items-center justify-between gap-3 border-t border-border pt-5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={goBack}
              disabled={step === 1}
              className={cn(step === 1 && 'invisible')}
            >
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Back
            </Button>

            {step < TOTAL_SCREENS ? (
              <Button
                type="button"
                onClick={goNext}
                className="border border-primary bg-primary px-6 text-primary-foreground hover:bg-primary/90"
              >
                Continue
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Flame className="h-3.5 w-3.5 text-[#D94D73]" />
                Or earn Pro free by inviting 5 builders inside Console -&gt; Pro for free
              </span>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
