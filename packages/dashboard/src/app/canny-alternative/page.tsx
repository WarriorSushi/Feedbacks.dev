import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRight,
  Check,
  CircleDollarSign,
  Code2,
  Gauge,
  Image as ImageIcon,
  MousePointerClick,
  Route,
} from 'lucide-react'
import { generateInstallSnippets, PLAN_MATRIX } from '@feedbacks/shared'
import { Button } from '@/components/ui/button'
import { LandingHeroDemo } from '@/components/landing-hero-demo'
import { MarketingAcquisitionShell, MarketingFinalCta } from '@/components/marketing-acquisition-shell'
import { publicEnv } from '@/lib/public-env'
import { SITE_ORIGIN } from '@/lib/site'

const authHref = `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/auth?mode=signup`
const canonicalPath = '/canny-alternative'
const proPlan = PLAN_MATRIX.pro
const installSnippet = generateInstallSnippets({
  projectKey: 'YOUR_PROJECT_KEY',
  appOrigin: publicEnv.NEXT_PUBLIC_APP_ORIGIN,
}).find((snippet) => snippet.label === 'Website')?.code || ''

export const metadata: Metadata = {
  title: 'Canny Alternative for In-Product Feedback',
  description: 'A focused Canny alternative with contextual in-product reports, a ~20 KB gzip widget, no tracked-user pricing, and $19 monthly Pro ($15/mo annual).',
  alternates: { canonical: canonicalPath },
  openGraph: {
    type: 'article',
    url: `${SITE_ORIGIN}${canonicalPath}`,
    title: 'Collect feedback where the problem happens',
    description: 'Compare feedbacks.dev and Canny on Flight-Recorder telemetry, flat $19/mo Pro pricing, 36-tool Remote MCP, and AI Signals.',
    siteName: 'feedbacks.dev',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'feedbacks.dev vs Canny comparison' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Canny Alternative for In-Product Feedback',
    description: 'Flight-Recorder telemetry, flat $19/mo Pro pricing, 36-tool Remote MCP, and unlimited tracked voters.',
    images: ['/opengraph-image'],
  },
}

const advantages = [
  {
    Icon: Route,
    title: 'The report arrives ready to reproduce',
    body: 'Every submission can attach its sanitized page URL (origin and path), viewport, user agent, up to 12 secret-scrubbed console errors/rejections, up to 10 failed HTTP traces, up to 10 navigation/click breadcrumbs, optional Feedbacks.identify() customer MRR, and a user-triggered visible-viewport screenshot.',
    proof: 'Flight-Recorder telemetry + MRR + optional screenshot',
  },
  {
    Icon: CircleDollarSign,
    title: 'More participation does not raise your price',
    body: `feedbacks.dev Pro is $${proPlan.monthlyPrice} per month flat ($${proPlan.yearlyMonthlyPrice}/mo billed annually) with unlimited projects, feedbacks, and tracked voters. The price never rises as more users post, vote, or comment.`,
    proof: `$${proPlan.monthlyPrice}/mo monthly or $${proPlan.yearlyMonthlyPrice}/mo annual`,
  },
  {
    Icon: Gauge,
    title: 'The widget stays deliberately small',
    body: 'The production embed is ~20 KB gzip (20,387 bytes), under a strict CI-enforced 25 KB budget, loads asynchronously, and lazy-loads screenshot capture + Box/Arrow/PII-Blur annotation on demand.',
    proof: '~20 KB gzip (<25 KB CI budget)',
  },
  {
    Icon: Code2,
    title: 'Developer & AI workflows start on Free',
    body: 'REST API v1, all 36 Streamable HTTP Remote MCP tools (OAuth 2.1 + 1 scoped key on Free, unlimited on Pro), AI Signals, 1-click Agent Fix Packets, 1-click Canny Importer, public boards, and What\'s New Product Updates are included on Free.',
    proof: '36 MCP tools + OAuth 2.1 + Canny Importer on Free',
  },
] as const

