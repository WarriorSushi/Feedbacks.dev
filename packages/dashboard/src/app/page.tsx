import Link from 'next/link'
import type { Metadata } from 'next'
import { Github } from 'lucide-react'
import { PLAN_MATRIX, generateInstallSnippets } from '@feedbacks/shared'
import { AuthenticatedRedirect } from './authenticated-redirect'
import { BrandWordmark } from '@/components/brand-wordmark'
import { LandingMobileMenu } from '@/components/landing-mobile-menu'
import { LandingScrollHeader } from '@/components/landing-scroll-header'
import { LandingYcHero } from '@/components/landing-yc-hero'
import { LandingPoweredByBanner } from '@/components/landing-powered-by-banner'
import { LandingFeaturesInstall } from '@/components/landing-features-install'
import { LandingCannyCalculator } from '@/components/landing-canny-calculator'
import { PrivacyChoicesButton } from '@/components/privacy-choices-button'
import { ThemeToggle } from '@/components/theme-toggle'
import { publicEnv } from '@/lib/public-env'
import { SITE_ORIGIN } from '@/lib/site'

const appOrigin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
const authHref = `${appOrigin}/auth`
const proAuthHref = `${authHref}?redirect=${encodeURIComponent('/billing?intent=pro')}`

const installSnippet =
  generateInstallSnippets({ projectKey: 'fb_pub_your_project_key', appOrigin }).find(
    (snippet) => snippet.label === 'Website',
  )?.code || ''

const freePlan = PLAN_MATRIX.free
const proPlan = PLAN_MATRIX.pro

export const metadata: Metadata = {
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: SITE_ORIGIN,
    siteName: 'feedbacks.dev',
    title: 'feedbacks.dev | Agent-native feedbacks engine & Remote MCP',
    description:
      'Capture bugs with console & network telemetry in a <20 KB widget, rank signals by customer MRR, connect chatbots & coding agents over Remote MCP, and pay $19/mo flat with unlimited tracked users.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'feedbacks.dev | Agent-native feedbacks engine & Remote MCP',
    description:
      'Flight-recorder widget + MRR-ranked signals + Hosted Remote MCP for Claude Code, ChatGPT, Antigravity, Cursor & support bots. Flat $19/mo.',
  },
}

const FAQ_ITEMS = [
  [
    'How do chatbots and AI coding agents connect over MCP?',
    'Generate a named, scoped key in your project Remote MCP Hub and point any MCP client to https://app.feedbacks.dev/api/mcp with Authorization: Bearer fb_live_.... All 36 Streamable HTTP MCP tools work with zero local npm package required.',
  ],
  [
    'Will the Flight-Recorder widget slow down my app or leak secrets?',
    'No. The widget stays under a CI-enforced 20 KB gzip budget, loads asynchronously, strips query strings, JWTs, and JSON tokens from captured errors/requests, and never exposes private keys in browser code.',
  ],
  [
    'Why is pricing flat instead of per tracked user?',
    'Legacy boards meter every user who votes or comments, raising your bill as adoption grows. Flat pricing ($0 Free / $19 Pro) lets unlimited tracked voters participate without surprise invoices.',
  ],
  [
    'Can we keep GitHub Issues and Linear in sync?',
    'Yes. Connect per-project GitHub Issues or Linear closed-loop webhooks to mark linked signals Shipped and draft What\'s New notes automatically, or query items directly via REST API v1 and the 36 Remote MCP tools.',
  ],
] as const

const landingGraphJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_ORIGIN}/#organization`,
      name: 'feedbacks.dev',
      url: SITE_ORIGIN,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_ORIGIN}/new_logo_feedbacks.dev.png`,
        width: 512,
        height: 512,
      },
      sameAs: ['https://github.com/WarriorSushi/Feedbacks.dev'],
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_ORIGIN}/#website`,
      name: 'feedbacks.dev',
      url: SITE_ORIGIN,
      publisher: { '@id': `${SITE_ORIGIN}/#organization` },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${SITE_ORIGIN}/#software`,
      name: 'feedbacks.dev',
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Web, iOS, Android',
      url: SITE_ORIGIN,
      publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      description:
        'Agent-native feedback widget (<20 KB gzip) with Flight-Recorder telemetry, 8 surface styles, 12 Form Studio templates, MRR-weighted AI Signals, Notion-style public voting boards, changelogs, and a 36-tool Hosted Remote MCP server.',
      offers: [
        { '@type': 'Offer', name: 'Free', price: freePlan.monthlyPrice, priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
        { '@type': 'Offer', name: 'Pro', price: proPlan.monthlyPrice, priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
      ],
      featureList: [
        '<20 KB gzip Flight-Recorder feedbacks widget (CI-enforced byte budget)',
        '12 Form Studio templates, 8 style presets, 7 button styles, and up to 3 custom fields',
        '36-tool Hosted Remote Streamable HTTP MCP server with scoped fb_live_ keys',
        'MRR-weighted AI signal clustering & live duplicate deflection',
        '1-click Agent Fix Packets for Claude Code, ChatGPT, Antigravity, Cursor & Codex',
        'Public voting boards & in-app What\'s New changelog from one script',
        'Zero-dependency Mobile SDK helpers for React Native, Flutter, SwiftUI & Jetpack Compose',
        'GitHub Issues & Linear closed-loop webhooks plus Slack, Discord & signed webhooks',
      ],
    },
    {
      '@type': 'FAQPage',
      '@id': `${SITE_ORIGIN}/#faq`,
      mainEntity: FAQ_ITEMS.map(([name, text]) => ({
        '@type': 'Question',
        name,
        acceptedAnswer: { '@type': 'Answer', text },
      })),
    },
  ],
}

