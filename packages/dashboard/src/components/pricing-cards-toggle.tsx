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
              'Unlimited tracked voters & full feedbacks history',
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

        <article className="flex flex-col border-2 border-border bg-card p-6 shadow-[0_14px_36px_-14px_rgba(26,26,26,0.16)] dark:shadow-[0_18px_42px_-14px_rgba(0,0,0,0.65)] sm:p-7">
          <div className="flex items-center justify-between gap-2">
            <strong className="font-mono text-xs uppercase text-[#9E2449] dark:text-[#F79BB2]">
              PRO FLAT
            </strong>
            <span className="border border-[#047843]/40 bg-[#03A658]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#046C3A] dark:text-emerald-300">
              {period === 'yearly' ? 'Best value' : 'No lock-in'}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-5xl font-bold tracking-[-0.04em] tabular-nums">
              ${proPrice}
            </span>
            <span className="font-mono text-[13px] text-muted-foreground">
              {period === 'yearly' ? '/ mo (billed yearly)' : '/ month flat'}
            </span>
          </div>
          <p className="mt-1.5 text-[13.5px] text-muted-foreground">
            Production SaaS stack replacing $298–$728+/mo legacy boards &amp; bug tools.
          </p>
          <ul className="my-6 grid gap-2.5 text-[13.5px] text-muted-foreground">
            {[
              'Unlimited projects, feedbacks & tracked voters',
              'Custom branding & zero "Powered by" badge',
              'Seamless JWT End-User SSO & verified MRR',
              'Private / internal boards (password, domain allowlist, JWT-only)',
              'Automatic Stripe & Dodo server-side MRR enrichment',
              'Unlimited scoped MCP keys, Capture Links & webhooks',
              '365-day Analytics (MRR, URL heatmaps & CTR)',
              'Instant email alerts, daily digests & changelog broadcasts',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="font-mono font-bold text-[#047843]">+</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <Link href={proCtaHref} className="lp-btn-3d lp-btn-primary mt-auto w-full">
            Upgrade to Pro - ${proPrice}/mo &rarr;
          </Link>
        </article>
      </div>
    </div>
  )
}