const comparisonRows = [
  {
    label: 'Pro entry price',
    feedbacks: `$${proPlan.monthlyPrice} month to month, or $${proPlan.yearlyMonthlyPrice}/month billed annually`,
    canny: '$99 month to month, or $79/month billed annually, at 100 tracked users',
  },
  {
    label: 'What makes the price grow',
    feedbacks: 'Not user participation. Pro includes unlimited projects, feedbacks, and tracked voters.',
    canny: 'Tracked-user tiers. Canny says the price automatically increases when a tier is exceeded.',
  },
  {
    label: 'In-product telemetry',
    feedbacks: 'Flight-Recorder widget (~20 KB gzip): console errors, failed HTTP traces, breadcrumbs, annotated/blurred screenshots, and verified JWT/Stripe MRR',
    canny: 'An embedded feedback board for users to post, vote, and comment',
  },
  {
    label: 'AI agents & MCP',
    feedbacks: '36-tool Hosted Remote MCP server (OAuth 2.1 + scoped keys), MRR-ranked AI Signals & 1-click Agent Fix Packets on Free & Pro',
    canny: 'Open API on all plans; MCP connectors are listed with Pro features',
  },
] as const

const articleJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'TechArticle',
      headline: 'feedbacks.dev: a focused Canny alternative for in-product feedback',
      description: metadata.description,
      datePublished: '2026-08-20',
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
        { '@type': 'ListItem', position: 2, name: 'Canny Alternative', item: `${SITE_ORIGIN}${canonicalPath}` },
      ],
    },
  ],
}

