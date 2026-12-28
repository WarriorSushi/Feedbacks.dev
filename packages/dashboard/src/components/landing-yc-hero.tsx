'use client'

import * as React from 'react'
import Link from 'next/link'
import { Check, Copy, Play } from 'lucide-react'

type SignalRecord = {
  id: string
  tag: 'BUG' | 'IDEA'
  title: string
  mrr: string
  reports: number
  endpoint: string
  statusCode: string
  isError: boolean
  traceLines: string[]
  claudeFix: string
  cursorConfig: string
  mcpResponse: string
  installSnippet: string
  statusText: string
}

const SIGNALS: SignalRecord[] = [
  {
    id: 'csv-timeout',
    tag: 'BUG',
    title: 'CSV Timeout',
    mrr: '$6.8k/mo',
    reports: 14,
    endpoint: 'POST /api/export/csv',
    statusCode: 'HTTP 504',
    isError: true,
    traceLines: [
      'Error: Query timeout after 30000ms',
      '  at exportCsv (src/routes/export.ts:48:11)',
      '  at runHandler (src/mcp/server.ts:112:4)',
    ],
    claudeFix: `# Agent Fix Spec [SIG-408] · $6.8k/mo MRR
Target: src/routes/export.ts:48
Cause: Unbuffered SELECT on >10k rows hits 30s gateway timeout.
Fix: Stream cursor chunks (500 rows/batch) with Transfer-Encoding: chunked.
Auto-close: Mark 14 linked reports Shipped & notify Acme Corp.`,
    cursorConfig: `{
  "mcpServers": {
    "feedbacks": {
      "url": "https://app.feedbacks.dev/api/mcp",
      "headers": {
        "Authorization": "Bearer fb_live_coding_agent"
      }
    }
  }
}`,
    mcpResponse: `// POST /api/mcp -> tools/call: get_agent_fix_packet
{
  "signal": "CSV Timeout",
  "mrr_impact_usd": 6800,
  "http_errors": ["POST /api/export/csv -> 504"],
  "fix_spec_ready": true
}`,
    installSnippet: `<script src="https://app.feedbacks.dev/widget/latest.js"
  data-project="fb_pub_live_9a82" defer></script>`,
    statusText: '200 OK · Fix Spec Ready',
  },
  {
    id: 'saml-sso',
    tag: 'IDEA',
    title: 'SAML SSO',
    mrr: '$11.2k/mo',
    reports: 8,
    endpoint: 'SIGNAL /enterprise/auth',
    statusCode: '8 ORGS',
    isError: false,
    traceLines: [
      'Cluster: SAML 2.0 + Okta SCIM seat sync',
      '  top_account: Acme Corp ($2,400/mo Enterprise)',
      '  deflected_duplicates: 5 chatbot threads merged',
    ],
    claudeFix: `# Feature Spec [SIG-219] · $11.2k/mo MRR
Requesters: Acme Corp, Northstar Labs, +6 paying orgs
Scope: Add SAML metadata URL + ACS callback under /settings/sso.
Linked Linear: ENG-419 -> Auto-draft What's New note on merge.`,
    cursorConfig: `{
  "mcpServers": {
    "feedbacks": {
      "url": "https://app.feedbacks.dev/api/mcp",
      "headers": {
        "Authorization": "Bearer fb_live_pm_triage"
      }
    }
  }
}`,
    mcpResponse: `// POST /api/mcp -> tools/call: list_top_signals
{
  "rank": 1,
  "signal": "SAML SSO",
  "mrr_impact_usd": 11200,
  "reports": 8,
  "status": "planned"
}`,
    installSnippet: `window.Feedbacks?.identify({
  userId: user.id, company: "Acme Corp", plan: "enterprise", mrr: 2400
});`,
    statusText: '200 OK · Ranked #1 by MRR',
  },
  {
    id: 'webhook-retry',
    tag: 'BUG',
    title: 'Webhook Retry',
    mrr: '$2.9k/mo',
    reports: 6,
    endpoint: 'POST /api/webhooks/linear',
    statusCode: 'HTTP 429',
    isError: true,
    traceLines: [
      'Error: Rate limit exceeded on Linear sync burst',
      '  at deliverSignedHook (src/lib/webhook-delivery.ts:91:7)',
      '  at processQueue (src/app/api/cron/webhook-jobs:34:9)',
    ],
    claudeFix: `# Agent Fix Spec [SIG-512] · $2.9k/mo MRR
Target: src/lib/webhook-delivery.ts:91
Cause: Missing Retry-After header inspection on HTTP 429 responses.
Fix: Honor Retry-After + jittered backoff up to 5 attempts.`,
    cursorConfig: `{
  "mcpServers": {
    "feedbacks": {
      "url": "https://app.feedbacks.dev/api/mcp",
      "headers": {
        "Authorization": "Bearer fb_live_support_bot"
      }
    }
  }
}`,
    mcpResponse: `// POST /api/mcp -> tools/call: check_known_issues
{
  "known_issue_found": true,
  "signal": "Webhook Retry",
  "status": "in_progress",
  "chatbot_guidance": "Attach customer MRR via submit_or_upvote_feedback."
}`,
    installSnippet: `npx feedbacks init --project fb_pub_live_9a82`,
    statusText: '200 OK · Telemetry Attached',
  },
]

