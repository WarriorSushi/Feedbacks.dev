import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'
import { PLAN_MATRIX } from '@feedbacks/shared'
import { Button } from '@/components/ui/button'
import { MarketingAcquisitionShell, MarketingFinalCta } from '@/components/marketing-acquisition-shell'
import { publicEnv } from '@/lib/public-env'
import { SITE_ORIGIN } from '@/lib/site'

const authHref = `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/auth?mode=signup`
const proPlan = PLAN_MATRIX.pro
const canonicalPath = '/featurebase-alternative'

export const metadata: Metadata = {
  title: 'Featurebase Alternative - Flat $19/mo, Zero Seat Tax + Bug Telemetry',
  description:
    'Looking for a focused Featurebase alternative? feedbacks.dev gives you a ~20 KB gzip Flight-Recorder bug widget, annotated screenshots, MRR-ranked Signals, 36-tool Remote MCP, JWT SSO, and public boards for $19/mo flat ($15/mo annual).',
  alternates: { canonical: canonicalPath },
  openGraph: {
    type: 'article',
    url: `${SITE_ORIGIN}${canonicalPath}`,
    siteName: 'feedbacks.dev',
    title: 'Featurebase Alternative for Developer-Led SaaS',
    description:
      'Stop paying per seat + $0.49 per AI resolution for a support desk you do not need. Flat $19/mo ($15/mo annual) with real Flight-Recorder bug telemetry.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'feedbacks.dev vs Featurebase comparison' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Featurebase Alternative - Flat $19/mo, Zero Seat Tax + Bug Telemetry',
    description:
      '~20 KB Flight-Recorder bug widget, MRR-ranked Signals, 36-tool OAuth 2.1 Remote MCP, JWT SSO & private boards for $19/mo flat.',
    images: ['/opengraph-image'],
  },
}

const ROWS = [
  ['Pricing model', `$${proPlan.monthlyPrice}/mo flat ($${proPlan.yearlyMonthlyPrice}/mo annual) - unlimited voters & feedbacks`, '$29-$99/seat/mo annual + $0.49 per Fibi AI resolution'],
  ['Bug telemetry & console logs', 'Auto-captured console errors, HTTP 504 traces, breadcrumbs & PII-blurred screenshots', 'Support chat & feedback forms only (no dev Flight-Recorder)'],
  ['Private / internal boards', `Included on $${proPlan.monthlyPrice}/mo Pro (password, domain allowlist, JWT-only)`, 'Growth / Business tiers'],
  ['End-user JWT SSO', `Included on $${proPlan.monthlyPrice}/mo Pro (HS256 + verified MRR)`, 'Professional tier ($59/seat/mo annual)'],
  ['Remote MCP for coding agents', 'All 36 tools + OAuth 2.1 + Fix Packets on Free & Pro', 'MCP gated on paid Growth tier'],
  ['Migration', '1-click Featurebase CSV importer built in', 'Manual export'],
] as const

const articleJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'TechArticle',
      headline: 'feedbacks.dev vs Featurebase: flat $19/mo feedback & Flight-Recorder telemetry without per-seat helpdesk pricing',
      description: metadata.description,
      datePublished: '2026-12-20',
      dateModified: '2027-01-02',
      author: { '@type': 'Organization', name: 'feedbacks.dev', url: SITE_ORIGIN },
      publisher: {
        '@type': 'Organization',
        name: 'feedbacks.dev',
        url: SITE_ORIGIN,
        logo: { '@type': 'ImageObject', url: `${SITE_ORIGIN}/new_logo_feedbacks.dev.png`, width: 512, height: 512 },
      },
      mainEntityOfPage: `${SITE_ORIGIN}${canonicalPath}`,
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN },
        { '@type': 'ListItem', position: 2, name: 'Featurebase Alternative', item: `${SITE_ORIGIN}${canonicalPath}` },
      ],
    },
  ],
}

