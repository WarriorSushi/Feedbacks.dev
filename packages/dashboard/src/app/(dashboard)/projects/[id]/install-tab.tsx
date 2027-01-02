'use client'

import * as React from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  buildFeedbackApiUrl,
  buildRuntimeWidgetConfig,
  generateInstallSnippets,
  getWidgetExpectation,
  getWidgetModeLabel,
  type InstallSnippet,
  buildWidgetScriptUrl,
} from '@feedbacks/shared'
import type { Project } from '@/lib/types'
import { publicEnv } from '@/lib/public-env'
import { Button } from '@/components/ui/button'
import { CodeSnippet } from '@/components/code-snippet'
import { Badge } from '@/components/ui/badge'
import { PageHeader, SectionPanel } from '@/components/ui/workspace-shell'
import { InfoTip } from '@/components/ui/info-tip'
import { SendTestFeedbackButton } from '@/components/send-test-feedback-button'
import { CaptureLinksCard } from '@/components/capture-links-card'
import { ArrowRight, Bot, CheckCircle2, Code2, KeyRound, Link2, Loader2, RefreshCw, ShieldCheck, Smartphone, Sparkles, X, XCircle } from 'lucide-react'
import { CopyButton } from '@/components/copy-button'
import { buildMobileStackGuides, type MobileStackId } from '@/lib/mobile-snippets'

interface InstallTabProps {
  project: Project
  projectKey: string
}

interface SetupTokenStatus {
  token_id: string
  expires_at: string
  revoked_at: string | null
  created_at: string
}

type InstallPlatform = 'website' | 'wordpress' | 'html-block' | 'react' | 'next' | 'vue' | 'mobile'
type InstallSection = 'quick' | 'capture' | 'agent' | 'identify' | 'security'

