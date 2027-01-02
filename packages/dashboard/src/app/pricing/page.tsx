import type { Metadata } from 'next'
import Link from 'next/link'
import { PLAN_MATRIX } from '@feedbacks/shared'
import { MarketingAcquisitionShell, MarketingFinalCta } from '@/components/marketing-acquisition-shell'
import { LandingCannyCalculator } from '@/components/landing-canny-calculator'
import { PricingCardsToggle } from '@/components/pricing-cards-toggle'
import { publicEnv } from '@/lib/public-env'
import { SITE_ORIGIN } from '@/lib/site'

const freePlan = PLAN_MATRIX.free
const proPlan = PLAN_MATRIX.pro
const appOrigin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
const authHref = `${appOrigin}/auth?mode=signup`
const proAuthHref = `${appOrigin}/auth?mode=signup&redirect=${encodeURIComponent('/billing?intent=pro')}`
const invitesAuthHref = `${appOrigin}/auth?mode=signup&redirect=${encodeURIComponent('/invites')}`
const canonicalPath = '/pricing'

export const metadata: Metadata = {
  title: 'Pricing: $0 Free Forever, $19/mo Flat Pro ($15/mo Annual)',
  description:
    'Simple flat pricing with unlimited tracked voters on every plan. Free includes 2 projects, 500 feedbacks/mo, and 36 MCP tools; Pro is $19/mo flat ($15/mo billed annually) with JWT SSO, private boards, branding removal, Stripe auto-MRR, and unlimited scale.',
  alternates: { canonical: canonicalPath },
  openGraph: {
    type: 'website',
    url: `${SITE_ORIGIN}${canonicalPath}`,
    siteName: 'feedbacks.dev',
    title: 'feedbacks.dev Pricing: $0 Free Forever, $19/mo Flat Pro',
    description:
      'Unlimited tracked voters on every plan. Upgrade to Pro ($19/mo flat or $15/mo annual) for JWT SSO, private boards, branding removal, and Stripe auto-MRR.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'feedbacks.dev pricing' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'feedbacks.dev Pricing: $0 Free Forever, $19/mo Flat Pro',
    description: 'Unlimited tracked voters on every plan. $0 Free forever or $19/mo Pro flat ($15/mo annual).',
    images: ['/opengraph-image'],
  },
}

const COMPARISON_ROWS: Array<{ feature: string; free: string; pro: string }> = [
  { feature: 'Monthly price', free: `$${freePlan.monthlyPrice} forever`, pro: `$${proPlan.monthlyPrice}/mo flat ($${proPlan.yearlyMonthlyPrice}/mo annual)` },
  { feature: 'Projects', free: String(freePlan.projectLimit), pro: 'Unlimited' },
  { feature: 'Monthly feedbacks', free: String(freePlan.feedbackMonthlyLimit), pro: 'Unlimited' },
  { feature: 'Tracked voters / commenters', free: 'Unlimited', pro: 'Unlimited' },
  { feature: 'Flight-Recorder widget + annotated screenshots', free: 'Included (~20 KB gzip)', pro: 'Included (~20 KB gzip)' },
  { feature: '36 Hosted Remote MCP tools (OAuth 2.1 + scoped keys)', free: `${freePlan.mcpKeyLimit} scoped key + OAuth`, pro: 'Unlimited scoped keys + OAuth' },
  { feature: 'Zero-install bug capture links', free: `${freePlan.captureLinkLimit} active links`, pro: 'Unlimited links' },
  { feature: '1-click Switcher Importer (Canny / CSV / GitHub)', free: 'Included', pro: 'Included' },
  { feature: 'Seamless JWT End-User SSO & verified MRR', free: 'Not included', pro: 'Included (HS256)' },
  { feature: 'Private / internal boards (password / domain / JWT)', free: 'Not included', pro: 'Included' },
  { feature: 'Automatic Stripe / Dodo MRR enrichment', free: 'Not included', pro: 'Included (server-side)' },
  { feature: 'Branding removal (hide Powered by badge)', free: 'Badge shown', pro: 'Included' },
  { feature: 'Product Analytics & MRR insights', free: '7-day overview', pro: '365-day MRR, URL heatmaps & CTR' },
  { feature: 'Changelog subscriber email broadcasts', free: 'In-app & public board', pro: 'Unlimited subscriber emails' },
  { feature: 'Outbound webhooks & GitHub/Linear/Jira auto-ship', free: `${freePlan.webhookEndpointLimit} webhook (${freePlan.webhookDeliveryLogLimit} logs)`, pro: 'Unlimited webhooks & logs' },
  { feature: 'Slack /feedbacks capture & email alerts', free: 'Slack capture included', pro: 'Slack + instant email alerts & digests' },
]

