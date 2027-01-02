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
const canonicalPath = '/userjot-alternative'

export const metadata: Metadata = {
  title: 'UserJot Alternative - Flight-Recorder Telemetry + $19/mo White-Label & SSO',
  description:
    'Compare feedbacks.dev vs UserJot. Both offer flat pricing and MCP, but only feedbacks.dev attaches console errors, failed HTTP traces, annotated screenshots, and verified MRR, plus branding removal, webhooks, and JWT SSO at $19/mo instead of $99-$119/mo.',
  alternates: { canonical: canonicalPath },
  openGraph: {
    type: 'article',
    url: `${SITE_ORIGIN}${canonicalPath}`,
    siteName: 'feedbacks.dev',
    title: 'UserJot vs feedbacks.dev',
    description:
      'Flight-Recorder bug telemetry + MRR Signals + branding removal, webhooks & JWT SSO for $19/mo flat ($15/mo annual).',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'feedbacks.dev vs UserJot comparison' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'UserJot Alternative - Flight-Recorder Telemetry + $19/mo White-Label & SSO',
    description:
      'Stack traces, HTTP 504 telemetry, Stripe/JWT MRR Signals, webhooks, branding removal & SSO for $19/mo flat.',
    images: ['/opengraph-image'],
  },
}

const ROWS = [
  ['Entry paid tier (branding removal + SSO + webhooks)', `$${proPlan.monthlyPrice}/mo flat ($${proPlan.yearlyMonthlyPrice}/mo annual) - ALL included`, 'Pro tier: $99/mo annual ($119/mo monthly)'],
  ['Flight-Recorder bug telemetry', 'Console errors, HTTP 504 traces, breadcrumbs & PII-blurred screenshots', 'Not included (board & chat prose only)'],
  ['MRR-weighted AI Signals', 'Stripe/Dodo auto-MRR + JWT-verified revenue ranking', 'No MRR revenue signal ranking'],
  ['Outbound webhooks', 'Included on Free (unlimited on $19 Pro)', 'Gated at $99-$119/mo Pro'],
  ['Private / internal boards', `Included on $${proPlan.monthlyPrice}/mo Pro (password, domain allowlist, JWT-only)`, 'Starter ($32-$39/mo)'],
  ['Remote MCP for coding agents', '36 tools + OAuth 2.1 + executable Agent Fix Packets (Free & Pro)', '109 tools (no Flight-Recorder telemetry payloads)'],
  ['Zero-install Capture Links', '3 free / unlimited Pro (/report/<token>)', 'Not included'],
] as const

const articleJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'TechArticle',
      headline: 'feedbacks.dev vs UserJot: Flight-Recorder telemetry, MRR Signals, and $19/mo white-label + JWT SSO',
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
        { '@type': 'ListItem', position: 2, name: 'UserJot Alternative', item: `${SITE_ORIGIN}${canonicalPath}` },
      ],
    },
  ],
}

export default function UserJotAlternativePage() {
  return (
    <MarketingAcquisitionShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd).replace(/</g, '\\u003c') }}
      />

      <section className="landing-section landing-section-warm border-b py-16 sm:py-24">
        <div className="mx-auto max-w-5xl px-5 text-center sm:px-6">
          <p className="text-sm font-semibold text-primary">A UserJot alternative built for real debugging</p>
          <h1 className="mt-4 text-[2.5rem] font-semibold leading-[1.03] tracking-[-0.05em] sm:text-[4rem]">
            Both have flat pricing and MCP. Only one sends your agent the stack trace.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            UserJot is great for simple voting boards, but locks branding removal, webhooks, and JWT SSO behind $99-$119/mo and lacks Flight-Recorder telemetry. feedbacks.dev includes every single one at ${proPlan.monthlyPrice}/mo flat (${proPlan.yearlyMonthlyPrice}/mo annual).
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg"><Link href={authHref}>Start Free <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/pricing">See Full Pricing</Link></Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Reviewed January 2, 2027 against public pricing (<a href="https://userjot.com/pricing" target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">userjot.com/pricing</a>). feedbacks.dev is independent and not affiliated with UserJot.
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
                  <th scope="col" className="border-b border-border px-3 py-3 sm:px-4">UserJot</th>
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
            <p className="font-mono text-[11px] font-bold uppercase text-muted-foreground">When UserJot fits</p>
            <h2 className="mt-1.5 text-lg font-semibold text-foreground">You only want a standalone feature-voting board</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              UserJot works well if you only collect text feature ideas on a hosted board and do not need console/network bug telemetry, revenue-weighted MRR signals, or sub-$20 white-label &amp; JWT SSO.
            </p>
          </div>
          <div className="border-2 border-foreground bg-card p-6">
            <p className="font-mono text-[11px] font-bold uppercase text-primary">When feedbacks.dev wins</p>
            <h2 className="mt-1.5 text-lg font-semibold text-foreground">You want stack traces, verified MRR &amp; Pro branding/SSO at $19/mo</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              feedbacks.dev pairs voting boards with an in-app ~20 KB Flight-Recorder widget, Zero-Install Capture Links, Stripe/Dodo auto-MRR, webhooks on Free, and white-label + JWT SSO + Private Boards for $19/mo flat ($15/mo annual).
            </p>
          </div>
        </div>
      </section>

      <section className="border-b bg-background py-14 sm:py-18">
        <div className="mx-auto max-w-5xl px-5 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-[-0.03em]">Move over in 3 quick steps</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              ['1. Import CSV in 1 click', 'Open Feedbacks Inbox -> Import -> Generic CSV to bring over existing posts, vote counts, statuses, and voter emails.'],
              ['2. Paste ~20 KB widget', 'Install one script tag in your app shell to start capturing console errors, HTTP 504s, and annotated screenshots.'],
              ['3. Connect coding agent', 'Run claude mcp add --transport http feedbacks https://app.feedbacks.dev/api/mcp and pull your first Agent Fix Packet.'],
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
        title="Upgrade to real Flight-Recorder telemetry at $19/mo flat."
        body="Bring your existing CSV export over in 1 click and hand your coding agents stack traces, HTTP 504s, and verified MRR instead of vague prose."
        secondaryHref="/docs/api/mcp"
        secondaryLabel="Inspect MCP docs"
      />
    </MarketingAcquisitionShell>
  )
}