export default function CannyAlternativePage() {
  return (
    <MarketingAcquisitionShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd).replace(/</g, '\\u003c') }} />

      <section className="landing-section landing-section-warm overflow-hidden border-b pb-16 pt-14 sm:pb-24 sm:pt-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-6">
          <div className="mx-auto max-w-5xl text-center">
            <p className="text-sm font-semibold text-primary">A Canny alternative for developer-led SaaS</p>
            <h1 className="mt-5 text-[2.75rem] font-semibold leading-[1.02] tracking-[-0.055em] sm:text-[4.25rem]">
              Keep the public board. Drop Canny&apos;s tracked-user tax.
            </h1>
            <p className="mx-auto mt-6 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg">
              feedbacks.dev pairs a ~20 KB Flight-Recorder bug widget (console errors, HTTP traces, screenshots, customer MRR) with public/private voting boards, 36-tool Remote MCP, and 1-click Canny import. Pro is ${proPlan.monthlyPrice}/mo flat (${proPlan.yearlyMonthlyPrice}/mo annual) with unlimited tracked voters.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" className="h-12 w-full gap-2 px-7 sm:w-auto">
                <Link href={authHref}>Import from Canny free <ArrowRight className="h-4 w-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 w-full px-7 sm:w-auto">
                <Link href="#comparison">Compare pricing &amp; telemetry</Link>
              </Button>
            </div>
            <p className="mx-auto mt-5 max-w-2xl text-xs leading-5 text-muted-foreground">Independent comparison based on public product information. feedbacks.dev is not affiliated with, endorsed by, or sponsored by Canny.</p>
          </div>

          <dl className="mx-auto mt-10 grid max-w-5xl grid-cols-2 border-y sm:grid-cols-4">
            {[
              ['$19', 'monthly Pro flat'],
              ['Unlimited', 'tracked voters'],
              ['~20 KB', 'widget gzip size'],
              ['1-Click', 'Canny JSON/CSV import'],
            ].map(([value, label], index) => (
              <div key={label} className={`px-4 py-5 text-center ${index % 2 === 1 ? 'border-l' : ''} ${index > 1 ? 'border-t sm:border-t-0' : ''} ${index > 0 ? 'sm:border-l' : ''}`}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1 text-xl font-semibold tracking-[-0.03em] text-foreground">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="mx-auto mt-12 max-w-5xl shadow-[var(--shadow-float)] sm:mt-16">
            <LandingHeroDemo installSnippet={installSnippet} />
          </div>
        </div>
      </section>

      <section id="advantages" className="landing-section landing-section-ink border-b py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-[0.72fr_1.28fr] lg:gap-20">
            <div>
              <p className="text-sm font-semibold text-primary">Why feedbacks.dev</p>
              <h2 className="mt-4 max-w-md text-3xl font-semibold tracking-[-0.045em] sm:text-5xl">A tighter loop from report to fix.</h2>
            </div>
            <p className="max-w-2xl self-end text-base leading-7 text-muted-foreground sm:text-lg">
              feedbacks.dev is purpose-built for one fast job: collect useful feedback inside your product, keep the technical context attached, and move important reports into the tools where developers already work.
            </p>
          </div>

          <div className="mt-12 border-y sm:mt-16">
            {advantages.map(({ Icon, title, body, proof }, index) => (
              <article key={title} className="grid gap-4 border-b py-7 last:border-0 sm:grid-cols-[56px_minmax(180px,0.65fr)_1.35fr] sm:items-start sm:gap-7 sm:py-9">
                <div className="flex items-center gap-3 sm:block">
                  <span className="text-xs font-semibold text-muted-foreground">0{index + 1}</span>
                  <Icon className="ml-auto h-5 w-5 text-primary sm:ml-0 sm:mt-4" />
                </div>
                <h3 className="max-w-xs text-xl font-semibold leading-7 tracking-[-0.025em]">{title}</h3>
                <div>
                  <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">{body}</p>
                  <p className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-foreground"><Check className="h-4 w-4 text-primary" />{proof}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="comparison" className="landing-section landing-section-mint border-b py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p className="text-sm font-semibold text-primary">The focused comparison</p>
              <h2 className="mt-4 max-w-3xl text-3xl font-semibold tracking-[-0.045em] sm:text-5xl">Four advantages you feel from the first report.</h2>
              <p className="mt-5 max-w-2xl leading-7 text-muted-foreground">Reviewed August 20, 2026 (updated January 2, 2027). We compare only the areas where feedbacks.dev offers a clearer fit for small developer-led teams.</p>
            </div>
            <a href="https://canny.io/pricing" target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-primary hover:underline">Verify Canny pricing</a>
          </div>

          <p className="mt-8 font-mono text-[11px] text-muted-foreground sm:hidden">
            Swipe table horizontally to compare all columns &rarr;
          </p>
          <div className="mt-2 overflow-x-auto border-y bg-card sm:mt-10">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b bg-surface-raised">
                  <th scope="col" className="sticky left-0 z-10 w-[24%] border-r border-border/50 bg-surface-raised px-3 py-3.5 font-semibold sm:static sm:border-r-0 sm:px-4 sm:py-4">Decision point</th>
                  <th scope="col" className="w-[38%] bg-primary/[0.06] px-3 py-3.5 font-semibold text-primary sm:px-4 sm:py-4">feedbacks.dev</th>
                  <th scope="col" className="w-[38%] px-3 py-3.5 font-semibold sm:px-4 sm:py-4">Canny today</th>
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map(({ label, feedbacks, canny }) => (
                  <tr key={label} className="border-b last:border-0">
                    <th scope="row" className="sticky left-0 z-10 border-r border-border/40 bg-card px-3 py-4 align-top font-medium sm:static sm:border-r-0 sm:px-4 sm:py-5">{label}</th>
                    <td className="bg-primary/[0.06] px-3 py-4 align-top font-medium leading-6 text-foreground sm:px-4 sm:py-5"><span className="mr-2 text-primary">✓</span>{feedbacks}</td>
                    <td className="px-3 py-4 align-top leading-6 text-muted-foreground sm:px-4 sm:py-5">{canny}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <div className="border border-border bg-card p-6">
              <p className="font-mono text-[11px] font-bold uppercase text-muted-foreground">When Canny fits better</p>
              <h3 className="mt-1.5 text-lg font-semibold text-foreground">Large enterprise PM orgs using Salesforce &amp; Zendesk</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Canny makes sense if you run a large non-technical product org with enterprise Salesforce account workflows and budget for tracked-user tiers starting at $99-$399+/mo.
              </p>
            </div>
            <div className="border-2 border-foreground bg-card p-6">
              <p className="font-mono text-[11px] font-bold uppercase text-primary">When feedbacks.dev wins</p>
              <h3 className="mt-1.5 text-lg font-semibold text-foreground">Developer-led SaaS &amp; AI-first builders shipping fast</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                feedbacks.dev gives you unlimited tracked voters, console/HTTP 504 bug telemetry, annotated screenshots, Stripe/JWT MRR ranking, and 36 OAuth 2.1 MCP tools at $0 Free or $19/mo flat.
              </p>
            </div>
          </div>

          <div className="mt-10 border border-border bg-card p-6">
            <h3 className="text-xl font-semibold tracking-[-0.03em]">Migrate from Canny in 2 minutes</h3>
            <ol className="mt-4 grid gap-4 sm:grid-cols-3">
              {[
                ['1. Export from Canny', 'Export your boards as JSON or CSV from Canny settings.'],
                ['2. Run 1-click Import', 'Open Feedbacks Inbox -> Import -> Canny JSON/CSV to bring over posts, vote counts, statuses, and voter emails.'],
                ['3. Drop in ~20 KB script', 'Replace the Canny widget with one lightweight tag and connect Claude Code or Cursor over Remote MCP.'],
              ].map(([step, desc]) => (
                <li key={step} className="border border-border/70 bg-surface-soft/50 p-4">
                  <p className="font-mono text-xs font-bold uppercase text-primary">{step}</p>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="landing-section landing-section-sky border-b py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:gap-20">
            <div>
              <MousePointerClick className="h-6 w-6 text-primary" />
              <h2 className="mt-5 text-3xl font-semibold tracking-[-0.045em] sm:text-5xl">One embed. The whole feedback loop.</h2>
            </div>
            <div className="border-y">
              {[
                [ImageIcon, 'Collect', 'A user reports the issue in your product and chooses whether to include a screenshot.'],
                [Route, 'Understand', 'The page and browser context arrive beside the message, ready for triage.'],
                [Code2, 'Route & migrate', 'Import existing Canny JSON/CSV in 1 click and auto-ship signals via GitHub, Linear, Jira Cloud, Slack, or webhooks.'],
                [Check, 'Close the loop', 'Publish Product Updates through the same installed embed when the fix ships.'],
              ].map(([Icon, title, body], index) => {
                const StepIcon = Icon as typeof Check
                return (
                  <div key={String(title)} className="grid gap-3 border-b py-6 last:border-0 sm:grid-cols-[40px_120px_1fr] sm:items-start">
                    <StepIcon className="h-5 w-5 text-primary" />
                    <p className="font-semibold">{index + 1}. {String(title)}</p>
                    <p className="max-w-xl text-sm leading-6 text-muted-foreground">{String(body)}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="border-b py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:gap-20">
            <div>
              <h2 className="text-xl font-semibold">Check every claim</h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">This focused comparison is authored by feedbacks.dev. Product and pricing facts link to current public documentation.</p>
            </div>
            <div className="grid gap-x-8 text-sm sm:grid-cols-2">
              <a className="border-t py-4 font-medium hover:text-primary" href="https://canny.io/pricing" target="_blank" rel="noopener noreferrer">Canny pricing and plan features</a>
              <a className="border-t py-4 font-medium hover:text-primary" href="https://help.canny.io/en/articles/9131812-canny-s-billing-plans" target="_blank" rel="noopener noreferrer">Canny billing and tracked-user tiers</a>
              <a className="border-t py-4 font-medium hover:text-primary" href="https://help.canny.io/en/articles/12310827-what-is-the-sdk" target="_blank" rel="noopener noreferrer">Canny SDK and embedded board</a>
              <a className="border-t py-4 font-medium hover:text-primary" href="https://help.canny.io/en/articles/10479191-does-canny-have-an-open-api" target="_blank" rel="noopener noreferrer">Canny API availability</a>
            </div>
          </div>
        </div>
      </section>

      <MarketingFinalCta title="Start with feedback that is ready to act on." body="Create a free project, paste one lightweight embed, and send a real report from your product. The context will arrive with it." secondaryHref="/feedback-widget" secondaryLabel="Explore the widget" />
    </MarketingAcquisitionShell>
  )
}
