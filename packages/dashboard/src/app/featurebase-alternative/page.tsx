import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'
import { PLAN_MATRIX } from '@feedbacks/shared'
import { Button } from '@/components/ui/button'
import { MarketingAcquisitionShell, MarketingFinalCta } from '@/components/marketing-acquisition-shell'
import { publicEnv } from '@/lib/public-env'
import { SITE_ORIGIN } from '@/lib/site'

const authHref = `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/auth`
const proPlan = PLAN_MATRIX.pro
const canonicalPath = '/featurebase-alternative'

export const metadata: Metadata = {
  title: 'Featurebase Alternative - Flat $19/mo, Zero Seat Tax + Bug Telemetry',
  description:
    'Looking for a focused Featurebase alternative? feedbacks.dev gives you a ~20 KB Flight-Recorder bug widget, annotated screenshots, MRR-ranked Signals, 36-tool Remote MCP, JWT SSO, and public boards for $19/mo flat ($15/mo annual).',
  alternates: { canonical: canonicalPath },
  openGraph: {
    type: 'article',
    url: `${SITE_ORIGIN}${canonicalPath}`,
    siteName: 'feedbacks.dev',
    title: 'Featurebase Alternative for Developer-Led SaaS',
    description: 'Stop paying per seat + $0.49 per AI resolution for a support desk you do not need. Flat $19/mo with real bug telemetry.',
  },
}

const ROWS = [
  ['Pricing model', `$${proPlan.monthlyPrice}/mo flat ($${proPlan.yearlyMonthlyPrice}/mo annual) - unlimited voters & feedbacks`, '$29–$99/seat/mo annual + $0.49 per Fibi AI resolution'],
  ['Bug telemetry & console logs', 'Auto-captured console errors, HTTP 504 traces, breadcrumbs & PII-blurred screenshots', 'Support chat & feedback forms only (no dev Flight-Recorder)'],
  ['Private / internal boards', `Included on $${proPlan.monthlyPrice}/mo Pro`, 'Growth / Business tiers'],
  ['End-user JWT SSO', `Included on $${proPlan.monthlyPrice}/mo Pro`, 'Professional tier ($59/seat/mo annual)'],
  ['Remote MCP for coding agents', 'All 36 tools + OAuth 2.1 + Fix Packets on Free & Pro', 'MCP gated on paid Growth tier'],
  ['Migration', '1-click Featurebase CSV importer built in', 'Manual export'],
] as const

export default function FeaturebaseAlternativePage() {
  return (
    <MarketingAcquisitionShell>
      <section className="landing-section landing-section-warm border-b py-16 sm:py-24">
        <div className="mx-auto max-w-5xl px-5 sm:px-6 text-center">
          <p className="text-sm font-semibold text-primary">A Featurebase alternative built for engineering teams</p>
          <h1 className="mt-4 text-[2.5rem] font-semibold leading-[1.03] tracking-[-0.05em] sm:text-[4rem]">
            Keep the feedback loop. Skip the per-seat helpdesk tax.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            Featurebase grew into a full per-seat support desk with metered AI resolution fees. feedbacks.dev stays ruthlessly focused: a lightweight Flight-Recorder widget, MRR-weighted Signals, Remote MCP, public boards, and changelogs at ${proPlan.monthlyPrice}/mo flat.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg"><Link href={authHref}>Start Free <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/pricing">See Full Pricing</Link></Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Independent comparison based on public pricing. feedbacks.dev is not affiliated with Featurebase.</p>
        </div>
      </section>

      <section className="border-b bg-background py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-5 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">Side-by-side comparison</h2>
          <p className="mt-5 font-mono text-[11px] text-muted-foreground sm:hidden">
            Swipe table horizontally to compare all columns &rarr;
          </p>
          <div className="mt-2 overflow-x-auto border border-border bg-card sm:mt-6">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead className="bg-surface-raised font-mono text-xs uppercase">
                <tr>
                  <th className="border-b border-border px-3 py-3 sm:px-4">Decision point</th>
                  <th className="border-b border-border bg-primary/[0.06] px-3 py-3 text-primary sm:px-4">feedbacks.dev</th>
                  <th className="border-b border-border px-3 py-3 sm:px-4">Featurebase</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map(([label, us, them]) => (
                  <tr key={label} className="border-b border-border/30 last:border-0">
                    <td className="px-3 py-3.5 font-medium sm:px-4 sm:py-4">{label}</td>
                    <td className="bg-primary/[0.06] px-3 py-3.5 font-medium sm:px-4 sm:py-4"><Check className="mr-1.5 inline h-4 w-4 text-primary" />{us}</td>
                    <td className="px-3 py-3.5 text-muted-foreground sm:px-4 sm:py-4">{them}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <MarketingFinalCta
        title="Import your Featurebase CSV in 1 click."
        body="Bring over posts, votes, statuses, and voter emails straight into feedbacks.dev and keep every bug report attached to real console & network telemetry."
        secondaryHref="/docs/quickstart"
        secondaryLabel="Read quickstart"
      />
    </MarketingAcquisitionShell>
  )
}