export default function FeaturebaseAlternativePage() {
  return (
    <MarketingAcquisitionShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd).replace(/</g, '\\u003c') }}
      />

      <section className="landing-section landing-section-warm border-b py-16 sm:py-24">
        <div className="mx-auto max-w-5xl px-5 text-center sm:px-6">
          <p className="text-sm font-semibold text-primary">A Featurebase alternative built for engineering teams</p>
          <h1 className="mt-4 text-[2.5rem] font-semibold leading-[1.03] tracking-[-0.05em] sm:text-[4rem]">
            Keep the feedback loop. Skip the per-seat helpdesk tax.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            Featurebase grew into a full per-seat support desk with metered AI resolution fees. feedbacks.dev stays ruthlessly focused: a ~20 KB Flight-Recorder widget, MRR-weighted Signals, 36-tool Remote MCP, public/private boards, and changelogs at ${proPlan.monthlyPrice}/mo flat (${proPlan.yearlyMonthlyPrice}/mo annual).
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg"><Link href={authHref}>Start Free <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/pricing">See Full Pricing</Link></Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Reviewed January 2, 2027 against public pricing (<a href="https://www.featurebase.app/pricing" target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">featurebase.app/pricing</a>). feedbacks.dev is independent and not affiliated with Featurebase.
          </p>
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
                  <th scope="col" className="sticky left-0 z-10 border-b border-r border-border/50 bg-surface-raised px-3 py-3 sm:static sm:border-r-0 sm:px-4">Decision point</th>
                  <th scope="col" className="border-b border-border bg-primary/[0.06] px-3 py-3 text-primary sm:px-4">feedbacks.dev</th>
                  <th scope="col" className="border-b border-border px-3 py-3 sm:px-4">Featurebase</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map(([label, us, them]) => (
                  <tr key={label} className="border-b border-border/30 last:border-0">
                    <th scope="row" className="sticky left-0 z-10 border-r border-border/40 bg-card px-3 py-3.5 font-medium sm:static sm:border-r-0 sm:px-4 sm:py-4">{label}</th>
                    <td className="bg-primary/[0.06] px-3 py-3.5 font-medium sm:px-4 sm:py-4"><Check className="mr-1.5 inline h-4 w-4 text-primary" />{us}</td>
                    <td className="px-3 py-3.5 text-muted-foreground sm:px-4 sm:py-4">{them}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="landing-section landing-section-mint border-b py-14 sm:py-18">
        <div className="mx-auto grid max-w-5xl gap-5 px-5 sm:px-6 md:grid-cols-2">
          <div className="border border-border bg-card p-6">
            <p className="font-mono text-[11px] font-bold uppercase text-muted-foreground">When Featurebase fits better</p>
            <h2 className="mt-1.5 text-lg font-semibold text-foreground">You want a unified live-chat support desk &amp; knowledge base</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Choose Featurebase if you want to replace Intercom or Zendesk with a per-seat customer support inbox, live chat widget, help center articles, and metered AI support ticket resolutions.
            </p>
          </div>
          <div className="border-2 border-foreground bg-card p-6">
            <p className="font-mono text-[11px] font-bold uppercase text-primary">When feedbacks.dev fits better</p>
            <h2 className="mt-1.5 text-lg font-semibold text-foreground">You ship code with AI agents and want reproducible bug &amp; MRR signals</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Choose feedbacks.dev if your engineers want console errors, HTTP 504 traces, annotated screenshots, Stripe/JWT-verified MRR ranking, and 36 OAuth 2.1 Remote MCP tools for one flat $19/mo workspace rate.
            </p>
          </div>
        </div>
      </section>

      <section className="border-b bg-background py-14 sm:py-18">
        <div className="mx-auto max-w-5xl px-5 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-[-0.03em]">Switch from Featurebase in 2 minutes</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              ['1. Export your CSV', 'Export your posts and votes CSV from Featurebase settings.'],
              ['2. Run 1-click Import', 'Open Feedbacks Inbox -> Import -> Featurebase CSV to preserve titles, vote counts, statuses, and voter emails.'],
              ['3. Connect widget & MCP', 'Drop the ~20 KB script into your root layout and run claude mcp add --transport http feedbacks https://app.feedbacks.dev/api/mcp.'],
            ].map(([step, desc]) => (
              <li key={step} className="border border-border bg-card p-5">
                <p className="font-mono text-xs font-bold uppercase text-primary">{step}</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{desc}</p>
              </li>
            ))}
          </ol>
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
