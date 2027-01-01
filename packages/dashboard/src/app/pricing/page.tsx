import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { PLAN_MATRIX } from '@feedbacks/shared'
import { Button } from '@/components/ui/button'
import { MarketingAcquisitionShell, MarketingFinalCta } from '@/components/marketing-acquisition-shell'
import { publicEnv } from '@/lib/public-env'
import { SITE_ORIGIN } from '@/lib/site'

const freePlan = PLAN_MATRIX.free
const proPlan = PLAN_MATRIX.pro
const appOrigin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
const authHref = `${appOrigin}/auth`
const proAuthHref = `${authHref}?redirect=${encodeURIComponent('/billing?intent=pro')}`
const canonicalPath = '/pricing'

export const metadata: Metadata = {
  title: 'Pricing: $0 Free Forever, $19/mo Flat Pro',
  description:
    'Simple flat pricing with unlimited tracked voters on every plan. Free includes 2 projects, 500 feedback items/mo, and 36 MCP tools; Pro is $19/mo flat with unlimited projects, 365-day analytics, and subscriber changelog emails.',
  alternates: { canonical: canonicalPath },
  openGraph: {
    type: 'website',
    url: `${SITE_ORIGIN}${canonicalPath}`,
    siteName: 'feedbacks.dev',
    title: 'feedbacks.dev Pricing: $0 Free Forever, $19/mo Flat Pro',
    description:
      'Unlimited tracked voters on every plan. Start free with 2 projects, 500 feedback items/mo, AI Signals, and 36 Remote MCP tools. Upgrade to Pro for $19/mo flat.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'feedbacks.dev pricing' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'feedbacks.dev Pricing: $0 Free Forever, $19/mo Flat Pro',
    description:
      'Unlimited tracked voters on every plan. $0 Free forever or $19/mo Pro flat.',
    images: ['/opengraph-image'],
  },
}

const COMPARISON_ROWS: Array<{ feature: string; free: string; pro: string }> = [
  { feature: 'Monthly price', free: `$${freePlan.monthlyPrice} forever`, pro: `$${proPlan.monthlyPrice}/mo flat` },
  { feature: 'Projects', free: String(freePlan.projectLimit), pro: 'Unlimited' },
  { feature: 'Monthly feedback', free: String(freePlan.feedbackMonthlyLimit), pro: 'Unlimited' },
  { feature: 'Tracked voters / commenters', free: 'Unlimited', pro: 'Unlimited' },
  { feature: 'Feedback history retention', free: 'Full history', pro: 'Full history' },
  { feature: '<20 KB Flight-Recorder widget + 12 templates', free: 'Included', pro: 'Included' },
  { feature: '36-tool Hosted Remote MCP & REST API v1', free: 'Included', pro: 'Included' },
  { feature: 'Product Analytics & MRR insights', free: '7-day overview', pro: '365-day MRR, URL heatmaps & CTR' },
  { feature: 'Changelog subscriber email broadcasts', free: 'In-app & public board', pro: 'Unlimited subscriber emails' },
  { feature: 'AI Signals & 1-click Agent Fix Packets', free: 'Included', pro: 'Included' },
  { feature: 'Public voting boards & duplicate deflection', free: 'Included', pro: 'Included' },
  { feature: 'Outbound webhook endpoints', free: String(freePlan.webhookEndpointLimit), pro: 'Unlimited' },
  { feature: 'Webhook delivery history logs', free: String(freePlan.webhookDeliveryLogLimit), pro: 'Unlimited' },
  { feature: 'Active What\'s New updates', free: `${freePlan.productUpdateActiveLimit} (7-day analytics)`, pro: 'Unlimited (90-day analytics + scheduling)' },
  { feature: 'Email alerts, digests & voter notifications', free: 'Not included', pro: 'Included' },
  { feature: 'Custom branding (remove attribution badge)', free: 'feedbacks.dev badge shown', pro: 'Included (badge removed)' },
]

const PRICING_FAQ = [
  [
    'Do you charge per tracked user or per seat?',
    'No. Both Free ($0/mo) and Pro ($19/mo flat) include unlimited tracked voters, unlimited commenters, and no annual lock-in.',
  ],
  [
    'Are the 36 Remote MCP tools included on the Free plan?',
    'Yes. Both Free and Pro include the full Streamable HTTP Remote MCP server at https://app.feedbacks.dev/api/mcp with scoped fb_live_ keys, AI Signals, and Agent Fix Packets.',
  ],
  [
    'What happens if I cancel Pro?',
    'Paid access continues through the end of your current billing period. At expiry, your workspace returns to Free limits without deleting any projects or feedback items; projects above the Free allowance are safely frozen until you upgrade again.',
  ],
  [
    'Is there a machine-readable pricing spec for AI agents?',
    'Yes. Read https://www.feedbacks.dev/pricing.md for a plain-Markdown pricing specification generated directly from our plan matrix.',
  ],
] as const

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'SoftwareApplication',
      name: 'feedbacks.dev',
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Web, iOS, Android',
      url: `${SITE_ORIGIN}${canonicalPath}`,
      offers: [
        { '@type': 'Offer', name: 'Free', price: freePlan.monthlyPrice, priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
        { '@type': 'Offer', name: 'Pro', price: proPlan.monthlyPrice, priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
      ],
    },
    {
      '@type': 'FAQPage',
      mainEntity: PRICING_FAQ.map(([name, text]) => ({
        '@type': 'Question',
        name,
        acceptedAnswer: { '@type': 'Answer', text },
      })),
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN },
        { '@type': 'ListItem', position: 2, name: 'Pricing', item: `${SITE_ORIGIN}${canonicalPath}` },
      ],
    },
  ],
}

