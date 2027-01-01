'use client'

import * as React from 'react'
import Link from 'next/link'

const SAMPLE_PACKET = `{
  "tool": "get_agent_fix_packet",
  "signal": "Large CSV export timed out",
  "priority": "critical",
  "mrr_impact_usd": 6800,
  "merged_reports": 14,
  "telemetry": {
    "console_error": "TypeError: rows.map is not a function",
    "failed_request": "POST /api/export -> HTTP 504 (30.1s)",
    "breadcrumbs": ["/billing", "click: Export CSV"],
    "screenshot": "annotated_blur_pii.webp"
  },
  "customer": { "company": "Acme Corp", "mrr": "$2,400/mo", "verified": "jwt" }
}`

export function LandingYcHero({ authHref }: { authHref: string }) {
  const [step, setStep] = React.useState<0 | 1 | 2>(1)
  const [outputTab, setOutputTab] = React.useState<'signal' | 'mcp'>('signal')
  const [copied, setCopied] = React.useState(false)

  const handleCopyPrompt = async () => {
    const prompt = `Use feedbacks-dev MCP tool get_agent_fix_packet to fix "Large CSV export timed out" ($6,800/mo MRR impact).\n\n${SAMPLE_PACKET}`
    try {
      await navigator.clipboard.writeText(prompt)
    } catch {
      // Clipboard unavailable
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <>
      <section id="demo" className="lp-hero-textured px-4 pb-12 pt-10 sm:px-8 sm:pb-16 sm:pt-14">
        <div className="relative z-[2] mx-auto grid max-w-[1180px] grid-cols-1 items-center gap-8 text-left lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-10">
          {/* Left Column: Crisp 5-Second Developer Clarity */}
          <div className="min-w-0">
            <div className="mb-4 inline-flex max-w-full items-center gap-1.5 border-[1.5px] border-[#9E2449] bg-[#F386A1]/15 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.04em] text-[#9E2449] dark:border-[#F79BB2] dark:text-[#F79BB2]">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
              <span>Flight-Recorder · MRR Signals · 36-Tool Remote MCP</span>
            </div>

            <h1 className="lp-hero-h1 font-display text-foreground">
              Turn user feedbacks into agent-ready fixes.
            </h1>

            <p className="mt-4 max-w-[520px] text-[15.5px] leading-relaxed text-muted-foreground sm:text-[17px]">
              Drop one lightweight widget into your app to capture console errors, failed API traces, annotated screenshots, and customer MRR, rank duplicate feedbacks by revenue, and stream executable Fix Packets straight into Claude Code, Cursor, ChatGPT, or Antigravity via Remote MCP.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <Link href={authHref} className="lp-btn-3d lp-btn-primary">
                Start Free - No Card Needed &rarr;
              </Link>
              <Link href="/docs" prefetch={false} className="lp-btn-3d">
                Read Docs &amp; MCP Guide
              </Link>
            </div>

            <p className="mt-4 font-mono text-[11.5px] text-muted-foreground">
              Free forever (2 projects, 500 feedbacks/mo) · $19/mo Pro flat ($15/mo annual) · Unlimited tracked voters
            </p>
          </div>

          {/* Right Column: 10-Second Interactive Flight-Recorder Sandbox */}
          <div className="relative z-[2] min-w-0 border-[1.5px] border-border bg-card shadow-[0_18px_46px_-18px_rgba(26,26,26,0.22)] dark:shadow-[0_22px_52px_-16px_rgba(0,0,0,0.72)]">
            {/* Sandbox Chrome */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-border bg-[#F2F2EC] px-3.5 py-2.5 dark:bg-surface-soft">
              <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-foreground">
                Live 10-Second Sandbox
              </span>
              <div className="flex items-center gap-1.5 font-mono text-[10px]">
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  className={`border px-2 py-0.5 font-bold transition-colors ${step === 0 ? 'border-border bg-foreground text-background' : 'border-border/50 text-muted-foreground hover:text-foreground'}`}
                >
                  1. Trigger Bug
                </button>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className={`border px-2 py-0.5 font-bold transition-colors ${step === 1 ? 'border-[#9E2449] bg-[#9E2449] text-white' : 'border-border/50 text-muted-foreground hover:text-foreground'}`}
                >
                  2. Capture
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className={`border px-2 py-0.5 font-bold transition-colors ${step === 2 ? 'border-[#047843] bg-[#047843] text-white' : 'border-border/50 text-muted-foreground hover:text-foreground'}`}
                >
                  3. Agent Output
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5">
              {step === 0 && (
                <div className="space-y-4">
                  <div className="border border-border bg-background p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                      <div>
                        <p className="font-mono text-[10px] uppercase text-muted-foreground">app.acme.io/billing/reports</p>
                        <p className="text-sm font-bold text-foreground">Q4 Revenue Export</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="border-[1.5px] border-[#DC2626] bg-[#DC2626] px-3 py-1.5 font-mono text-[11px] font-bold text-white transition-opacity hover:opacity-90"
                      >
                        Simulate 504 Bug &rarr;
                      </button>
                    </div>
                    <div className="mt-3 space-y-1.5 font-mono text-[11px] text-muted-foreground">
                      <div className="flex justify-between"><span>Enterprise Accounts</span><span>142 rows</span></div>
                      <div className="flex justify-between"><span>Current Customer</span><span className="font-semibold text-foreground">Acme Corp ($2,400/mo)</span></div>
                    </div>
                  </div>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Click &ldquo;Simulate 504 Bug&rdquo; to watch the Flight-Recorder capture the error, network trace, and MRR automatically.
                  </p>
                </div>
              )}

              {step === 1 && (
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3 border border-[#DC2626]/40 bg-[#DC2626]/8 px-3 py-2 font-mono text-[11px] text-[#991B1B] dark:text-[#FCA5A5]">
                    <span>POST /api/export failed with HTTP 504 (30.1s)</span>
                    <span className="shrink-0 font-bold">AUTO-CAPTURED</span>
                  </div>

                  <div className="border border-border bg-background p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-foreground">Feedbacks Widget · Flight-Recorder Tray</p>
                      <span className="border border-[#047843]/40 bg-[#03A658]/10 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#046C3A] dark:text-emerald-300">
                        JWT VERIFIED
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      &ldquo;Export CSV froze again and never downloaded the report.&rdquo;
                    </p>
                    <div className="mt-3 grid gap-1.5 border-t border-border/60 pt-2.5 font-mono text-[10.5px]">
                      <div className="flex justify-between gap-2">
                        <span className="text-[#B45309] dark:text-amber-300">console.error</span>
                        <span className="truncate text-foreground">TypeError: rows.map is not a function</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#DC2626] dark:text-rose-400">network.504</span>
                        <span className="truncate text-foreground">POST /api/export · 30.1s</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-lapis">breadcrumbs</span>
                        <span className="truncate text-foreground">/billing &rarr; click: Export CSV (3)</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#047843] dark:text-emerald-400">customer.mrr</span>
                        <span className="truncate font-bold text-foreground">Acme Corp · $2,400/mo</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-muted-foreground">
                      + Screenshot annotated (PII blurred) · JWT scrubbed
                    </span>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="lp-btn-3d lp-btn-sm lp-btn-primary"
                    >
                      Capture &amp; Send Feedbacks &rarr;
                    </button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex border border-border bg-surface-raised p-0.5 font-mono text-[10.5px]">
                      <button
                        type="button"
                        onClick={() => setOutputTab('signal')}
                        className={`px-2.5 py-1 font-bold ${outputTab === 'signal' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
                      >
                        MRR Signal (#1 · $6.8k/mo)
                      </button>
                      <button
                        type="button"
                        onClick={() => setOutputTab('mcp')}
                        className={`px-2.5 py-1 font-bold ${outputTab === 'mcp' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
                      >
                        MCP Fix Packet (JSON)
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyPrompt()}
                      className="border border-border bg-background px-2.5 py-1 font-mono text-[10.5px] font-bold text-foreground hover:border-foreground"
                    >
                      {copied ? 'Copied!' : 'Copy for Claude Code'}
                    </button>
                  </div>

                  {outputTab === 'signal' ? (
                    <div className="space-y-2.5 border border-border bg-background p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-bold text-foreground">Large CSV export timed out</span>
                        <span className="border border-[#047843]/40 bg-[#03A658]/10 px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#046C3A] dark:text-emerald-300">
                          $6,800/mo MRR
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Auto-merged <strong>14 duplicate feedbacks</strong> from 8 paying teams. Ranked #1 critical bug with console error, HTTP 504 trace, and verified Stripe/JWT revenue attached.
                      </p>
                      <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                        <span className="border border-border px-2 py-0.5">GitHub / Linear / Jira Sync</span>
                        <span className="border border-border px-2 py-0.5">Auto What&apos;s New Draft</span>
                        <span className="border border-border px-2 py-0.5">14 Voters Queued</span>
                      </div>
                    </div>
                  ) : (
                    <pre className="overflow-x-auto border border-border bg-[#0F0F12] p-3 font-mono text-[10.5px] leading-relaxed text-[#E4E4E7]">
                      {SAMPLE_PACKET}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Compact Horizontal Live Proof Strip (replaces tall 9-box flowchart) */}
      <section className="border-y-[1.5px] border-border bg-[#F2F2EC] px-4 py-3.5 dark:bg-surface-canvas sm:px-8">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 font-mono text-[11.5px]">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-foreground">
            <span className="font-bold text-[#9E2449] dark:text-[#F79BB2]">Raw Bug Report</span>
            <span className="text-muted-foreground">&rarr;</span>
            <span className="font-semibold">Flight-Recorder + MRR</span>
            <span className="text-muted-foreground">&rarr;</span>
            <span className="font-semibold text-lapis">MCP Fix Packet</span>
            <span className="text-muted-foreground">&rarr;</span>
            <span className="font-bold text-[#046C3A] dark:text-emerald-400">Shipped &amp; 14 Voters Notified</span>
          </div>
          <Link
            href="/boards"
            className="shrink-0 font-bold text-foreground underline underline-offset-4 hover:text-[#9E2449]"
          >
            Built &amp; Shipped with feedbacks.dev &rarr;
          </Link>
        </div>
      </section>
    </>
  )
}