const PRICING_FAQ = [
  [
    'Do you charge per tracked user or per seat?',
    'No. Both Free ($0/mo) and Pro ($19/mo flat or $15/mo annual) include unlimited tracked voters and unlimited commenters.',
  ],
  [
    'Are all 36 Remote MCP tools and OAuth 2.1 included on Free?',
    'Yes. Free includes OAuth 2.1 one-command connect plus 1 scoped fb_live_ key per project; Pro unlocks unlimited scoped keys for bots, CI, and teams.',
  ],
  [
    'Who processes billing and how does cancellation work?',
    'Checkout, subscriptions, and tax invoices are processed securely by Dodo Payments. Cancel in 1 click from the billing portal; paid access continues through the end of your current billing period and downgrades never delete projects or feedbacks.',
  ],
  [
    'Can I unlock Pro without paying upfront?',
    'Yes. Join the 100-seat Early Adopter Programme (/early-access) to earn up to 12 months of Pro with monthly product check-ins and 5-year price protection, or invite 5 builders with your personal referral link (/invites) to unlock 1 complimentary month of Pro.',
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
        { '@type': 'Offer', name: 'Pro Monthly', price: proPlan.monthlyPrice, priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
        { '@type': 'Offer', name: 'Pro Annual', price: proPlan.yearlyMonthlyPrice, priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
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

      <section className="landing-section landing-section-warm border-b py-14 sm:py-20">
        <div className="mx-auto max-w-5xl px-5 sm:px-6">
          <p className="text-sm font-semibold text-primary">Flat, transparent pricing</p>
          <h1 className="mt-3 max-w-3xl text-[2.4rem] font-semibold leading-[1.02] tracking-[-0.05em] sm:text-[3.75rem]">
            $0 Free forever. ${proPlan.monthlyPrice}/mo Pro flat.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            Unlimited tracked voters on every plan. Pay $19/mo month-to-month or $15/mo billed annually ($180/yr).
          </p>

          <PricingCardsToggle authHref={authHref} proAuthHrefBase={proAuthHref} />

          {/* Zero-Risk Guarantee Strip */}
          <div className="mt-8 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              'No credit card for Free',
              'Dodo Payments checkout & invoices',
              'Cancel in 1 click · zero data loss',
              'Agent spec at /pricing.md',
            ].map((item) => (
              <div key={item} className="border border-border bg-card px-3.5 py-2.5 text-center font-mono text-[11px] font-medium text-foreground">
                <span className="mr-1.5 font-bold text-emerald-700 dark:text-live">✓</span>
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Embedded Upgraded 2-Slider Calculator */}
      <LandingCannyCalculator authHref={authHref} />

      {/* When to Stay Free vs Upgrade Guide */}
      <section className="border-b bg-background py-14 sm:py-16">
        <div className="mx-auto max-w-5xl px-5 sm:px-6">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="border border-border bg-card p-6">
              <p className="font-mono text-[11px] font-bold uppercase text-muted-foreground">When to stay Free ($0)</p>
              <h2 className="mt-1.5 text-xl font-semibold text-foreground">Indie MVPs, launches &amp; side projects</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Stay on Free as long as you need up to 2 projects, 500 feedbacks/month, 3 capture links, and 1 scoped MCP key (plus unlimited OAuth coding-agent connections).
              </p>
            </div>
            <div className="border-2 border-foreground bg-card p-6">
              <p className="font-mono text-[11px] font-bold uppercase text-[#9E2449] dark:text-[#F79BB2]">When to upgrade to Pro ($19/mo)</p>
              <h2 className="mt-1.5 text-xl font-semibold text-foreground">Production SaaS &amp; B2B teams</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Upgrade when you want seamless JWT board SSO, private/internal boards, Stripe/Dodo auto-MRR, zero badge branding, email alerts, and unlimited scale.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div className="flex flex-col justify-between border border-border bg-surface-raised/60 p-6">
              <div>
                <p className="font-mono text-[11px] font-bold uppercase text-lapis">Earn Pro for $0 · 100 seats</p>
                <h3 className="mt-1.5 text-lg font-semibold text-foreground">Early Adopter Programme (up to 12 months Pro)</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Complete guided onboarding to claim a seat, share one monthly product check-in to extend Pro up to 12 months, and lock in your Pro list price for 5 years.
                </p>
              </div>
              <Link href="/early-access" className="mt-4 inline-flex w-fit items-center font-mono text-xs font-semibold text-lapis hover:underline">
                Check open seats &rarr;
              </Link>
            </div>
            <div className="flex flex-col justify-between border border-border bg-surface-raised/60 p-6">
              <div>
                <p className="font-mono text-[11px] font-bold uppercase text-[#046C3A] dark:text-live">Earn Pro for $0 · Referral loop</p>
                <h3 className="mt-1.5 text-lg font-semibold text-foreground">Invite 5 builders, unlock 1 month of Pro</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Every workspace gets a personal 5-slot invite link. When five new builders verify their email and activate a project, 1 complimentary month of Pro unlocks automatically.
                </p>
              </div>
              <Link href={invitesAuthHref} className="mt-4 inline-flex w-fit items-center font-mono text-xs font-semibold text-foreground hover:text-lapis hover:underline">
                Get your personal invite link &rarr;
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section landing-section-mint border-b py-14 sm:py-20">
        <div className="mx-auto max-w-5xl px-5 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">Full plan comparison</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Generated from our canonical plan matrix. Also available as plain Markdown at{' '}
            <Link href="/pricing.md" className="font-mono underline hover:text-foreground">/pricing.md</Link>.
          </p>
          <p className="mt-5 font-mono text-[11px] text-muted-foreground sm:hidden">
            Swipe table horizontally to compare Free &amp; Pro &rarr;
          </p>
          <div className="mt-2 overflow-x-auto border border-border bg-card sm:mt-6">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead className="bg-surface-raised font-mono text-xs uppercase tracking-[0.06em]">
                <tr>
                  <th scope="col" className="sticky left-0 z-10 border-b border-r border-border/60 bg-surface-raised px-3 py-3 font-semibold sm:static sm:border-r-0 sm:px-4">Feature</th>
                  <th scope="col" className="border-b border-border px-3 py-3 font-semibold sm:px-4">Free</th>
                  <th scope="col" className="border-b border-border px-3 py-3 font-semibold sm:px-4">Pro</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="border-b border-border/30 last:border-0">
                    <th scope="row" className="sticky left-0 z-10 border-r border-border/40 bg-card px-3 py-3 font-medium text-foreground sm:static sm:border-r-0 sm:px-4">{row.feature}</th>
                    <td className="px-3 py-3 text-muted-foreground sm:px-4">{row.free}</td>
                    <td className="px-3 py-3 font-medium text-foreground sm:px-4">{row.pro}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-6 flex flex-wrap gap-5 text-sm font-medium">
            <Link href="/canny-alternative" className="underline hover:text-primary">Compare vs Canny</Link>
            <Link href="/featurebase-alternative" className="underline hover:text-primary">Compare vs Featurebase</Link>
            <Link href="/userjot-alternative" className="underline hover:text-primary">Compare vs UserJot</Link>
            <Link href="/docs/operate/limits" className="underline hover:text-primary">Product limits &amp; quotas</Link>
          </div>
        </div>
      </section>

      <section className="landing-section border-b bg-background py-14 sm:py-20">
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
        body="Create a project in 30 seconds, paste the lightweight widget once, and upgrade to $19/mo flat Pro ($15/mo annual) only when you need JWT SSO, private boards, branding removal, or unlimited scale."
        secondaryHref="/docs/quickstart"
        secondaryLabel="Read quickstart"
      />
    </MarketingAcquisitionShell>
  )
}
