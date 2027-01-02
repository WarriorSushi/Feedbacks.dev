'use client'

import * as React from 'react'

const MOAT_CARDS = [
  {
    eyebrow: 'Remote MCP Hub',
    accent: 'border-t-[3px] border-t-[#7C3AED]',
    title: '36 Streamable HTTP MCP tools with OAuth 2.1 + scoped keys',
    body: 'Connect Claude Code, ChatGPT, Antigravity, Cursor, Codex, and Claude Desktop with 1-click OAuth or SHA-256 scoped fb_live_ keys: triage bugs, design forms, update public boards, read analytics, and broadcast changelogs.',
  },
  {
    eyebrow: 'Flight-Recorder + PII Blur',
    accent: 'border-t-[3px] border-t-[#2B5EC2]',
    title: '~20 KB widget, annotated screenshots & Mobile SDK helpers',
    body: 'Auto-captures scrubbed console errors, HTTP 504 traces, and breadcrumbs with lazy-loaded Box/Arrow/PII-Blur screenshot annotation plus helpers for React Native, Flutter, SwiftUI, and Jetpack Compose.',
  },
  {
    eyebrow: 'Revenue Signal Engine',
    accent: 'border-t-[3px] border-t-[#DB6A86]',
    title: 'Stripe/Dodo auto-MRR + JWT-verified revenue clustering',
    body: 'Automatically groups duplicate feedbacks from widgets, public boards, and Slack into canonical Signals scored by Votes × Verified Customer MRR × Urgency.',
  },
  {
    eyebrow: 'Closed-Loop Shipping',
    accent: 'border-t-[3px] border-t-[#046C3A]',
    title: 'Agent Fix Packets -> GitHub / Linear / Jira -> Auto What\'s New',
    body: "Hand any Signal straight to Claude Code, ChatGPT, Antigravity, or Cursor in one click. Closing a linked issue marks the Signal Shipped, drafts the changelog note, and notifies customers automatically.",
  },
  {
    eyebrow: 'Public Boards + 1-Click Switcher',
    accent: 'border-t-[3px] border-t-[#09AEA1]',
    title: 'Private boards, JWT End-User SSO & Canny / Featurebase import',
    body: 'Publish a fast voting board with duplicate deflection, lock it down with password/email-domain/JWT-only access, and import existing posts, votes, and statuses from Canny, Featurebase, or GitHub Issues in 1 click.',
  },
  {
    eyebrow: 'Zero-Trust Security + Capture Links',
    accent: 'border-t-[3px] border-t-[#1A1A1A] dark:border-t-[#F386A1]',
    title: 'Split publishable/hashed keys, RLS & zero-install /report links',
    body: 'Browser keys never read your private inbox. Private MCP keys are SHA-256 hashed at rest with Postgres RLS. Share zero-install /report/<token> Capture Links in Slack or email threads to collect bugs outside your app.',
  },
] as const

const AI_CODE_FRAMES = [
  {
    lines: '> get_agent_fix_packet(signal_1)',
    pill: '● READING 504 TRACE...',
  },
  {
    lines: '> get_agent_fix_packet(signal_1)\n+ fix: guard null rows in export.ts',
    pill: '● WRITING FIX...',
  },
  {
    lines: '> get_agent_fix_packet(signal_1)\n+ fix: guard null rows in export.ts\n✓ 447 tests passing',
    pill: '✓ PR MERGED · SHIPPED',
  },
] as const

const CUSTOMERS_TO_PING = [
  { name: 'Acme', mrr: '$2.4k' },
  { name: 'Linear', mrr: '$1.8k' },
  { name: 'Nova', mrr: '$900' },
  { name: 'Bolt', mrr: '$600' },
  { name: 'Peak', mrr: '$500' },
  { name: '+9 more', mrr: 'emailed' },
] as const

