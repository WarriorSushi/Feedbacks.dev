'use client'

import * as React from 'react'
import Link from 'next/link'
import { PLAN_MATRIX } from '@feedbacks/shared'

export function PricingCardsToggle({
  authHref,
  proAuthHrefBase,
}: {
  authHref: string
  proAuthHrefBase: string
}) {
  const [period, setPeriod] = React.useState<'monthly' | 'yearly'>('monthly')
  const freePlan = PLAN_MATRIX.free
  const proPlan = PLAN_MATRIX.pro
  const proPrice = period === 'yearly' ? proPlan.yearlyMonthlyPrice : proPlan.monthlyPrice
  const authSeparator = authHref.includes('?') ? '&' : '?'
  const proHref = `${proAuthHrefBase}${period === 'yearly' ? encodeURIComponent('&period=yearly') : ''}`
  const proCtaHref = proAuthHrefBase.includes('redirect=')
    ? `${authHref}${authSeparator}redirect=${encodeURIComponent(`/billing?intent=pro&period=${period}`)}`
    : proHref

  return (
    <div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div
          role="tablist"
          aria-label="Billing period"
          className="inline-flex border-[1.5px] border-border bg-card p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={period === 'monthly'}
            onClick={() => setPeriod('monthly')}
            className={`px-3.5 py-1.5 font-mono text-xs font-bold transition-colors ${
              period === 'monthly'
                ? 'bg-foreground text-background'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Monthly (${proPlan.monthlyPrice}/mo)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={period === 'yearly'}
            onClick={() => setPeriod('yearly')}
            className={`px-3.5 py-1.5 font-mono text-xs font-bold transition-colors ${
              period === 'yearly'
                ? 'bg-[#9E2449] text-paper'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Annual (${proPlan.yearlyMonthlyPrice}/mo · Save 21%)
          </button>
        </div>
        {period === 'yearly' && (
          <span className="font-mono text-xs font-semibold text-[#047843] dark:text-emerald-400">
            Billed ${proPlan.yearlyPrice}/yr flat · Save ${(proPlan.monthlyPrice - proPlan.yearlyMonthlyPrice) * 12}/yr
          </span>
        )}
      </div>

      <div className="mt-7 grid gap-6 md:grid-cols-2">
        <article className="flex flex-col border-[1.5px] border-border bg-card p-6 shadow-[0_14px_36px_-14px_rgba(26,26,26,0.16)] dark:shadow-[0_18px_42px_-14px_rgba(0,0,0,0.65)] sm:p-7">
          <strong className="font-mono text-xs uppercase text-muted-foreground">FREE FOREVER</strong>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-5xl font-bold tracking-[-0.04em] tabular-nums">
              ${freePlan.monthlyPrice}
            </span>
            <span className="font-mono text-[13px] text-muted-foreground">/ month forever</span>
          </div>
          <p className="mt-1.5 text-[13.5px] text-muted-foreground">
            Full core feedbacks loop for indie launches, side projects, and early MVPs.
          </p>
          <ul className="my-6 grid gap-2.5 text-[13.5px] text-muted-foreground">
            {[
              `${freePlan.projectLimit} projects · ${freePlan.feedbackMonthlyLimit} feedbacks / month`,
              'Unlimited customers & full feedbacks history',
              'Lightweight Flight-Recorder widget + annotated screenshots',
              `36-tool Remote MCP (OAuth 2.1 + ${freePlan.mcpKeyLimit} scoped key)`,
              'AI Signals, Agent Fix Packets & 1-click Canny/Featurebase/GitHub importer',
              `${freePlan.captureLinkLimit} zero-install bug capture links`,
              `${freePlan.webhookEndpointLimit} webhook endpoint (${freePlan.webhookDeliveryLogLimit} logs)`,
              `${freePlan.productUpdateActiveLimit} active What's New updates (7-day stats)`,
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="font-mono font-bold text-[#047843]">+</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <Link href={authHref} className="lp-btn-3d mt-auto w-full">
            Start Free &rarr;
          </Link>
        </article>

        <article className="relative flex flex-col overflow-hidden border-2 border-[#1A1A1A] bg-gradient-to-br from-[#FAF9F5] via-[#FBF7EE] to-[#F4EBDD] p-6 shadow-[6px_6px_0_#1A1A1A] dark:border-[#F386A1]/65 dark:from-[#22252D] dark:via-[#24232B] dark:to-[#29222A] dark:shadow-[6px_6px_0_rgba(243,134,161,0.28)] sm:p-7">
          {/* Faint fine-art corner engraving filigree */}
          <svg
            aria-hidden="true"
            viewBox="0 0 260 260"
            fill="none"
            className="pointer-events-none absolute -right-8 -top-8 h-[240px] w-[240px] select-none text-[#9E2449]/[0.11] dark:text-[#F79BB2]/[0.12]"
          >
            {/* Outer delicate guilloche rings */}
            <circle cx="176" cy="84" r="118" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 4" />
            <circle cx="176" cy="84" r="96" stroke="currentColor" strokeWidth="0.85" />
            <circle cx="176" cy="84" r="74" stroke="currentColor" strokeWidth="0.75" strokeDasharray="1.5 3.5" />
            <circle cx="176" cy="84" r="52" stroke="currentColor" strokeWidth="0.8" />
            {/* Fine architectural rosette petals */}
            <ellipse cx="176" cy="84" rx="94" ry="30" stroke="currentColor" strokeWidth="0.7" transform="rotate(0 176 84)" />
            <ellipse cx="176" cy="84" rx="94" ry="30" stroke="currentColor" strokeWidth="0.7" transform="rotate(30 176 84)" />
            <ellipse cx="176" cy="84" rx="94" ry="30" stroke="currentColor" strokeWidth="0.7" transform="rotate(60 176 84)" />
            <ellipse cx="176" cy="84" rx="94" ry="30" stroke="currentColor" strokeWidth="0.7" transform="rotate(90 176 84)" />
            <ellipse cx="176" cy="84" rx="94" ry="30" stroke="currentColor" strokeWidth="0.7" transform="rotate(120 176 84)" />
            <ellipse cx="176" cy="84" rx="94" ry="30" stroke="currentColor" strokeWidth="0.7" transform="rotate(150 176 84)" />
            {/* Classical compass diamond & fine crosshairs */}
            <path d="M176 14 L184 76 L246 84 L184 92 L176 154 L168 92 L106 84 L168 76 Z" stroke="currentColor" strokeWidth="0.85" />
            <circle cx="176" cy="84" r="10" stroke="currentColor" strokeWidth="0.9" />
            <circle cx="176" cy="84" r="3" fill="currentColor" />
          </svg>

          <div className="relative z-[1] flex items-center justify-between gap-2">
            <strong className="inline-flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-[0.06em] text-[#9E2449] dark:text-[#F79BB2]">
              <span className="h-2 w-2 rounded-full bg-[#F386A1]" aria-hidden="true" />
              PRO FLAT
            </strong>
            <span className="border border-[#047843]/45 bg-[#03A658]/14 px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase text-[#046C3A] dark:border-[#34D399]/55 dark:bg-[#103023] dark:text-[#6EE7B7]">
              {period === 'yearly' ? 'Best value' : 'No lock-in'}
            </span>
          </div>
          <div className="relative z-[1] mt-2 flex items-baseline gap-2">
            <span className="font-display text-5xl font-bold tracking-[-0.04em] tabular-nums">
              ${proPrice}
            </span>
            <span className="font-mono text-[13px] text-muted-foreground">
              {period === 'yearly' ? '/ mo (billed yearly)' : '/ month flat'}
            </span>
          </div>
          <p className="relative z-[1] mt-1.5 text-[13.5px] text-muted-foreground">
            Production SaaS stack replacing $298–$728+/mo legacy boards &amp; bug tools.
          </p>
          <ul className="relative z-[1] my-6 grid gap-2.5 text-[13.5px] text-foreground/85 dark:text-muted-foreground">
            {[
              'Unlimited projects, feedbacks & tracked users',
              'Custom branding & zero "Powered by" badge',
              'Seamless JWT End-User SSO & verified MRR',
              'Private / internal boards (password, domain allowlist, JWT-only)',
              'Automatic Stripe & Dodo server-side MRR enrichment',
              'Unlimited scoped MCP keys, Capture Links & webhooks',
              '365-day Analytics (MRR, URL heatmaps & CTR)',
              'Instant email alerts, daily digests & changelog broadcasts',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="font-mono font-bold text-[#047843] dark:text-[#34D399]">+</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <Link href={proCtaHref} className="lp-btn-3d lp-btn-primary relative z-[1] mt-auto w-full">
            Upgrade to Pro - ${proPrice}/mo &rarr;
          </Link>
        </article>
      </div>
    </div>
  )
}