export function InstallTab({
  project,
  projectKey,
}: InstallTabProps) {
  const [activeSection, setActiveSection] = React.useState<InstallSection>('quick')
  const [setupPacket, setSetupPacket] = React.useState<{ tokenId: string; packetUrl: string; expiresAt: string } | null>(null)
  const [setupPacketLoading, setSetupPacketLoading] = React.useState(false)
  const [setupTokensLoading, setSetupTokensLoading] = React.useState(false)
  const [revokingTokenId, setRevokingTokenId] = React.useState<string | null>(null)
  const [setupPacketError, setSetupPacketError] = React.useState<string | null>(null)
  const [setupTokens, setSetupTokens] = React.useState<SetupTokenStatus[]>([])
  const [activePlatform, setActivePlatform] = React.useState<InstallPlatform>('website')
  const [activeMobileStack, setActiveMobileStack] = React.useState<MobileStackId>('react-native')
  const [hasCopiedSnippet, setHasCopiedSnippet] = React.useState(false)
  const [createdBannerDismissed, setCreatedBannerDismissed] = React.useState(false)
  const otherMenuRef = React.useRef<HTMLDetailsElement>(null)

  const searchParams = useSearchParams()
  const isNewlyCreated = searchParams.get('created') === '1'
  const requestedPlatform = searchParams.get('platform')
  const requestedSection = searchParams.get('section')

  React.useEffect(() => {
    if (
      requestedSection === 'quick' ||
      requestedSection === 'capture' ||
      requestedSection === 'agent' ||
      requestedSection === 'identify' ||
      requestedSection === 'security'
    ) {
      setActiveSection(requestedSection)
    }
  }, [requestedSection])

  React.useEffect(() => {
    if (requestedPlatform === 'mobile') setActivePlatform('mobile')
    else if (requestedPlatform === 'website' || requestedPlatform === 'both') setActivePlatform('website')
  }, [requestedPlatform])
  const appOrigin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
  const savedConfig = React.useMemo(
    () => project.settings?.widget_config || {},
    [project.settings?.widget_config],
  )
  const snippets = React.useMemo<InstallSnippet[]>(
    () => generateInstallSnippets({
      projectKey,
      savedConfig,
      appOrigin,
    }),
    [appOrigin, projectKey, savedConfig],
  )
  const websiteSnippet = snippets.find((snippet) => snippet.label === 'Website')?.code || ''
  const reactSnippet = snippets.find((snippet) => snippet.label === 'React')?.code || ''
  const vueSnippet = snippets.find((snippet) => snippet.label === 'Vue')?.code || ''
  const widgetScriptUrl = buildWidgetScriptUrl(appOrigin)
  const feedbackApiUrl = buildFeedbackApiUrl(appOrigin)
  const cspSnippet = `default-src 'self';\nscript-src 'self' ${new URL(widgetScriptUrl).origin};\nconnect-src 'self' ${new URL(feedbackApiUrl).origin};\nstyle-src 'self' 'unsafe-inline';\nimg-src 'self' data: blob:;`
  const sriCommand = `# Note: latest.js receives automatic bug fixes & remote features, so do NOT pin SRI on /widget/latest.js.\n# If your compliance policy requires SRI, self-host a pinned copy and compute its SHA-384 hash:\ncurl -fsSL ${widgetScriptUrl} | openssl dgst -sha384 -binary | openssl base64 -A | awk '{print "integrity=\\"sha384-" $0 "\\""}'`
  const runtimeConfig = React.useMemo(
    () => buildRuntimeWidgetConfig(projectKey, savedConfig, { appOrigin }),
    [appOrigin, projectKey, savedConfig],
  )
  const modeLabel = getWidgetModeLabel(runtimeConfig)
  const expectedResult = getWidgetExpectation(runtimeConfig)
  const verifyInstruction = runtimeConfig.embedMode === 'inline'
    ? 'After you paste the code, open the page where you placed the form. Fill it out and send one test.'
    : runtimeConfig.embedMode === 'trigger'
      ? `After you paste the code, open your site and click your own feedback button. Fill out the form and send one test.`
      : `After you paste the code, open your site and click the "${runtimeConfig.buttonText || 'Feedback'}" button. Fill out the form and send one test.`
  const agentSetupPrompt = React.useMemo(() => {
    const setupPacket = {
      project: {
        id: project.id,
        name: project.name,
        publicKey: projectKey,
        domain: project.domain || null,
      },
      widget: {
        recommendedPath: 'Website snippet first. Use React or Vue only when the app shell clearly needs it.',
        endpoint: feedbackApiUrl,
        scriptUrl: widgetScriptUrl,
        mode: modeLabel,
        expectedResult,
        snippets: snippets.reduce<Record<string, string>>((acc, snippet) => {
          acc[snippet.label] = snippet.code
          return acc
        }, {}),
      },
      verification: {
        url: `${appOrigin}/projects/${project.id}/verify`,
        instructions: [
          'Install the recommended Website snippet in the app shell or global HTML.',
          'Run the app locally and confirm the feedback UI appears.',
          'Submit one test report from a real page and confirm the request succeeds.',
          'Ask the user to confirm the report appears in the project inbox unless authenticated MCP access is available.',
        ],
      },
      safety: [
        'Do not expose private API keys in browser code.',
        'Keep the first install minimal before changing advanced settings.',
        'If the hosted verification works but the app does not, inspect snippet placement first.',
      ],
    }

    return `Use this feedbacks.dev setup packet to add feedback collection to my app.

Goals:
1. Install the recommended Website snippet unless the app has a clearer React or Vue integration point.
2. Keep the first pass minimal.
3. Do not expose private API keys.
4. Run the app locally and confirm the feedback UI appears.
5. Submit one test report, report whether the request succeeds, and ask me to confirm it appears in the inbox unless you have authenticated MCP access.

Setup packet:
${JSON.stringify(setupPacket, null, 2)}`
  }, [appOrigin, expectedResult, feedbackApiUrl, modeLabel, project.domain, project.id, project.name, projectKey, snippets, widgetScriptUrl])

  const loadSetupTokens = React.useCallback(async () => {
    setSetupTokensLoading(true)
    try {
      const response = await fetch(`/api/projects/${project.id}/setup-token`, { cache: 'no-store' })
      if (!response.ok) return
      const payload = await response.json()
      setSetupTokens(Array.isArray(payload.tokens) ? payload.tokens : [])
    } finally {
      setSetupTokensLoading(false)
    }
  }, [project.id])

  React.useEffect(() => {
    void loadSetupTokens()
  }, [loadSetupTokens])

  const createSetupPacketLink = async () => {
    setSetupPacketLoading(true)
    setSetupPacketError(null)
    try {
      const response = await fetch(`/api/projects/${project.id}/setup-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectKey }),
      })
      const payload = await response.json()
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to create setup packet link')
      }
      setSetupPacket({
        tokenId: payload.tokenId,
        packetUrl: payload.packetUrl,
        expiresAt: payload.expiresAt,
      })
      await loadSetupTokens()
    } catch (error) {
      setSetupPacketError(error instanceof Error ? error.message : 'Failed to create setup packet link')
    } finally {
      setSetupPacketLoading(false)
    }
  }

  const revokeSetupToken = async (tokenId: string) => {
    setRevokingTokenId(tokenId)
    setSetupPacketError(null)
    try {
      const response = await fetch(`/api/projects/${project.id}/setup-token`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tokenId }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to revoke setup token')
      }
      if (setupPacket?.tokenId === tokenId) {
        setSetupPacket(null)
      }
      await loadSetupTokens()
    } catch (error) {
      setSetupPacketError(error instanceof Error ? error.message : 'Failed to revoke setup token')
    } finally {
      setRevokingTokenId(null)
    }
  }

  const activeSetupTokens = setupTokens.filter((token) => {
    return !token.revoked_at && new Date(token.expires_at).getTime() > Date.now()
  })
  const nextSnippet = `"use client"

import Script from "next/script"

export function FeedbacksWidgetScript() {
  return (
    <>
      <div data-feedbacks-host="${projectKey}" />
      <Script
        src="${widgetScriptUrl}"
        data-project="${projectKey}"
        strategy="afterInteractive"
      />
    </>
  )
}`
  const installTargets: Array<{
    id: InstallPlatform
    label: string
    title: string
    body: string
    code: string | null
    language: string
    packageCommand?: string
    placement: string
    expected: string
  }> = [
    {
      id: 'website',
      label: 'Website',
      title: 'Website script',
      body: 'Best for plain HTML, app shells, templates, and global custom-code fields.',
      code: websiteSnippet,
      language: 'html',
      placement: 'Paste before the closing body tag, or in a site-wide footer/custom-code field.',
      expected: expectedResult,
    },
    {
      id: 'wordpress',
      label: 'WordPress',
      title: 'WordPress script',
      body: 'Use the same Website script, installed through a footer/header code tool.',
      code: websiteSnippet,
      language: 'html',
      placement: 'Use a site-wide footer injection plugin, theme footer, or custom-code area. A page HTML block may only load on that page.',
      expected: expectedResult,
    },
    {
      id: 'html-block',
      label: 'HTML block',
      title: 'HTML block script',
      body: 'Works only when the builder allows raw scripts in the block.',
      code: websiteSnippet,
      language: 'html',
      placement: 'Prefer global custom code. If using a block, publish the live page and confirm the builder did not strip or sandbox the script.',
      expected: expectedResult,
    },
    {
      id: 'react',
      label: 'React',
      title: 'React root script',
      body: 'Use the hosted script once in the root HTML so it survives React renders and route changes.',
      code: reactSnippet,
      language: 'html',
      placement: 'Paste this inside the body of the root index.html file, after the React mount element.',
      expected: expectedResult,
    },
    {
      id: 'next',
      label: 'Next.js',
      title: 'Next.js component',
      body: 'Use a client component with next/script so the widget loads after hydration.',
      code: nextSnippet,
      language: 'tsx',
      placement: 'Render this client component from your root layout or app shell.',
      expected: expectedResult,
    },
    {
      id: 'vue',
      label: 'Vue',
      title: 'Vue root script',
      body: 'Use the hosted script once in the root HTML so it survives Vue renders and route changes.',
      code: vueSnippet,
      language: 'html',
      placement: 'Paste this inside the body of the root index.html file, after the Vue mount element.',
      expected: expectedResult,
    },
    {
      id: 'mobile',
      label: 'Mobile (iOS / Android)',
      title: 'Native Mobile App SDKs & Sheets',
      body: 'Drop-in lightweight clients + native feedback sheets for React Native / Expo, Flutter, iOS (SwiftUI), and Android (Jetpack Compose) using your publishable project key.',
      code: null,
      language: 'text',
      placement: 'Copy the client helper & sheet into your mobile repo, or paste the 1-click AI Install Prompt into Claude Code, ChatGPT, Antigravity, or Cursor.',
      expected: 'Submissions arrive in your inbox with platform, device model, OS version, app version/build, and customer MRR attached.',
    },
  ]
  const mobileGuides = React.useMemo(
    () => buildMobileStackGuides(projectKey, feedbackApiUrl),
    [feedbackApiUrl, projectKey],
  )
  const selectedMobileGuide = mobileGuides.find((g) => g.id === activeMobileStack) || mobileGuides[0]
  const selectedTarget = installTargets.find((target) => target.id === activePlatform) || installTargets[0]
  const primaryTargets = installTargets.filter((target) => ['website', 'react', 'next', 'vue', 'mobile'].includes(target.id))
  const secondaryTargets = installTargets.filter((target) => !['website', 'react', 'next', 'vue', 'mobile'].includes(target.id))

  const installSections: Array<{
    id: InstallSection
    label: string
    hint: string
    icon: React.ComponentType<{ className?: string }>
  }> = [
    { id: 'quick', label: 'Quick Install', hint: '1-line embed', icon: Code2 },
    { id: 'capture', label: 'Capture Links', hint: 'Zero-install URL', icon: Link2 },
    { id: 'agent', label: 'AI Agent Setup', hint: 'Prompt & link', icon: Bot },
    { id: 'identify', label: 'Identify & MRR', hint: 'Optional SDK', icon: Sparkles },
    { id: 'security', label: 'Security & Keys', hint: 'CSP · key', icon: ShieldCheck },
  ]

  return (
    <div className="space-y-5" data-tour="install-workspace">
      <PageHeader
        title="Install Feedbacks"
        description="Choose your stack, copy the snippet once, then verify a real test."
        meta={
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
            <span>Uses browser-safe publishable key ({projectKey.slice(0, 12)}...)</span>
            <InfoTip
              label="Explain publishable vs private keys"
              title="Safe in public HTML & mobile apps"
              description="Your fb_pub_... key can only submit feedback and load public widget settings - it can never read your inbox. Private fb_live_... keys live in API & AI for your coding agent."
              useCase="Vibe-coder tip: open AI Agent Setup on the left to hand a 1-paste install prompt to Claude Code, Codex App, Cursor, or Antigravity."
              agentPrompt={agentSetupPrompt}
            />
          </span>
        }
      />

      {isNewlyCreated && !createdBannerDismissed ? (
        <div
          role="status"
          className="relative flex flex-col gap-3 border border-live/45 bg-live/10 px-5 py-4 pr-12 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-live" />
            <p className="text-sm leading-6 text-foreground">
              <strong className="font-semibold">Project ready: {project.name}.</strong> Copy your snippet once and send a test ping to activate your inbox.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {requestedPlatform === 'both' ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setActiveSection('quick')
                  setActivePlatform('mobile')
                }}
              >
                <Smartphone className="mr-1.5 h-3.5 w-3.5" />
                Jump to Mobile SDKs
              </Button>
            ) : null}
            <Button asChild size="sm" className="gap-1.5">
              <Link href={`/projects/${project.id}/verify`}>
                Test in your product
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
          <button
            type="button"
            onClick={() => setCreatedBannerDismissed(true)}
            aria-label="Dismiss project ready banner"
            className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center text-muted-foreground transition-colors hover:bg-surface-raised hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-[216px_minmax(0,1fr)]">
        {/* Left Sub-Navigation Rail */}
        <nav
          aria-label="Install sections"
          className="grid grid-cols-2 gap-1 border border-border bg-card p-1.5 sm:flex sm:overflow-x-auto lg:sticky lg:top-14 lg:flex-col lg:gap-0.5"
        >
          {installSections.map((section) => {
            const Icon = section.icon
            const active = activeSection === section.id
            return (
              <button
                key={section.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveSection(section.id)}
                className={`group flex shrink-0 items-center gap-2.5 border-l-2 px-3 py-2 text-left transition-colors lg:w-full ${
                  active
                    ? 'border-l-lapis bg-lapis-soft/60 text-foreground'
                    : 'border-l-transparent text-muted-foreground hover:bg-surface-raised hover:text-foreground'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-lapis' : 'text-muted-foreground group-hover:text-foreground'}`} />
                <span className="min-w-0">
                  <span className="block whitespace-nowrap text-xs font-semibold">{section.label}</span>
                  <span className="hidden font-mono text-[10px] text-muted-foreground lg:block">{section.hint}</span>
                </span>
              </button>
            )
          })}
        </nav>

        {/* Right Active View Pane */}
        <div className="min-w-0">
      {activeSection === 'quick' && (
      <SectionPanel
        title="Choose your stack"
        description={selectedTarget.body}
        dataTour="install-snippet"
        contentClassName="space-y-4"
      >
        {requestedPlatform === 'both' ? (
          <div className="flex flex-col gap-2.5 border border-lapis/35 bg-lapis-soft/35 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
            <p className="leading-5 text-foreground">
              <strong className="font-semibold">Web + Mobile unified setup:</strong> Both your web widget and native mobile SDKs feed the same inbox and MRR Signals.
            </p>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActivePlatform('website')}
                aria-pressed={activePlatform !== 'mobile'}
                className={`border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                  activePlatform !== 'mobile'
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                Website
              </button>
              <button
                type="button"
                onClick={() => setActivePlatform('mobile')}
                aria-pressed={activePlatform === 'mobile'}
                className={`border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                  activePlatform === 'mobile'
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                Mobile (iOS / Android)
              </button>
            </div>
          </div>
        ) : null}
        <div data-tour="install-platforms" className="flex flex-wrap items-center gap-1 border border-border bg-surface-inset/70 p-1" role="group" aria-label="Install platform">
          {primaryTargets.map((target) => (
            <button
              key={target.id}
              type="button"
              aria-pressed={activePlatform === target.id}
              onClick={() => setActivePlatform(target.id)}
              className={`min-h-9 px-3 text-xs font-medium transition-colors ${
                activePlatform === target.id
                  ? 'border border-lapis/40 bg-card text-foreground'
                  : 'border border-transparent text-muted-foreground hover:bg-lapis-soft hover:text-lapis'
              }`}
            >
              {target.label}
              {target.id === 'website' && <span className="ml-1.5 bg-lapis-soft px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wide text-lapis">Recommended</span>}
            </button>
          ))}
          <details ref={otherMenuRef} className="group relative">
            <summary className={`flex min-h-9 cursor-pointer list-none items-center px-3 text-xs font-medium transition-colors ${
              secondaryTargets.some((target) => target.id === activePlatform)
                ? 'border border-lapis/40 bg-card text-foreground'
                : 'border border-transparent text-muted-foreground hover:bg-lapis-soft hover:text-lapis'
            }`}>
              Other
            </summary>
            <div className="absolute left-0 top-11 z-20 min-w-52 overflow-hidden border border-border bg-popover p-1 shadow-[var(--shadow-float)]">
              {secondaryTargets.map((target) => (
                <button
                  key={target.id}
                  type="button"
                  aria-pressed={activePlatform === target.id}
                  onClick={() => {
                    setActivePlatform(target.id)
                    if (otherMenuRef.current) otherMenuRef.current.open = false
                  }}
                  className={`flex min-h-10 w-full items-center px-3 text-left text-sm ${
                    activePlatform === target.id ? 'bg-surface-selected text-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                  }`}
                >
                  {target.label}
                </button>
              ))}
            </div>
          </details>
        </div>

        {selectedTarget.id === 'mobile' ? (
          <div data-tour="install-code" className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5 border border-border bg-surface-soft p-1.5" role="group" aria-label="Mobile framework">
              {mobileGuides.map((guide) => (
                <button
                  key={guide.id}
                  type="button"
                  aria-pressed={activeMobileStack === guide.id}
                  onClick={() => setActiveMobileStack(guide.id)}
                  className={`inline-flex min-h-8 items-center gap-1.5 px-3 text-xs font-medium transition-colors ${
                    activeMobileStack === guide.id
                      ? 'border border-primary bg-primary text-primary-foreground'
                      : 'border border-transparent text-muted-foreground hover:bg-lapis-soft hover:text-foreground'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  {guide.label}
                </button>
              ))}
            </div>
            <p className="text-xs leading-5 text-muted-foreground">{selectedMobileGuide.subtitle}</p>
            <div className="border border-border bg-surface-raised/60 px-3.5 py-2.5 text-xs leading-5 text-muted-foreground">
              <strong className="font-medium text-foreground">Mobile security note:</strong> Native iOS &amp; Android HTTP clients do not send browser <code className="font-mono text-[11px]">Origin</code> headers or render web captchas. Keep <em>Restrict widget origins</em> and <em>Human verification</em> off on projects shared with mobile apps, or route mobile feedback through your own backend via <Link href={`/projects/${project.id}/api`} className="font-medium text-lapis hover:underline">REST API v1</Link>.
            </div>
            <CodeSnippet
              tabs={[
                { label: selectedMobileGuide.clientFile, code: selectedMobileGuide.clientCode, language: selectedMobileGuide.clientLanguage },
                { label: selectedMobileGuide.sheetFile, code: selectedMobileGuide.sheetCode, language: selectedMobileGuide.sheetLanguage },
                { label: 'AI Install Prompt', code: selectedMobileGuide.aiPrompt, language: 'text' },
              ]}
              onCopied={() => {
                setHasCopiedSnippet(true)
                void fetch(`/api/projects/${project.id}/activation`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ event: 'install_code_copied' }),
                }).catch(() => undefined)
              }}
            />
          </div>
        ) : selectedTarget.code ? (
          <div data-tour="install-code" className="space-y-4">
            {selectedTarget.packageCommand && (
              <div>
                <p className="mb-2 text-sm font-medium text-foreground">1. Install the package</p>
                <CodeSnippet
                  tabs={[{ label: 'PNPM', code: selectedTarget.packageCommand, language: 'bash' }]}
                  maxHeightClassName="max-h-28"
                />
                <p className="mb-2 mt-4 text-sm font-medium text-foreground">2. Add the component</p>
              </div>
            )}
            <CodeSnippet
              tabs={[{
                label: selectedTarget.label,
                code: selectedTarget.code,
                language: selectedTarget.language,
              }]}
              onCopied={() => {
                setHasCopiedSnippet(true)
                void fetch(`/api/projects/${project.id}/activation`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ event: 'install_code_copied' }),
                }).catch(() => undefined)
              }}
            />
          </div>
        ) : (
          <div className="border border-dashed border-border bg-surface-raised/60 p-4 text-sm leading-6 text-muted-foreground">
            Native apps use the REST API. The browser snippet only works in web content or a WebView.
            <Link href={`/projects/${project.id}/api`} className="ml-1 font-medium text-primary hover:underline">Open API docs</Link>
          </div>
        )}

        <div className="grid gap-3 md:grid-cols-2">
          <div className="border border-border border-l-[3px] border-l-lapis bg-surface-soft/55 px-4 py-3">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-lapis">Paste it here</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{selectedTarget.placement}</p>
          </div>
          <div className="border border-border border-l-[3px] border-l-live bg-surface-soft/55 px-4 py-3">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-live">You should see</p>
            <p data-testid="install-verify-instruction" className="mt-1 text-xs leading-5 text-muted-foreground">{verifyInstruction}</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 gap-2 text-xs text-muted-foreground">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-live" />
            <p>
              <span className="font-medium text-foreground">Install once.</span> Form and changelog edits sync remotely.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <CopyButton
              value={agentSetupPrompt}
              label="Copy AI Prompt"
              copiedLabel="Prompt copied"
              variant="outline"
              size="sm"
              className="h-9 text-xs"
            />
            <SendTestFeedbackButton projectId={project.id} variant="compact" />
            <Button asChild size="sm" className="h-9 shrink-0 gap-2">
              <Link href={`/projects/${project.id}/verify`}>
                {hasCopiedSnippet ? 'Test in your product' : 'Continue to product test'}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 border border-border bg-flamingo/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-0.5">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Bot className="h-3.5 w-3.5 text-lapis" />
              Using Claude Code or Cursor? Connect 36 MCP tools in 1 command
            </p>
            <code className="block truncate font-mono text-[11px] text-muted-foreground">
              claude mcp add --transport http feedbacks {appOrigin}/api/mcp
            </code>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <CopyButton
              value={`claude mcp add --transport http feedbacks ${appOrigin}/api/mcp`}
              label="Copy MCP"
              copiedLabel="Copied"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
            />
            <Button asChild size="sm" variant="ghost" className="h-8 text-xs text-lapis hover:text-lapis">
              <Link href={`/projects/${project.id}/api`}>
                All AI clients
                <ArrowRight className="ml-1 h-3 w-3" />
              </Link>
            </Button>
          </div>
        </div>
      </SectionPanel>
      )}

      {activeSection === 'agent' && (
      <SectionPanel
        title="Install with an AI coding agent"
        description="Hand a short-lived setup packet link or repo-aware prompt to Claude Code, ChatGPT, Antigravity, Cursor, Codex App (Mac / Win / Linux), or Claude Desktop."
        action={<Badge variant="secondary">Vibe-coder favorite</Badge>}
        contentClassName="space-y-4"
      >
        <div className="space-y-4">
          <div className="border border-border border-l-[3px] border-l-lapis bg-surface-soft/55 p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">Short-lived setup packet link</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Create a 30-minute URL your AI agent can fetch for exact snippets and verification steps.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void createSetupPacketLink()}
                disabled={setupPacketLoading}
              >
                {setupPacketLoading && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                Create packet link
              </Button>
            </div>
            {setupPacketError && (
              <p role="alert" className="mt-3 text-xs text-destructive">{setupPacketError}</p>
            )}
            {setupPacket && (
              <div className="mt-4 space-y-2">
                <CodeSnippet
                  tabs={[
                    {
                      label: 'Packet URL',
                      code: setupPacket.packetUrl,
                      language: 'text',
                    },
                  ]}
                  wrap
                  maxHeightClassName="max-h-36"
                />
                <p className="text-xs text-muted-foreground">
                  Expires {new Date(setupPacket.expiresAt).toLocaleString()}.
                </p>
              </div>
            )}
            <div className="mt-4 border border-border bg-card p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-foreground">Packet link status</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {activeSetupTokens.length > 0
                      ? `${activeSetupTokens.length} active setup ${activeSetupTokens.length === 1 ? 'link' : 'links'}`
                      : 'No active setup packet links.'}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 gap-1.5 text-xs"
                  onClick={() => void loadSetupTokens()}
                  disabled={setupTokensLoading}
                >
                  {setupTokensLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                  Refresh
                </Button>
              </div>
              {setupTokens.length > 0 && (
                <div className="mt-3 space-y-2">
                  {setupTokens.slice(0, 3).map((token) => {
                    const isActive = !token.revoked_at && new Date(token.expires_at).getTime() > Date.now()
                    return (
                      <div key={token.token_id} className="flex flex-col gap-2 border border-border bg-surface-soft p-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="font-medium text-foreground">
                            {isActive ? 'Active link' : token.revoked_at ? 'Revoked link' : 'Expired link'}
                          </p>
                          <p className="mt-0.5 text-muted-foreground">
                            Created {new Date(token.created_at).toLocaleString()} · Expires {new Date(token.expires_at).toLocaleString()}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 shrink-0 gap-1.5 text-xs text-destructive hover:text-destructive"
                          disabled={!isActive || revokingTokenId === token.token_id}
                          onClick={() => void revokeSetupToken(token.token_id)}
                        >
                          {revokingTokenId === token.token_id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5" />
                          )}
                          Revoke
                        </Button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
          <CodeSnippet
            tabs={[
              {
                label: 'Agent Prompt',
                code: agentSetupPrompt,
                language: 'text',
              },
            ]}
            wrap
            maxHeightClassName="max-h-72"
          />
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              'Works in Claude Code, Codex App (Mac/Win/Linux), Claude Desktop, ChatGPT, Antigravity, and Cursor.',
              'Supplies exact snippets and verification URLs instead of vague prose.',
              'Want full 36-tool app control after installing? Connect Remote MCP in API & AI.',
            ].map((item) => (
              <div key={item} className="border border-border bg-surface-soft/55 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
                {item}
              </div>
            ))}
          </div>
        </div>
      </SectionPanel>
      )}

      {activeSection === 'identify' && (
      <SectionPanel
        title="Identify customers & Flight Recorder"
        description="Console errors, failed API calls, and breadcrumbs capture automatically (~20 KB gzip). Call Feedbacks.identify() after login to rank signals by MRR."
        action={<Badge variant="outline">Optional SDK</Badge>}
        contentClassName="space-y-4"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ['Console errors', 'Automatic stack traces attached to bug reports.'],
            ['Failed API calls', 'HTTP 4xx/5xx status codes and scrubbed paths.'],
            ['MRR ranking', 'Sort Top Issues by paying customer impact.'],
          ].map(([title, body]) => (
            <div key={title} className="border border-border border-l-[3px] border-l-teal bg-surface-soft/55 p-3">
              <p className="text-xs font-semibold text-foreground">{title}</p>
              <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
        <CodeSnippet
          tabs={[
            {
              label: 'JavaScript / TypeScript',
              language: 'ts',
              code: `// Call after your user signs in - unlocks MRR impact ranking in Signals & Remote MCP
window.Feedbacks?.identify({
  userId: user.id,
  email: user.email,
  name: user.name,
  company: org.name,
  plan: org.plan,       // e.g. "pro" | "enterprise"
  mrr: org.mrrDollars,  // monthly recurring revenue in USD
});

// Optional: record custom domain breadcrumbs
window.Feedbacks?.recordBreadcrumb('Exported CSV report');

// Call on logout
window.Feedbacks?.clearIdentity();`,
            },
          ]}
        />
      </SectionPanel>
      )}

      {activeSection === 'security' && (
      <SectionPanel
        title="Security, keys & hardening"
        description="Browser-safe publishable key, CSP baseline, SRI hash, and links to origin allowlists and captcha."
        contentClassName="space-y-4"
      >
        <div className="grid gap-3 md:grid-cols-2">
          <div className="border border-border border-l-[3px] border-l-teal bg-surface-soft/55 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <KeyRound className="h-3.5 w-3.5 text-teal" />
                Connection details · Publishable key
              </p>
              <CopyButton value={projectKey} label="Copy" copiedLabel="Copied" variant="outline" size="sm" className="h-7 text-xs" />
            </div>
            <p className="mt-2 break-all border border-border bg-card px-2.5 py-1.5 font-mono text-xs text-foreground">{projectKey}</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Browser-safe. Can submit feedback only and never reads your inbox. Create private <code className="font-mono text-[11px]">fb_live_</code> keys in{' '}
              <Link href={`/projects/${encodeURIComponent(project.id)}/api`} className="font-medium text-lapis hover:underline">
                API &amp; AI
              </Link>.
            </p>
          </div>
          <div className="border border-border border-l-[3px] border-l-amber-500 bg-surface-soft/55 p-4">
            <p className="text-xs font-semibold text-foreground">Current mode &amp; hardening</p>
            <p className="mt-1 text-sm font-medium text-foreground">{modeLabel}</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Configure after your first test works:
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm" className="h-7 text-xs">
                <Link href={`/projects/${encodeURIComponent(project.id)}/settings#origin-restriction`}>
                  Origin allowlist
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="h-7 text-xs">
                <Link href={`/projects/${encodeURIComponent(project.id)}/feedback-form?tab=placement`}>
                  Human verification
                </Link>
              </Button>
            </div>
          </div>
        </div>

        <CodeSnippet
          tabs={[
            { label: 'CSP', code: cspSnippet, language: 'bash' },
            { label: 'SRI Hash', code: sriCommand, language: 'bash' },
          ]}
        />
      </SectionPanel>
      )}
      {activeSection === 'capture' && (
        <CaptureLinksCard projectId={project.id} />
      )}
        </div>
      </div>
    </div>
  )
}
