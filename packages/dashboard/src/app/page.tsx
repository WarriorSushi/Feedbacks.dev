import Link from 'next/link'
import type { Metadata } from 'next'
import { Github } from 'lucide-react'
import { PLAN_MATRIX, generateInstallSnippets } from '@feedbacks/shared'
import { AuthenticatedRedirect } from './authenticated-redirect'
import { BrandWordmark } from '@/components/brand-wordmark'
import { LandingMobileMenu } from '@/components/landing-mobile-menu'
import { LandingScrollHeader } from '@/components/landing-scroll-header'
import { LandingRetroPreloader } from '@/components/landing-retro-preloader'
import { LandingYcHero } from '@/components/landing-yc-hero'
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
      'Capture bugs with console & network telemetry in a <20KB widget, rank signals by customer MRR, connect chatbots & coding agents over Remote MCP, and pay $19/mo flat with unlimited tracked users.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'feedbacks.dev | Agent-native feedbacks engine & Remote MCP',
    description:
      'Flight-recorder widget + MRR-ranked signals + Hosted Remote MCP for Claude, Cursor, ChatGPT & support bots. Flat $19/mo.',
  },
}

const softwareApplicationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'feedbacks.dev',
  applicationCategory: 'DeveloperApplication',
  operatingSystem: 'Web',
  url: SITE_ORIGIN,
  description:
    'Agent-native feedbacks widget with Flight Recorder telemetry, MRR-weighted signal clustering, public voting boards, changelogs, and Hosted Remote MCP.',
  offers: [
    { '@type': 'Offer', name: 'Free', price: freePlan.monthlyPrice, priceCurrency: 'USD' },
    { '@type': 'Offer', name: 'Pro', price: proPlan.monthlyPrice, priceCurrency: 'USD' },
  ],
  featureList: [
    'Sub-20KB Flight-Recorder feedbacks widget',
    'Hosted Remote Streamable HTTP MCP server with multi-key scoping',
    'MRR-weighted AI signal clustering & duplicate deflection',
    '1-click Agent Fix Specs for Claude Code, Cursor & Codex',
    "Public voting boards & in-app What's New changelog",
    'Two-way Linear, GitHub Issues, Slack, Discord & signed webhooks',
  ],
}

const FAQ_ITEMS = [
  [
    'How do chatbots and AI coding agents connect over MCP?',
    'Generate a named, scoped key in your project Remote MCP Hub and point any MCP client to https://app.feedbacks.dev/api/mcp with Authorization: Bearer fb_live_.... No local npm package required.',
  ],
  [
    'Will the Flight-Recorder widget slow down my app or leak secrets?',
    'No. The widget stays under a CI-enforced 20 KB gzip budget (18.8 KB), loads asynchronously, strips query strings and tokens from failed requests, and never exposes private keys in browser code.',
  ],
  [
    'Why is pricing flat instead of per tracked user?',
    'Legacy boards meter every user who votes or comments, raising your bill as adoption grows. Flat pricing ($0 Free / $19 Pro) lets every customer participate without surprise invoices.',
  ],
  [
    'Can we keep GitHub Issues and Linear in sync?',
    'Yes. Connect GitHub Issues or Linear webhooks for two-way status sync, or query items directly via REST API and the 28 Remote MCP tools.',
  ],
] as const

export default function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(softwareApplicationJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <AuthenticatedRedirect appOrigin={appOrigin} />

      {/* Pinned Editorial Block Navbar */}
      <LandingScrollHeader>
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

      <main>
        <LandingRetroPreloader />

        {/* Textured 2-Column A3 Hero + Off-White Outcome Ticker + Flamingo Velocity-Clamped Scroll Flowchart */}
        <LandingYcHero authHref={authHref} />

        {/* 4-Tab Capabilities Stage + 6-Card Moats & Security Grid + Install & Remote MCP Setup */}
        <LandingFeaturesInstall appOrigin={appOrigin} htmlSnippet={installSnippet} />

        {/* Flat-Rate Calculator with Gentle Jitter Pro Bar + Us vs Legacy Matrix */}
        <LandingCannyCalculator authHref={authHref} />

        {/* Transparent Flat Pricing */}
        <section id="pricing" className="border-b-[1.5px] border-border bg-[#F2F2EC] px-4 py-14 dark:bg-[#151519] sm:px-8 sm:py-20">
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
                    'Unlimited tracked voters',
                    '18.8 KB Flight-Recorder widget',
                    'Hosted Remote MCP + scoped keys',
                    'Public board + changelog',
                    'MRR Signal clustering',
                    '1 webhook destination',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="font-mono font-bold text-[#03A658]">+</span>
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
                    'Unlimited projects, feedbacks & tracked users',
                    'Multiple scoped Remote MCP keys + audit logs',
                    'AI-synthesized Signals & 1-click Agent Fix Specs',
                    'Two-way Linear, GitHub, Slack & Discord sync',
                    'Instant email alerts, digests & voter notifications',
                    'Custom branding & zero attribution',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="font-mono font-bold text-[#03A658]">+</span>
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
            <Link href="/docs" className="hover:text-foreground hover:underline">
              Docs
            </Link>
            <Link href="/boards" className="hover:text-foreground hover:underline">
              Public Boards
            </Link>
            <Link href="/early-access" className="hover:text-foreground hover:underline">
              Join the Early Adopter Programme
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