export default async function LandingPage({
  searchParams,
}: {
  searchParams?: Promise<{ utm_source?: string; utm_medium?: string; utm_campaign?: string }>
}) {
  const params = await searchParams
  const initialUtm = {
    source: typeof params?.utm_source === 'string' ? params.utm_source : undefined,
    medium: typeof params?.utm_medium === 'string' ? params.utm_medium : undefined,
    campaign: typeof params?.utm_campaign === 'string' ? params.utm_campaign : undefined,
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2.5 focus:font-mono focus:text-xs focus:font-semibold focus:text-foreground focus:shadow-[var(--shadow-float)]"
      >
        Skip to main content
      </a>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(landingGraphJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      {/* Pinned Editorial Block Navbar (includes sticky signed-in session bar when authenticated) */}
      <LandingScrollHeader>
        <AuthenticatedRedirect appOrigin={appOrigin} />
        <div className="flex h-[52px] w-full items-center justify-between gap-3 px-4 sm:px-8">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center text-[15px] font-bold tracking-[-0.03em] transition-opacity hover:opacity-85"
            aria-label="feedbacks.dev home"
          >
            <BrandWordmark pinkBrand className="text-[15px]" markClassName="h-6 w-6" priority />
          </Link>

          <nav className="hidden items-center gap-5 lg:flex" aria-label="Main navigation">
            <Link href="#features" className="text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline">
              Features
            </Link>
            <Link href="#capabilities" className="text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline">
              Capabilities
            </Link>
            <Link href="#install" className="text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline">
              Remote MCP
            </Link>
            <Link href="#pricing-calculator" className="text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline">
              Calculator
            </Link>
            <Link href="#pricing" className="text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline">
              Pricing
            </Link>
            <Link href="/docs" prefetch={false} className="text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline">
              Docs
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle landing />
            <LandingMobileMenu />
            <Link
              href={authHref}
              className="lp-btn-3d lp-btn-sm lp-btn-primary hidden sm:inline-flex"
            >
              Start Free
            </Link>
          </div>
        </div>
      </LandingScrollHeader>

      <main id="main-content">
        <LandingPoweredByBanner authHref={authHref} initialUtm={initialUtm} />

        {/* Textured 2-Column A3 Hero + Off-White Outcome Ticker + Flamingo Velocity-Clamped Scroll Flowchart */}
        <LandingYcHero authHref={authHref} />

        {/* 4-Tab Capabilities Stage + 6-Card Moats & Security Grid + Install & Remote MCP Setup */}
        <LandingFeaturesInstall appOrigin={appOrigin} htmlSnippet={installSnippet} />

        {/* Flat-Rate Calculator with Gentle Jitter Pro Bar + Us vs Legacy Matrix */}
        <LandingCannyCalculator authHref={authHref} />

        {/* Transparent Flat Pricing */}
        <section id="pricing" className="border-b-[1.5px] border-border bg-[#F1F0E9] px-4 py-14 dark:bg-surface-canvas sm:px-8 sm:py-20">
          <div className="mx-auto max-w-[1080px]">
            <h2 className="font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
              Unlimited tracked users on every plan.
            </h2>
            <p className="mt-3 max-w-[660px] text-[15px] leading-relaxed text-muted-foreground">
              Start free with no card and no trial timer. Upgrade only when you outgrow {freePlan.projectLimit} projects or {freePlan.feedbackMonthlyLimit} monthly submissions.
            </p>

            <div className="mt-8 grid gap-6 md:grid-cols-2">
              <article className="flex flex-col border-[1.5px] border-border bg-card p-6 shadow-[0_14px_36px_-14px_rgba(26,26,26,0.16)] dark:shadow-[0_18px_42px_-14px_rgba(0,0,0,0.65)] sm:p-7">
                <strong className="font-mono text-xs uppercase text-muted-foreground">FREE FOREVER</strong>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-display text-5xl font-bold tracking-[-0.04em]">${freePlan.monthlyPrice}</span>
                  <span className="font-mono text-[13px] text-muted-foreground">/ month forever</span>
                </div>
                <p className="mt-1.5 text-[13.5px] text-muted-foreground">
                  Full loop for side projects, launches, and early-stage startups.
                </p>
                <ul className="my-6 grid gap-2.5 text-[13.5px] text-muted-foreground">
                  {[
                    `${freePlan.projectLimit} projects`,
                    `${freePlan.feedbackMonthlyLimit} feedbacks / month`,
                    'Full feedbacks history',
                    'Unlimited tracked voters',
                    '<20 KB gzip Flight-Recorder widget + 12 templates',
                    '36-tool Hosted Remote MCP + scoped keys',
                    'AI Signals, Agent Fix Packets & public board',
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
                <strong className="font-mono text-xs uppercase text-[#9E2449] dark:text-[#F79BB2]">PRO FLAT</strong>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-display text-5xl font-bold tracking-[-0.04em]">${proPlan.monthlyPrice}</span>
                  <span className="font-mono text-[13px] text-muted-foreground">/ month flat</span>
                </div>
                <p className="mt-1.5 text-[13.5px] text-muted-foreground">
                  For growing SaaS products replacing $399+/mo legacy boards.
                </p>
                <ul className="my-6 grid gap-2.5 text-[13.5px] text-muted-foreground">
                  {[
                    'Unlimited projects, feedbacks & tracked voters',
                    '365-day Analytics (MRR, URL heatmaps & CTR)',
                    'Changelog subscriber email broadcasts',
                    'Unlimited webhooks & delivery logs',
                    'Instant email alerts, daily digests & voter notifications',
                    'Custom branding & zero attribution badge',
                    "Unlimited What's New updates + scheduling & 90-day stats",
                    'Everything in Free (36 MCP tools, Signals & Fix Packets)',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="font-mono font-bold text-[#047843]">+</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <Link href={proAuthHref} className="lp-btn-3d lp-btn-primary mt-auto w-full">
                  Upgrade to Pro - ${proPlan.monthlyPrice}/mo &rarr;
                </Link>
              </article>
            </div>
          </div>
        </section>

        {/* Developer FAQ */}
        <section id="faq" className="border-b-[1.5px] border-border bg-background px-4 py-14 sm:px-8 sm:py-20">
          <div className="mx-auto max-w-[860px]">
            <h2 className="font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
              Developer FAQ
            </h2>
            <div className="mt-7 divide-y divide-border/15 border-[1.5px] border-border bg-card">
              {FAQ_ITEMS.map(([q, a]) => (
                <details key={q} className="group px-5 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[14.5px] font-semibold text-foreground">
                    <span>{q}</span>
                    <span className="inline-block shrink-0 font-mono text-base font-bold transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final Flamingo CTA */}
        <section className="v3-flamingo-desktop border-b-[1.5px] border-[#1A1A1A] px-4 py-16 text-center text-[#1A1A1A] sm:px-8 sm:py-22">
          <h2 className="mx-auto max-w-[740px] font-display text-[clamp(2rem,4.5vw,3.5rem)] font-bold leading-[0.98] tracking-[-0.045em] text-[#1A1A1A]">
            Ship what your paying users actually ask for.
          </h2>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link href={authHref} className="lp-btn-3d lp-btn-primary">
              Create Free Project &rarr;
            </Link>
            <Link href="/boards" className="lp-btn-3d">
              Browse Public Boards
            </Link>
          </div>
        </section>
      </main>

      <footer className="bg-card px-4 py-7 sm:px-8">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-x-6 gap-y-4 font-mono text-[11.5px] text-muted-foreground">
          <div className="flex flex-wrap items-center gap-4">
            <BrandWordmark className="text-[13.5px] text-foreground" markClassName="h-5 w-5" />
            <span>&copy; {new Date().getFullYear()} feedbacks.dev</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/pricing" className="hover:text-foreground hover:underline">
              Pricing
            </Link>
            <Link href="/feedback-widget" className="hover:text-foreground hover:underline">
              Feedbacks Widget
            </Link>
            <Link href="/feedback-widget/nextjs" className="hover:text-foreground hover:underline">
              Next.js Guide
            </Link>
            <Link href="/docs" className="hover:text-foreground hover:underline">
              Docs
            </Link>
            <Link href="/docs/api/mcp" className="hover:text-foreground hover:underline">
              Remote MCP
            </Link>
            <Link href="/boards" className="hover:text-foreground hover:underline">
              Public Boards
            </Link>
            <Link href="/early-access" className="hover:text-foreground hover:underline">
              Join the Early Adopter Programme
            </Link>
            <Link href="/llms.txt" className="hover:text-foreground hover:underline">
              llms.txt
            </Link>
            <Link href="/privacy" className="hover:text-foreground hover:underline">
              Privacy
            </Link>
            <PrivacyChoicesButton />
            <Link href="/terms" className="hover:text-foreground hover:underline">
              Terms
            </Link>
            <a
              href="https://github.com/WarriorSushi/Feedbacks.dev"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-foreground hover:underline"
            >
              <Github className="h-3.5 w-3.5" />
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