export default function PricingPage() {
  return (
    <MarketingAcquisitionShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <section className="landing-section landing-section-warm border-b py-16 sm:py-24">
        <div className="mx-auto max-w-5xl px-5 sm:px-6">
          <p className="text-sm font-semibold text-primary">Flat, transparent pricing</p>
          <h1 className="mt-4 max-w-3xl text-[2.5rem] font-semibold leading-[1.02] tracking-[-0.05em] sm:text-[4rem]">
            $0 Free forever. ${proPlan.monthlyPrice}/mo Pro flat.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            Every plan includes unlimited tracked voters, the &lt;20 KB gzip Flight-Recorder widget, 12 Form Studio templates, AI Signals, Agent Fix Packets, and all 36 Hosted Remote MCP tools.
          </p>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <article className="flex flex-col border-[1.5px] border-border bg-card p-6 shadow-[var(--shadow-card)] sm:p-8">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Free forever</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-5xl font-bold tracking-[-0.04em] tabular-nums">${freePlan.monthlyPrice}</span>
                <span className="font-mono text-xs text-muted-foreground">/ month</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">No credit card required. Full core feedback loop for early products.</p>
              <ul className="my-6 space-y-2.5 text-sm text-foreground/85">
                {[
                  `${freePlan.projectLimit} projects and ${freePlan.feedbackMonthlyLimit} feedback items / month`,
                  'Full feedback history & unlimited tracked voters',
                  '36-tool Remote MCP server & REST API v1',
                  `${freePlan.webhookEndpointLimit} active webhook endpoint (${freePlan.webhookDeliveryLogLimit} logs)`,
                  `${freePlan.productUpdateActiveLimit} active What's New updates`,
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span aria-hidden="true" className="font-mono font-bold text-emerald-700 dark:text-live">+</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Button asChild variant="outline" className="mt-auto w-full">
                <Link href={authHref}>Start Free <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
            </article>

            <article className="flex flex-col border-2 border-foreground bg-card p-6 shadow-[var(--shadow-float)] sm:p-8">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#9E2449] dark:text-[#F79BB2]">Pro flat</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-5xl font-bold tracking-[-0.04em] tabular-nums">${proPlan.monthlyPrice}</span>
                <span className="font-mono text-xs text-muted-foreground">/ month flat</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">Predictable month-to-month billing. Never metered by voter count.</p>
              <ul className="my-6 space-y-2.5 text-sm text-foreground/85">
                {[
                  'Unlimited projects, feedback & tracked voters',
                  '365-day Analytics (MRR, URL heatmaps & CTR)',
                  'Changelog subscriber email broadcasts',
                  'Unlimited webhooks & delivery history logs',
                  'Instant email alerts, daily digests & voter notifications',
                  'Custom branding with no attribution badge',
                  "Unlimited What's New updates + scheduling & 90-day analytics",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span aria-hidden="true" className="font-mono font-bold text-emerald-700 dark:text-live">+</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Button asChild className="mt-auto w-full">
                <Link href={proAuthHref}>Upgrade to Pro (${proPlan.monthlyPrice}/mo) <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
            </article>
          </div>
        </div>
      </section>

      <section className="landing-section landing-section-mint border-b py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-5 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">Full plan comparison</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Generated directly from our canonical plan matrix. Also available as plain Markdown at{' '}
            <Link href="/pricing.md" className="font-mono underline hover:text-foreground">/pricing.md</Link>.
          </p>
          <p className="mt-6 font-mono text-[11px] text-muted-foreground sm:hidden">
            Scroll horizontally to compare all features &rarr;
          </p>
          <div className="mt-2 overflow-x-auto border border-border bg-card sm:mt-6">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead className="bg-surface-raised font-mono text-xs uppercase tracking-[0.06em]">
                <tr>
                  <th className="border-b border-border px-4 py-3 font-semibold">Feature</th>
                  <th className="border-b border-border px-4 py-3 font-semibold">Free</th>
                  <th className="border-b border-border px-4 py-3 font-semibold">Pro</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="border-b border-border/30 last:border-0">
                    <td className="px-4 py-3 font-medium text-foreground">{row.feature}</td>
                    <td className="px-4 py-3 text-muted-foreground">{row.free}</td>
                    <td className="px-4 py-3 font-medium text-foreground">{row.pro}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-6 flex flex-wrap gap-4 text-sm font-medium">
            <Link href="/early-access" className="underline hover:text-primary">Early Adopter Programme (up to 12 months Pro)</Link>
            <Link href="/docs/operate/limits" className="underline hover:text-primary">Product limits &amp; quotas</Link>
            <Link href="/feedback-widget" className="underline hover:text-primary">Explore the &lt;20 KB widget</Link>
            <Link href="/canny-alternative" className="underline hover:text-primary">Compare vs Canny</Link>
          </div>
        </div>
      </section>

      <section className="landing-section border-b bg-background py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-5 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">Pricing FAQ</h2>
          <div className="mt-8 divide-y border-y">
            {PRICING_FAQ.map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {q}
                  <span aria-hidden="true" className="text-primary transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <MarketingFinalCta
        title="Start free without a credit card."
        body="Create a project in 30 seconds, paste the <20 KB gzip widget once, and upgrade to $19/mo flat Pro only when you need unlimited scale."
        secondaryHref="/docs/quickstart"
        secondaryLabel="Read quickstart"
      />
    </MarketingAcquisitionShell>
  )
}
