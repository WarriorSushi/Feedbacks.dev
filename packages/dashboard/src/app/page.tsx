import Link from 'next/link'
import type { Metadata } from 'next'
import { PLAN_MATRIX, generateInstallSnippets } from '@feedbacks/shared'
import { AuthenticatedRedirect } from './authenticated-redirect'
import { BrandWordmark } from '@/components/brand-wordmark'
import { LandingMobileMenu } from '@/components/landing-mobile-menu'
import { LandingScrollHeader } from '@/components/landing-scroll-header'
import { LandingYcHero } from '@/components/landing-yc-hero'
import { LandingPoweredByBanner } from '@/components/landing-powered-by-banner'
import { LandingFeaturesInstall } from '@/components/landing-features-install'
import { LandingCannyCalculator } from '@/components/landing-canny-calculator'
import { LandingStackReplacement } from '@/components/landing-stack-replacement'
import { LandingFaqFlair } from '@/components/landing-faq-flair'
import { LandingEpicFooter } from '@/components/landing-epic-footer'
import { PricingCardsToggle } from '@/components/pricing-cards-toggle'
import { ThemeToggle } from '@/components/theme-toggle'
import { publicEnv } from '@/lib/public-env'
import { SITE_ORIGIN } from '@/lib/site'

const appOrigin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
const authHref = `${appOrigin}/auth`
const signupHref = `${authHref}?mode=signup`
const signInHref = `${authHref}?mode=signin`
const proAuthHref = `${authHref}?mode=signup&redirect=${encodeURIComponent('/billing?intent=pro')}`

const installSnippet =
  generateInstallSnippets({ projectKey: 'fb_pub_your_project_key', appOrigin }).find(
    (snippet) => snippet.label === 'Website',
  )?.code || ''

const freePlan = PLAN_MATRIX.free
const proPlan = PLAN_MATRIX.pro

export const metadata: Metadata = {
  description:
    'Capture bugs with console errors, failed HTTP traces, annotated screenshots, and customer MRR in a ~20 KB gzip Flight-Recorder widget, rank signals by revenue, and connect coding agents via 36-tool OAuth 2.1 Remote MCP.',
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: SITE_ORIGIN,
    siteName: 'feedbacks.dev',
    title: 'feedbacks.dev | Flight-Recorder feedbacks engine & Remote MCP',
    description:
      'Capture bugs with console errors, failed HTTP traces, annotated screenshots, and customer MRR, rank signals by revenue, connect coding agents via OAuth 2.1 Remote MCP, and pay $19/mo flat ($15/mo annual).',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'feedbacks.dev - Agent-native feedback engine & Remote MCP' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'feedbacks.dev | Turn user feedbacks into agent-ready fixes',
    description:
      'Flight-Recorder widget + MRR Signals + 36-tool Remote MCP (OAuth 2.1 + scoped keys). $0 Free / $19/mo Pro flat.',
    images: ['/opengraph-image'],
  },
}