export function LandingFeaturesInstall({
  appOrigin,
  htmlSnippet,
}: {
  appOrigin: string
  htmlSnippet: string
}) {
  const featuresRef = React.useRef<HTMLElement>(null)
  const installRef = React.useRef<HTMLElement>(null)
  const [mrrSorted, setMrrSorted] = React.useState(true)
  const [codeFrame, setCodeFrame] = React.useState(1)
  const [shippedPulse, setShippedPulse] = React.useState(true)
  const [watchSec, setWatchSec] = React.useState(10)
  const [copiedId, setCopiedId] = React.useState<'widget' | 'mcp' | null>(null)

  const quickWidgetSnippet =
    htmlSnippet ||
    `<div data-feedbacks-host="fb_pub_your_project_key"></div>\n<script src="${appOrigin}/widget/latest.js" data-project="fb_pub_your_project_key" defer></script>`

  const quickMcpCommand = `claude mcp add --transport http feedbacks ${appOrigin}/api/mcp`

  // Auto-playing 2A animations (pause when scrolled offscreen or reduced-motion)
  React.useEffect(() => {
    const el = featuresRef.current
    let inView = true
    const io =
      el && typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              inView = entries[0]?.isIntersecting ?? true
            },
            { threshold: 0.06 },
          )
        : null
    if (io && el) io.observe(el)

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setMrrSorted(true)
      setCodeFrame(2)
      setShippedPulse(true)
      return () => io?.disconnect()
    }

    const raceTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && inView) {
        setMrrSorted((prev) => !prev)
      }
    }, 2400)

    const codeTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && inView) {
        setCodeFrame((prev) => (prev + 1) % AI_CODE_FRAMES.length)
      }
    }, 1850)

    const shipTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && inView) {
        setShippedPulse((prev) => !prev)
      }
    }, 2600)

    return () => {
      window.clearInterval(raceTimer)
      window.clearInterval(codeTimer)
      window.clearInterval(shipTimer)
      io?.disconnect()
    }
  }, [])

  // Auto-ticking 3B 60-second stopwatch
  React.useEffect(() => {
    const el = installRef.current
    let inView = true
    const io =
      el && typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              inView = entries[0]?.isIntersecting ?? true
            },
            { threshold: 0.06 },
          )
        : null
    if (io && el) io.observe(el)

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setWatchSec(45)
      return () => io?.disconnect()
    }

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && inView) {
        setWatchSec((prev) => (prev + 1) % 54)
      }
    }, 145)

    return () => {
      window.clearInterval(timer)
      io?.disconnect()
    }
  }, [])

  const shownSec = Math.min(45, watchSec)
  const activeMilestone = shownSec < 18 ? 0 : shownSec < 34 ? 1 : 2

  const copyQuick = async (target: 'widget' | 'mcp', text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // Clipboard unavailable
    }
    setCopiedId(target)
    window.setTimeout(() => setCopiedId((curr) => (curr === target ? null : curr)), 1500)
  }

  return (
    <>
      {/* 2A: FOUR LIVING MINI-STORIES (ZERO HIDDEN TABS, ALL 4 ANIMATING LIVE) */}
      <section
        ref={featuresRef}
        id="features"
        className="border-b-[1.5px] border-border bg-background px-4 py-14 sm:px-8 sm:py-20"
      >
        <div className="mx-auto max-w-[1080px]">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#9E2449] dark:text-[#F79BB2]">
            <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />
            Four living superpowers · zero clicks needed
          </div>
          <h2 className="mt-2 font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
            Four big headaches. Solved automatically.
          </h2>
          <p className="mt-2.5 max-w-[600px] text-[15px] leading-relaxed text-muted-foreground">
            Everything runs in the background while you ship: auto-proof, dollar-first priority, direct AI coding fixes, and customer notifications.
          </p>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {/* Story 1: Auto-Proof + PII Blur */}
            <article className="flex flex-col justify-between gap-4 border-[1.5px] border-border bg-card p-5 shadow-[0_12px_30px_-16px_rgba(26,26,26,0.18)]">
              <div>
                <div className="font-mono text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-[#1E40AF] dark:text-sky-300">
                  01 · Auto-Proof + Privacy Blur
                </div>
                <h3 className="mt-1 text-[19px] font-extrabold leading-tight tracking-[-0.025em] text-foreground">
                  Captures the crash. Blurs the secrets.
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
                  Screenshots and error logs attach automatically while emails &amp; tokens get hidden before leaving the browser.
                </p>
              </div>
              <div className="relative min-h-[148px] overflow-hidden border-[1.5px] border-border bg-background p-4">
                <span className="lp-pii-stamp absolute right-3 top-3 border-[1.5px] border-[#047843] bg-[#03A658]/15 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#046C3A] dark:border-emerald-400 dark:text-emerald-300">
                  PII BLURRED ✓
                </span>
                <div className="font-mono text-[10px] font-bold uppercase text-muted-foreground">
                  Captured Screenshot
                </div>
                <div className="mt-2.5 space-y-2 text-[12.5px] text-foreground">
                  <div>
                    Customer:{' '}
                    <span className="lp-pii-blur inline-block border border-[#C92A2A]/40 bg-[#C92A2A]/12 px-1.5 py-0.5 font-mono text-[11px] text-[#991B1B] dark:text-rose-300">
                      ceo@acme.io
                    </span>
                  </div>
                  <div>
                    Auth Key:{' '}
                    <span className="lp-pii-blur inline-block border border-[#C92A2A]/40 bg-[#C92A2A]/12 px-1.5 py-0.5 font-mono text-[11px] text-[#991B1B] dark:text-rose-300">
                      Bearer eyJhbGci...
                    </span>
                  </div>
                </div>
                <div className="mt-3 font-mono text-[10.5px] font-bold text-[#C92A2A] dark:text-rose-400">
                  + Console error &amp; 504 trace kept crystal clear
                </div>
              </div>
            </article>

            {/* Story 2: Money-First Priority (Live Sorting Race) */}
            <article className="flex flex-col justify-between gap-4 border-[1.5px] border-border bg-card p-5 shadow-[0_12px_30px_-16px_rgba(26,26,26,0.18)]">
              <div>
                <div className="font-mono text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-[#047843] dark:text-emerald-400">
                  02 · Money-First Priority
                </div>
                <h3 className="mt-1 text-[19px] font-extrabold leading-tight tracking-[-0.025em] text-foreground">
                  Biggest paying customers float to #1.
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
                  Duplicate reports merge and race to the top based on real Stripe &amp; Dodo revenue, not loud free users.
                </p>
              </div>
              <div className="border-[1.5px] border-border bg-background p-4">
                <div className="relative h-[124px]">
                  <div
                    className={`absolute inset-x-0 flex h-[34px] items-center justify-between border-[1.5px] px-3 font-mono text-[11px] font-bold transition-[top,border-color,background-color] duration-700 ease-out ${
                      mrrSorted
                        ? 'border-[#047843] bg-[#03A658]/14 text-foreground dark:border-emerald-400'
                        : 'border-border bg-card text-foreground'
                    }`}
                    style={{ top: mrrSorted ? '0px' : '88px' }}
                  >
                    <span className="truncate">Enterprise SSO login</span>
                    <span className="shrink-0 font-extrabold text-[#046C3A] dark:text-emerald-300">$11,200/mo</span>
                  </div>
                  <div
                    className="absolute inset-x-0 flex h-[34px] items-center justify-between border-[1.5px] border-border bg-card px-3 font-mono text-[11px] font-bold text-foreground transition-[top] duration-700 ease-out"
                    style={{ top: '44px' }}
                  >
                    <span className="truncate">CSV export 504 (14x)</span>
                    <span className="shrink-0 font-extrabold text-[#046C3A] dark:text-emerald-300">$6,800/mo</span>
                  </div>
                  <div
                    className="absolute inset-x-0 flex h-[34px] items-center justify-between border-[1.5px] border-border/75 bg-surface-soft px-3 font-mono text-[11px] font-bold text-muted-foreground transition-[top] duration-700 ease-out"
                    style={{ top: mrrSorted ? '88px' : '0px' }}
                  >
                    <span className="truncate">Dark mode tweak</span>
                    <span className="shrink-0">$49/mo</span>
                  </div>
                </div>
              </div>
            </article>

            {/* Story 3: Plugs Into Your AI Editor (36-Tool Remote MCP) */}
            <article className="flex flex-col justify-between gap-4 border-[1.5px] border-border bg-card p-5 shadow-[0_12px_30px_-16px_rgba(26,26,26,0.18)]">
              <div>
                <div className="font-mono text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-[#6D28D9] dark:text-violet-300">
                  03 · 36-Tool Remote MCP
                </div>
                <h3 className="mt-1 text-[19px] font-extrabold leading-tight tracking-[-0.025em] text-foreground">
                  Claude &amp; Cursor fix bugs without guessing.
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
                  Ask your coding AI &ldquo;fix the #1 bug&rdquo; and it pulls the exact error, stack trace, and repro steps over Remote MCP.
                </p>
              </div>
              <div className="flex min-h-[148px] flex-col justify-between border-[1.5px] border-border bg-[#12141A] p-4 font-mono text-[11px] text-[#EAE8DF]">
                <div>
                  <div className="text-[#9BA1AE]">you: &ldquo;Fix the top bug costing us MRR.&rdquo;</div>
                  <div className="mt-2.5 whitespace-pre-line leading-relaxed text-[#34D399]">
                    {AI_CODE_FRAMES[codeFrame].lines}
                  </div>
                </div>
                <div className="mt-3 inline-flex w-fit items-center gap-1.5 border border-[#34D399]/60 bg-[#34D399]/12 px-2.5 py-1 text-[10px] font-extrabold text-[#34D399]">
                  {AI_CODE_FRAMES[codeFrame].pill}
                </div>
              </div>
            </article>

            {/* Story 4: Closed-Loop Auto Notifications */}
            <article className="flex flex-col justify-between gap-4 border-[1.5px] border-border bg-card p-5 shadow-[0_12px_30px_-16px_rgba(26,26,26,0.18)]">
              <div>
                <div className="font-mono text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-[#9E2449] dark:text-[#F79BB2]">
                  04 · Automatic &ldquo;We Fixed It&rdquo;
                </div>
                <h3 className="mt-1 text-[19px] font-extrabold leading-tight tracking-[-0.025em] text-foreground">
                  Ship the fix. Everyone gets told.
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
                  Merge the PR and feedbacks.dev writes the What&apos;s New note and emails every customer who asked for it.
                </p>
              </div>
              <div className="flex min-h-[148px] flex-wrap items-center justify-between gap-3 border-[1.5px] border-border bg-background p-4">
                <div
                  className={`border-[1.5px] px-3 py-2 font-mono text-[11px] font-extrabold transition-colors duration-300 ${
                    shippedPulse
                      ? 'border-[#047843] bg-[#047843] text-[#FAF9F5]'
                      : 'border-border bg-card text-foreground'
                  }`}
                >
                  {shippedPulse ? 'Shipped ✓' : 'PR Open...'}
                </div>
                <span className="font-mono text-base font-extrabold text-muted-foreground" aria-hidden="true">
                  &rarr;
                </span>
                <div className="grid flex-1 grid-cols-3 gap-2">
                  {CUSTOMERS_TO_PING.map((cust, idx) => (
                    <div
                      key={cust.name}
                      className={`border-[1.5px] px-2 py-1.5 text-center font-mono text-[10px] leading-tight transition-all duration-300 ${
                        shippedPulse
                          ? 'scale-[1.03] border-[#047843] bg-[#03A658]/14 text-[#046C3A] dark:border-emerald-400 dark:text-emerald-300'
                          : 'border-border/60 bg-card text-muted-foreground'
                      }`}
                      style={{ transitionDelay: `${idx * 65}ms` }}
                    >
                      <div className="font-bold">{cust.name}</div>
                      <div className="opacity-85">{cust.mrr}</div>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* RESTORED 6-CARD #capabilities GRID (UNTOUCHED) */}
      <section id="capabilities" className="border-b-[1.5px] border-border bg-[#F1F0E9] px-4 py-14 dark:bg-surface-canvas sm:px-8 sm:py-20">
        <div className="mx-auto max-w-[1080px]">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#9E2449] dark:text-[#F79BB2]">
            Core Capabilities
          </p>
          <h2 className="mt-2 font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
            Everything in the loop, nothing bloated.
          </h2>
          <p className="mt-3 max-w-[650px] text-[15px] leading-relaxed text-muted-foreground">
            One lightweight script replaces a stitched stack of voting boards, bug-capture extensions, changelog tools, and manual triage scripts.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MOAT_CARDS.map((card) => (
              <article
                key={card.eyebrow}
                className={`flex flex-col border-[1.5px] border-border bg-card p-5 shadow-[0_10px_28px_-14px_rgba(26,26,26,0.16)] dark:shadow-[0_14px_32px_-14px_rgba(0,0,0,0.65)] ${card.accent}`}
              >
                <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#9E2449] dark:text-[#F79BB2]">
                  {card.eyebrow}
                </span>
                <h3 className="mt-2 font-display text-[17px] font-bold leading-snug tracking-[-0.02em] text-foreground">
                  {card.title}
                </h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
                  {card.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3B: LIVE 60-SECOND STOPWATCH SETUP STRIP */}
      <section ref={installRef} id="install" className="border-b-[1.5px] border-border bg-background px-4 py-14 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-[1080px]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#047843] dark:text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />
                Zero config headaches
              </div>
              <h2 className="mt-1.5 font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
                Live in under 60 seconds.
              </h2>
            </div>

            <div
              aria-live="off"
              className="border-2 border-[#1A1A1A] bg-[#15171E] px-4 py-2 font-mono text-2xl font-extrabold tabular-nums tracking-[0.04em] text-[#34D399] shadow-[4px_4px_0_#F386A1]"
            >
              00:{String(shownSec).padStart(2, '0')}
            </div>
          </div>

          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {[
              {
                idx: 0,
                stamp: '00:10 · PASTE 1 TAG',
                accent: 'text-[#9E2449] dark:text-[#F79BB2]',
                title: 'Drop 1 line into your app',
                desc: 'Tiny ~20 KB script for Next.js, React, Vue & HTML (or POST /api/feedback from React Native & Flutter). Never slows down your site.',
              },
              {
                idx: 1,
                stamp: '00:25 · CONNECT AI',
                accent: 'text-[#1E40AF] dark:text-sky-300',
                title: 'Snap into Claude or Cursor',
                desc: 'One-command OAuth sign-in connects all 36 Remote MCP tools to Claude Code, ChatGPT, Antigravity, Cursor, or Codex.',
              },
              {
                idx: 2,
                stamp: '00:45 · FIRST BUG FIXED',
                accent: 'text-[#047843] dark:text-emerald-400',
                title: 'Watch real bugs fix themselves',
                desc: 'Console errors, blurred screenshots, and verified Stripe MRR stream straight into your inbox and coding agent.',
              },
            ].map((step) => {
              const lit = activeMilestone === step.idx
              return (
                <article
                  key={step.stamp}
                  className={`flex flex-col justify-between border-[1.5px] bg-card p-5 transition-all duration-300 ${
                    lit
                      ? '-translate-y-1 border-[#9E2449] shadow-[5px_5px_0_#9E2449] dark:border-[#F386A1] dark:shadow-[5px_5px_0_#F386A1]'
                      : 'border-border shadow-[0_8px_22px_-14px_rgba(26,26,26,0.16)]'
                  }`}
                >
                  <div>
                    <div className={`font-mono text-[11px] font-extrabold uppercase tracking-[0.05em] ${step.accent}`}>
                      {step.stamp}
                    </div>
                    <h3 className="mt-2 font-display text-[19px] font-extrabold tracking-[-0.02em] text-foreground">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
                      {step.desc}
                    </p>
                  </div>
                </article>
              )
            })}
          </div>

          {/* Optional 1-Click Quick-Copy Bar (clean, zero wall of code) */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-[1.5px] border-border bg-[#F2F2EC] px-4 py-3.5 dark:bg-surface-soft">
            <span className="font-mono text-[11px] font-semibold text-muted-foreground">
              Want to try the exact commands right now?
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void copyQuick('widget', quickWidgetSnippet)}
                className={`lp-btn-3d lp-btn-sm ${copiedId === 'widget' ? 'lp-btn-green' : 'lp-btn-primary'}`}
              >
                {copiedId === 'widget' ? 'Script Copied ✓' : 'Copy 1-Line Script'}
              </button>
              <button
                type="button"
                onClick={() => void copyQuick('mcp', quickMcpCommand)}
                className={`lp-btn-3d lp-btn-sm ${copiedId === 'mcp' ? 'lp-btn-green' : ''}`}
              >
                {copiedId === 'mcp' ? 'MCP Copied ✓' : 'Copy Claude MCP Command'}
              </button>
            </div>
          </div>

          {/* Tight 4-Pill Zero-Trust & Performance Proof Bar */}
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              'CI-enforced lightweight widget (~20 KB gzip)',
              'Secret-scrubbed telemetry (strips JWTs & tokens)',
              'OAuth 2.1 + SHA-256 scoped MCP keys & RLS',
              'Zero third-party ad or tracking scripts',
            ].map((pill) => (
              <div
                key={pill}
                className="border border-border bg-[#F6F6F1] px-3 py-2.5 font-mono text-[11px] font-medium text-foreground dark:bg-surface-canvas"
              >
                <span className="mr-1.5 font-bold text-[#047843]">✓</span>
                {pill}
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