type InspectorMode = 'trace' | 'claude' | 'cursor' | 'mcp' | 'install'

const PRICING_TIERS = [
  { users: '500', legacy: 399 },
  { users: '1,000', legacy: 599 },
  { users: '2,500', legacy: 899 },
] as const

function WindowChrome() {
  return (
    <span className="inline-flex items-center gap-1.5" aria-hidden="true">
      <span className="inline-block h-2.5 w-2.5 border border-[#F386A1]/85" />
      <span className="inline-block h-2.5 w-2.5 border border-[#F386A1]/85" />
    </span>
  )
}

export function LandingYcHero({ authHref }: { authHref: string }) {
  const [selectedSignalId, setSelectedSignalId] = React.useState<string>(SIGNALS[0].id)
  const [inspectorMode, setInspectorMode] = React.useState<InspectorMode>('trace')
  const [pricingIdx, setPricingIdx] = React.useState<number>(0)
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null)

  const activeSignal = SIGNALS.find((s) => s.id === selectedSignalId) || SIGNALS[0]
  const activePricing = PRICING_TIERS[pricingIdx]

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800)
    } catch {
      // Clipboard unavailable in restricted browser context.
    }
  }

  const jumpToTrace = () => {
    setInspectorMode('trace')
    document.getElementById('fb-os-desktop')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <section className="relative border-b-[1.2px] border-border">
      {/* Upper Editorial Hero Canvas (#FEFEFE + grainy top wash) */}
      <div className="v3-hero-wash relative overflow-hidden px-5 pb-10 pt-9 sm:px-8 sm:pb-12 sm:pt-11 lg:pb-14 lg:pt-12">
        {/* Rotated vertical left margin telemetry */}
        <div
          aria-hidden="true"
          className="v3-vertical-telemetry pointer-events-none absolute left-3 top-1/2 hidden -translate-y-1/2 select-none text-foreground/65 md:block lg:left-5"
        >
          FB.DEV // SIGNAL_ENGINE // MCP_NATIVE
        </div>

        {/* Rotated vertical right margin telemetry */}
        <div
          aria-hidden="true"
          className="v3-vertical-telemetry pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 select-none text-foreground/50 xl:block lg:right-5"
        >
          FLIGHT_RECORDER 19.8KB // REMOTE_MCP /API/MCP
        </div>

        <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center text-center">
          {/* Dotted monospace eyebrow */}
          <div className="flex flex-wrap items-center justify-center gap-3 font-mono text-[11px] tracking-[0.04em] text-foreground/80 sm:text-xs">
            <span>Introducing feedbacks.dev</span>
            <span aria-hidden="true" className="hidden w-24 border-b border-dotted border-foreground/55 sm:inline-block" />
            <span>Signal beyond voting boards</span>
          </div>

          {/* Giant tight-tracked condensed grotesque display headline */}
          <h1 className="mt-5 font-display text-[44px] font-bold leading-[0.94] tracking-[-0.045em] text-foreground sm:text-7xl lg:text-[78px]">
            From User Complaint
            <br />
            To Merged Diff
          </h1>

          {/* Thick 4px underline CTAs */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-8 sm:gap-12">
            <Link
              href={authHref}
              className="v3-underline-cta font-display text-2xl text-foreground sm:text-[30px]"
            >
              Start Shipping
            </Link>
            <Link
              href="#install"
              className="v3-underline-cta font-display text-2xl text-foreground sm:text-[30px]"
            >
              Connect MCP
            </Link>
          </div>

          {/* Sub-trigger to jump directly to the interactive Retro-OS desktop */}
          <button
            type="button"
            onClick={jumpToTrace}
            className="mt-5 inline-flex items-center gap-2 font-mono text-xs font-medium tracking-[0.04em] text-foreground/80 transition-colors hover:text-foreground"
          >
            <span>Inspect Live Trace</span>
            <Play className="h-2.5 w-2.5 fill-current" />
          </button>

          {/* Compact engineering proof strip */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 font-mono text-[11px] text-muted-foreground">
            <span>Flight-Recorder Widget (&lt;20KB)</span>
            <span aria-hidden="true">/</span>
            <span>MRR-Ranked Signals</span>
            <span aria-hidden="true">/</span>
            <span>Remote MCP Hub (/api/mcp)</span>
          </div>
        </div>
      </div>

      {/* Signature Flamingo Pink Retro-OS Desktop Canvas (#F386A1) */}
      <div
        id="fb-os-desktop"
        className="v3-flamingo-desktop border-t-[1.2px] border-ink px-4 pb-10 pt-4 text-ink sm:px-6 lg:px-10 lg:pb-12 lg:pt-5"
      >
        <div className="mx-auto max-w-7xl">
          {/* Desktop OS status header */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink">
            <span>FB.DEV.0S1</span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 bg-live border border-ink" />
              <span>LIVE TELEMETRY -&gt; REMOTE MCP (/api/mcp)</span>
            </span>
          </div>

          {/* 3-Column Interactive Retro-OS Window Stage */}
          <div className="grid items-start gap-5 lg:grid-cols-12 lg:gap-6">
            {/* Window 1: MRR SIGNALS 2.1 (Left) */}
            <div className="v3-os-window-light min-w-0 lg:col-span-4 lg:mt-6">
              <div className="v3-os-titlebar">
                <span>MRR SIGNALS 2.1</span>
                <WindowChrome />
              </div>
              <div className="divide-y divide-ink/15 p-2 font-mono text-xs">
                {SIGNALS.map((sig) => {
                  const selected = sig.id === activeSignal.id
                  return (
                    <button
                      key={sig.id}
                      type="button"
                      onClick={() => setSelectedSignalId(sig.id)}
                      aria-pressed={selected}
                      className={`flex w-full items-center justify-between gap-2 px-2.5 py-2.5 text-left transition-colors ${
                        selected
                          ? 'bg-[#F386A1]/30 font-semibold text-ink outline outline-[1.2px] outline-ink'
                          : 'text-ink/85 hover:bg-[#F386A1]/15'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className={`h-2 w-2 shrink-0 ${sig.tag === 'BUG' ? 'bg-live' : 'bg-ink'}`}
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          [{sig.tag}] {sig.title}
                        </span>
                      </span>
                      <span className="shrink-0 tabular-nums text-ink">· {sig.mrr}</span>
                    </button>
                  )
                })}
              </div>
              <div className="flex items-center justify-between border-t border-ink/20 bg-ink/[0.03] px-3 py-2 font-mono text-[10px] uppercase tracking-[0.05em] text-ink/70">
                <span>Click signal to inspect</span>
                <span>{activeSignal.reports} reports</span>
              </div>
            </div>

            {/* Window 2: FLIGHT-RECORDER -> REMOTE MCP (Center Hero Focal Window) */}
            <div className="v3-os-window-light min-w-0 lg:col-span-5">
              <div className="v3-os-titlebar">
                <span>FLIGHT-RECORDER -&gt; REMOTE MCP</span>
                <WindowChrome />
              </div>

              <div className="p-4 sm:p-5">
                {/* Active Endpoint + Status Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs font-bold">
                  <span className="text-ink">{activeSignal.endpoint}</span>
                  <span
                    className={
                      activeSignal.isError
                        ? 'border border-red-700 bg-red-50 px-1.5 py-0.5 text-[11px] text-red-700'
                        : 'border border-ink bg-[#F386A1]/30 px-1.5 py-0.5 text-[11px] text-ink'
                    }
                  >
                    {activeSignal.statusCode}
                  </span>
                </div>

                {/* Live Interactive Inspector Body */}
                <div className="mt-3 min-h-[104px] border border-ink/20 bg-[#FAFAFA] p-3 font-mono text-[11px] leading-[1.55] text-ink">
                  {inspectorMode === 'trace' && (
                    <pre className="overflow-x-auto whitespace-pre-wrap">
                      {activeSignal.traceLines.join('\n')}
                    </pre>
                  )}
                  {inspectorMode === 'claude' && (
                    <pre className="overflow-x-auto whitespace-pre-wrap">
                      {activeSignal.claudeFix}
                    </pre>
                  )}
                  {inspectorMode === 'cursor' && (
                    <pre className="overflow-x-auto whitespace-pre-wrap">
                      {activeSignal.cursorConfig}
                    </pre>
                  )}
                  {inspectorMode === 'mcp' && (
                    <pre className="overflow-x-auto whitespace-pre-wrap">
                      {activeSignal.mcpResponse}
                    </pre>
                  )}
                  {inspectorMode === 'install' && (
                    <pre className="overflow-x-auto whitespace-pre-wrap">
                      {activeSignal.installSnippet}
                    </pre>
                  )}
                </div>

                {/* Interactive Mode Pills (+trace / +claude / +cursor / +mcp / +install) */}
                <div className="mt-3.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                  {(
                    [
                      ['trace', '+trace'],
                      ['claude', '+claude'],
                      ['cursor', '+cursor'],
                      ['mcp', '+mcp'],
                      ['install', '+install'],
                    ] as const
                  ).map(([mode, label]) => {
                    const active = inspectorMode === mode
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setInspectorMode(mode)}
                        aria-pressed={active}
                        className={`border-[1.2px] border-ink px-2.5 py-1 font-semibold transition-colors ${
                          active
                            ? 'bg-ink text-paper'
                            : 'bg-paper text-ink hover:bg-[#F386A1]/35'
                        }`}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>

                {/* Live Status Footer + Copy */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-ink/20 pt-3 font-mono text-xs">
                  <span className="font-semibold text-live">{activeSignal.statusText}</span>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        'inspector',
                        inspectorMode === 'trace'
                          ? `${activeSignal.endpoint} ${activeSignal.statusCode}\n${activeSignal.traceLines.join('\n')}`
                          : inspectorMode === 'claude'
                            ? activeSignal.claudeFix
                            : inspectorMode === 'cursor'
                              ? activeSignal.cursorConfig
                              : inspectorMode === 'mcp'
                                ? activeSignal.mcpResponse
                                : activeSignal.installSnippet,
                      )
                    }
                    className="inline-flex items-center gap-1.5 border border-ink px-2 py-0.5 text-[11px] font-semibold text-ink transition-colors hover:bg-ink hover:text-paper"
                  >
                    {copiedKey === 'inspector' ? (
                      <>
                        <Check className="h-3 w-3 text-live" />
                        COPIED
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        COPY
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Right Stack: STATUS 0.1 + PRICING 1.1 */}
            <div className="min-w-0 space-y-4 lg:col-span-3">
              {/* Window 3: STATUS 0.1 */}
              <div className="v3-os-window-light">
                <div className="v3-os-titlebar">
                  <span>STATUS 0.1</span>
                  <WindowChrome />
                </div>
                <div className="space-y-3 p-3.5 font-mono text-xs">
                  <p className="font-semibold text-ink">19.9KB GZIP · 21 MCP TOOLS</p>
                  <button
                    type="button"
                    onClick={() => void copyText('cli', 'npx feedbacks init')}
                    className="flex w-full items-center justify-between border border-ink/40 bg-[#FAFAFA] px-2.5 py-1.5 text-[11px] text-ink transition-colors hover:border-ink hover:bg-[#F386A1]/20"
                  >
                    <span>$ npx feedbacks init</span>
                    {copiedKey === 'cli' ? (
                      <span className="font-bold text-live">OK</span>
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>

              {/* Window 4: PRICING 1.1 */}
              <div className="v3-os-window-light">
                <div className="v3-os-titlebar">
                  <span>PRICING 1.1</span>
                  <WindowChrome />
                </div>
                <div className="space-y-2.5 p-3.5 font-mono text-xs">
                  <div className="flex items-center gap-1">
                    {PRICING_TIERS.map((tier, idx) => (
                      <button
                        key={tier.users}
                        type="button"
                        onClick={() => setPricingIdx(idx)}
                        className={`border border-ink px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                          idx === pricingIdx ? 'bg-ink text-paper' : 'bg-paper text-ink hover:bg-[#F386A1]/30'
                        }`}
                      >
                        {tier.users}
                      </button>
                    ))}
                    <span className="ml-1 text-[10px] text-ink/70">users</span>
                  </div>
                  <p className="text-ink/75">
                    Legacy boards: <span className="line-through decoration-red-600">${activePricing.legacy}/mo</span>
                  </p>
                  <p className="font-bold text-ink">feedbacks.dev: $19/mo flat</p>
                  <Link
                    href="#pricing-calculator"
                    className="inline-block border-b border-ink pt-0.5 text-[11px] font-semibold text-ink hover:border-[#F386A1]"
                  >
                    Compare calculator -&gt;
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