const FAQ_ITEMS = [
  [
    'How is this different from UserJot, Featurebase, or Canny MCP?',
    'Board-only MCP = vague user text. feedbacks.dev = black-box stack trace + HTTP 504 + PII-blurred screenshot + paying MRR, delivered straight into Claude Code, Cursor, ChatGPT, or Antigravity.',
  ],
  [
    'Will the widget slow down my app or leak auth tokens?',
    '~20 KB gzip (<25 KB CI cap), async Shadow DOM, lazy screenshot chunk, and client-side secret scrubbing (strips Bearer tokens & JWTs before send).',
  ],
  [
    'Why is pricing flat ($19/mo or $15/mo annual) instead of per customer or seat?',
    'Unlimited active customers, feedbacks, and team seats on every tier. Popularity should grow your product, never your feedback bill.',
  ],
  [
    'Can I auto-log customers into my public board or make it private?',
    'Yes. Pro includes HS256 JWT End-User SSO (1-click auto-login + verified MRR) and Private Boards (password, email domain OTP, or JWT-only).',
  ],
  [
    'Can we migrate from Canny or Featurebase and sync GitHub, Linear, or Jira?',
    'Yes. 1-click Switcher Importer (Canny JSON/CSV, Featurebase CSV, GitHub Issues) + closed-loop auto-ship webhooks for GitHub, Linear, Jira Cloud, and Slack /feedbacks.',
  ],
  [
    'Is there a machine-readable pricing spec for AI agents?',
    'Yes: https://www.feedbacks.dev/pricing.md and https://www.feedbacks.dev/llms.txt (generated straight from our plan matrix).',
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
        'Flight-Recorder feedbacks widget (~20 KB gzip) with annotated screenshots, MRR-weighted AI Signals, 36-tool Remote MCP (OAuth 2.1 + scoped keys), public boards with JWT SSO & private access modes, changelogs, and flat $19/mo Pro pricing ($15/mo annual).',
      offers: [
        { '@type': 'Offer', name: 'Free', price: freePlan.monthlyPrice, priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
        { '@type': 'Offer', name: 'Pro Monthly', price: proPlan.monthlyPrice, priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
        { '@type': 'Offer', name: 'Pro Annual', price: proPlan.yearlyMonthlyPrice, priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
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
            <Link href="#demo" className="text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline">
              Live Demo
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
              href={signInHref}
              className="hidden px-2.5 py-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground sm:inline-flex"
            >
              Log in
            </Link>
            <Link
              href={signupHref}
              className="lp-btn-3d lp-btn-sm lp-btn-primary hidden sm:inline-flex"
            >
              Start Free
            </Link>
          </div>
        </div>
      </LandingScrollHeader>

      <main id="main-content">
        <LandingPoweredByBanner authHref={signupHref} initialUtm={initialUtm} />

        {/* Textured ASCII Particle Hero + Live Ticker + Flamingo Scroll Flowchart + 10-Second Interactive Sandbox */}
        <LandingYcHero authHref={signupHref} />

        {/* 4-Tab Interactive Product Stage + 6-Card Capabilities Grid + Install & Remote MCP Setup */}
        <LandingFeaturesInstall appOrigin={appOrigin} htmlSnippet={installSnippet} />

        {/* Signature Flamingo Band: 2-Slider Real-Stack Pricing Calculator */}
        <LandingCannyCalculator authHref={signupHref} />

        {/* Dedicated Stack Consolidation & Full-Capability Comparison Section */}
        <LandingStackReplacement authHref={signupHref} />

        {/* Transparent Flat Pricing with Monthly / Annual Toggle */}
        <section id="pricing" className="border-b-[1.5px] border-border bg-[#F1F0E9] px-4 py-14 dark:bg-surface-canvas sm:px-8 sm:py-20">
          <div className="mx-auto max-w-[1080px]">
            <h2 className="font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
              Simple flat pricing. Zero per-user taxes.
            </h2>
            <p className="mt-3 max-w-[660px] text-[15px] leading-relaxed text-muted-foreground">
              Start free with no card and no trial timer. Upgrade to Pro for JWT SSO, private boards, Stripe auto-MRR, branding removal, 365-day Analytics, and unlimited customers.
            </p>
            <PricingCardsToggle authHref={signupHref} proAuthHrefBase={proAuthHref} />
          </div>
        </section>

        {/* Objection-Handling Developer FAQ + Animated ASCII Companion */}
        <section id="faq" className="border-b-[1.5px] border-border bg-background px-4 py-14 sm:px-8 sm:py-20">
          <div className="mx-auto max-w-[1080px]">
            <h2 className="font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
              Developer FAQ
            </h2>
            <p className="mt-2.5 max-w-[580px] text-[15px] leading-relaxed text-muted-foreground">
              Straight answers on performance, security, pricing, and switching from legacy tools.
            </p>
            <div className="mt-7 grid gap-6 lg:grid-cols-[1.45fr_0.75fr] lg:items-start">
              <div className="divide-y divide-border/15 border-[1.5px] border-border bg-card">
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
              <LandingFaqFlair />
            </div>
          </div>
        </section>

        {/* Final Flamingo CTA */}
        <section className="v3-flamingo-desktop border-b-[1.5px] border-[#1A1A1A] px-4 py-16 text-center text-[#1A1A1A] sm:px-8 sm:py-22">
          <div className="mx-auto mb-5 inline-flex max-w-full flex-wrap items-center justify-center gap-2 border-[1.5px] border-[#1A1A1A] bg-[#FAF9F5] px-3.5 py-1.5 font-mono text-[11px] font-bold text-[#1A1A1A] shadow-[3px_3px_0_#1A1A1A]">
            <span>[ 1 SCRIPT ]</span>
            <span aria-hidden="true">&rarr;</span>
            <span className="text-[#1E40AF]">[ BLACK BOX ]</span>
            <span aria-hidden="true">&rarr;</span>
            <span className="text-[#6D28D9]">[ AI FIX ]</span>
            <span aria-hidden="true">&rarr;</span>
            <span className="text-[#046C3A]">[ CUSTOMERS NOTIFIED ✓ ]</span>
          </div>
          <h2 className="mx-auto max-w-[740px] font-display text-[clamp(2rem,4.5vw,3.5rem)] font-bold leading-[0.98] tracking-[-0.045em] text-[#1A1A1A]">
            Ship what your paying customers actually ask for.
          </h2>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link href={signupHref} className="lp-btn-3d lp-btn-primary">
              Create Free Project &rarr;
            </Link>
            <Link href="/docs/quickstart" prefetch={false} className="lp-btn-3d">
              Read Quickstart Docs
            </Link>
          </div>
        </section>
      </main>

      <LandingEpicFooter
        signupHref={signupHref}
        earlyAccessHref="/early-access"
        earlyAdopterLabel="Join the Early Adopter Programme"
      />
    </div>
  )
}
