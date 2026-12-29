import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowRight, Check, Github } from 'lucide-react'
import { PLAN_MATRIX, generateInstallSnippets } from '@feedbacks/shared'
import { AuthenticatedRedirect } from './authenticated-redirect'
import { BrandWordmark } from '@/components/brand-wordmark'
import { LandingMobileMenu } from '@/components/landing-mobile-menu'
import { LandingScrollHeader } from '@/components/landing-scroll-header'
import { LandingRetroPreloader } from '@/components/landing-retro-preloader'
import { LandingYcHero } from '@/components/landing-yc-hero'
import {
  LandingCapabilitiesVisual,
  LandingFlowFieldSection,
} from '@/components/landing-visual-sections'
import { LandingCannyCalculator } from '@/components/landing-canny-calculator'
import { PrivacyChoicesButton } from '@/components/privacy-choices-button'
import { ThemeToggle } from '@/components/theme-toggle'
import { CodeSnippet } from '@/components/code-snippet'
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
    title: 'feedbacks.dev | Feedback that builds your product',
    description:
      'Capture real context in an 18.8KB Flight-Recorder widget, rank signals by customer MRR, connect chatbots & coding agents over Remote MCP, and pay $19/mo flat with unlimited tracked users.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'feedbacks.dev | Feedback that builds your product',
    description:
      'Flight-recorder feedback widget + MRR-ranked signals + Hosted Remote MCP for Claude, Cursor, Codex & support bots. Flat $19/mo.',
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
    'Agent-native feedback engine with Flight Recorder telemetry, MRR-weighted signal clustering, public voting boards, changelogs, and Hosted Remote MCP.',
  offers: [
    { '@type': 'Offer', name: 'Free', price: freePlan.monthlyPrice, priceCurrency: 'USD' },
    { '@type': 'Offer', name: 'Pro', price: proPlan.monthlyPrice, priceCurrency: 'USD' },
  ],
  featureList: [
    'Sub-20KB Flight-Recorder feedback widget',
    'Hosted Remote Streamable HTTP MCP server with multi-key scoping',
    'MRR-weighted AI signal clustering & duplicate deflection',
    '1-click Agent Fix Specs for Claude Code, Cursor & Codex',
    'Public voting boards & in-app What’s New changelog',
    'Two-way Linear, GitHub Issues, Slack, Discord & signed webhooks',
  ],
}

const SDK_BADGES = ['Web <20KB', 'React Native', 'Flutter', 'SwiftUI', 'Jetpack Compose', 'Public Board'] as const

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#09090C] text-[#F8F8F2]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareApplicationJsonLd).replace(/</g, '\\u003c') }}
      />
      <AuthenticatedRedirect appOrigin={appOrigin} />

      {/* Pinned Topbar keeping shared theme toggle & mobile navigation */}
      <LandingScrollHeader>
        <div className="flex h-10 w-full items-stretch justify-between border-b border-white/10 bg-[#09090C]/90 text-white backdrop-blur-md">
          <div className="flex items-stretch">
            <Link
              href="/"
              className="inline-flex items-center border-r border-white/10 px-4 font-display text-[16px] font-bold tracking-[-0.04em] transition-colors hover:bg-flamingo hover:text-ink sm:px-5"
              aria-label="feedbacks.dev home"
            >
              <BrandWordmark className="text-[16px] text-white" markClassName="h-5 w-5" priority />
            </Link>
          </div>

          <nav className="hidden items-center gap-6 lg:flex" aria-label="Main navigation">
            <Link href="#fb-os-desktop" className="text-xs font-medium text-white/75 transition-colors hover:text-white">
              Live Loop
            </Link>
            <Link href="#capabilities" className="text-xs font-medium text-white/75 transition-colors hover:text-white">
              Capabilities
            </Link>
            <Link href="#install" className="text-xs font-medium text-white/75 transition-colors hover:text-white">
              Remote MCP
            </Link>
            <Link href="#pricing-calculator" className="text-xs font-medium text-white/75 transition-colors hover:text-white">
              Calculator
            </Link>
            <Link href="#pricing" className="text-xs font-medium text-white/75 transition-colors hover:text-white">
              Pricing
            </Link>
            <Link href="/docs" prefetch={false} className="text-xs font-medium text-white/75 transition-colors hover:text-white">
              Docs
            </Link>
          </nav>

          <div className="flex items-center gap-2 pr-3 sm:pr-4">
            <ThemeToggle landing />
            <LandingMobileMenu />
            <Link
              href={authHref}
              className="hidden h-7 items-center border border-white/20 bg-white/[0.04] px-3 text-xs font-semibold text-white transition-colors hover:border-flamingo/70 hover:text-flamingo sm:inline-flex"
            >
              Console
            </Link>
            <Link
              href={authHref}
              className="inline-flex h-7 items-center bg-white px-3 text-xs font-semibold text-[#09090C] transition-colors hover:bg-flamingo hover:text-[#09090C]"
            >
              Start Free
            </Link>
          </div>
        </div>
      </LandingScrollHeader>

      <main>
        <LandingRetroPreloader />

        {/* Concept 03 + Concept 06: Dithered Aurora ASCII Topo + Spectral Prompt Box */}
        <LandingYcHero authHref={authHref} />

        {/* Concept 05: Bioluminescent Flow-Field + Interactive 5-Node Signal Graph */}
        <LandingFlowFieldSection />

        {/* Concept 06: 3-Track Spectral Conveyor + 2x2 Playable Micro-Widgets */}
        <LandingCapabilitiesVisual />

        {/* Cohesive Obsidian Cost Calculator with Visual Proportional Bars */}
        <LandingCannyCalculator authHref={authHref} />

        {/* 2-Minute Install & Remote MCP Setup */}
        <section id="install" className="border-b border-white/10 bg-[#0B0B10] py-20 text-[#F8F8F2] sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#83A4DD]">
                  [04] 2-MINUTE DEVELOPER SETUP
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold leading-[0.98] tracking-[-0.04em] text-white sm:text-5xl">
                  One snippet. One MCP URL.
                </h2>
              </div>

              <div className="flex flex-wrap gap-2">
                {SDK_BADGES.map((badge) => (
                  <span
                    key={badge}
                    className="border border-white/12 bg-[#12121B] px-2.5 py-1 font-mono text-[10.5px] text-[#C8C8DA]"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-2">
              <div className="min-w-0 border border-white/12 bg-[#101018]">
                <div className="flex items-center justify-between border-b border-white/10 bg-[#14141F] px-4 py-2.5 font-mono text-[11px]">
                  <span className="font-semibold text-white">01 / Flight-Recorder Widget</span>
                  <span className="text-flamingo">18.8 KB GZIP</span>
                </div>
                <div className="min-w-0 p-4 sm:p-5">
                  <CodeSnippet
                    tabs={[
                      { label: 'HTML', language: 'html', code: installSnippet },
                      {
                        label: 'Identify MRR',
                        language: 'ts',
                        code: `window.Feedbacks?.identify({\n  userId: user.id,\n  email: user.email,\n  company: org.name,\n  plan: org.plan,\n  mrr: org.mrrDollars,\n});`,
                      },
                    ]}
                  />
                </div>
              </div>

              <div className="min-w-0 border border-white/12 bg-[#101018]">
                <div className="flex items-center justify-between border-b border-white/10 bg-[#14141F] px-4 py-2.5 font-mono text-[11px]">
                  <span className="font-semibold text-white">02 / Remote MCP Hub</span>
                  <span className="text-[#5EEAD4]">STREAMABLE HTTP</span>
                </div>
                <div className="min-w-0 p-4 sm:p-5">
                  <CodeSnippet
                    tabs={[
                      {
                        label: 'Claude Code',
                        language: 'bash',
                        code: `claude mcp add --transport http feedbacks \\\n  ${appOrigin}/api/mcp \\\n  --header "Authorization: Bearer fb_live_YOUR_KEY"`,
                      },
                      {
                        label: 'Cursor',
                        language: 'json',
                        code: `{\n  "mcpServers": {\n    "feedbacks": {\n      "url": "${appOrigin}/api/mcp",\n      "headers": {\n        "Authorization": "Bearer fb_live_YOUR_KEY"\n      }\n    }\n  }\n}`,
                      },
                    ]}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Flat Pricing */}
        <section id="pricing" className="border-b border-white/10 bg-[#09090C] py-20 text-[#F8F8F2] sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-3xl">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F3A65E]">
                [05] TRANSPARENT FLAT PRICING
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold leading-[0.98] tracking-[-0.04em] text-white sm:text-5xl">
                Unlimited tracked users on every plan.
              </h2>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-2">
              <article className="flex flex-col border border-white/12 bg-[#101018] p-6 sm:p-8">
                <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.1em]">
                  <span className="text-[#A4A4B6]">FREE FOREVER</span>
                  <span className="border border-white/15 px-2 py-0.5 text-[10px] text-[#C8C8DA]">NO CARD</span>
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="font-display text-5xl font-bold tracking-[-0.04em] text-white">${freePlan.monthlyPrice}</span>
                  <span className="font-mono text-xs text-[#8E8EA2]">/ month forever</span>
                </div>
                <ul className="mt-7 grid gap-2.5 text-sm text-[#CFCFE0] sm:grid-cols-2">
                  {[
                    `${freePlan.projectLimit} projects`,
                    `${freePlan.feedbackMonthlyLimit} feedback / month`,
                    'Unlimited tracked voters',
                    'Flight-Recorder Widget (<20KB)',
                    'Hosted Remote MCP + scoped keys',
                    'Public board + changelog',
                    'MRR Signal clustering',
                    '1 webhook destination',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-live" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={authHref}
                  className="mt-8 inline-flex h-11 w-full items-center justify-center gap-2 border border-white/20 bg-white/[0.04] font-mono text-xs font-bold uppercase tracking-[0.08em] text-white transition-colors hover:border-flamingo hover:bg-flamingo hover:text-[#09090C]"
                >
                  Start free
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </article>

              <div className="landing-spectral-border p-px">
                <article className="relative flex h-full flex-col bg-[#12101A] p-6 sm:p-8">
                  <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.1em]">
                    <span className="font-bold text-flamingo">PRO FLAT</span>
                    <span className="bg-flamingo px-2 py-0.5 text-[10px] font-bold text-[#09090C]">FLAT RATE</span>
                  </div>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="font-display text-5xl font-bold tracking-[-0.04em] text-white">${proPlan.monthlyPrice}</span>
                    <span className="font-mono text-xs text-[#B6B6CA]">/ month flat</span>
                  </div>
                  <ul className="mt-7 space-y-2.5 text-sm text-[#E6E6F2]">
                    {[
                      'Unlimited projects, feedback & tracked users',
                      'Multiple scoped Remote MCP keys + live audit logs',
                      'AI-synthesized Signals & 1-click Agent Fix Specs',
                      'Two-way Linear, GitHub Issues, Slack & Discord sync',
                      'Instant email alerts, daily digests & voter notifications',
                      'Custom branding & zero feedbacks.dev attribution',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-live" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={proAuthHref}
                    className="mt-8 inline-flex h-11 w-full items-center justify-center gap-2 bg-white font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#09090C] transition-colors hover:bg-flamingo hover:text-[#09090C]"
                  >
                    Upgrade to Pro - $19/mo
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </article>
              </div>
            </div>
          </div>
        </section>

        {/* Compact Developer FAQ */}
        <section className="border-b border-white/10 bg-[#0B0B10] py-16 text-[#F8F8F2] sm:py-24">
          <div className="mx-auto max-w-4xl px-5 sm:px-8">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E8EA2]">
              [06] QUICK FAQ
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-[-0.04em] text-white sm:text-4xl">
              Developer FAQ
            </h2>
            <div className="mt-8 divide-y divide-white/10 border border-white/12 bg-[#101018]">
              {[
                [
                  'How do chatbots and AI coding agents connect over MCP?',
                  'Issue a scoped key in your project Remote MCP Hub and point any client to https://app.feedbacks.dev/api/mcp with Authorization: Bearer fb_live_.... Zero local packages required.',
                ],
                [
                  'Will the Flight-Recorder widget slow down my app?',
                  'No. The widget stays under a CI-enforced 20KB gzip budget (18.8 KB), loads asynchronously, and strips secrets/query strings automatically.',
                ],
                [
                  'Why is pricing flat instead of per tracked user?',
                  'Per-user pricing punishes adoption. Flat pricing ($0 Free / $19 Pro) lets every customer vote, report, and stay notified without surprise invoices.',
                ],
                [
                  'Does it sync with GitHub Issues and Linear?',
                  'Yes. Connect two-way webhooks or query items directly via REST API and the 28 Remote MCP tools.',
                ],
              ].map(([q, a]) => (
                <details key={q} className="group px-5 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-white">
                    {q}
                    <span className="font-mono text-base font-bold text-flamingo transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-sm leading-6 text-[#A4A4B8]">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final Obsidian Aurora CTA */}
        <section
          className="relative overflow-hidden border-b border-white/10 py-20 text-center text-white sm:py-28"
          style={{
            background:
              'radial-gradient(circle at 22% 50%, rgba(243,134,161,0.16) 0%, transparent 45%), radial-gradient(circle at 78% 50%, rgba(9,174,161,0.14) 0%, transparent 45%), radial-gradient(circle at 50% 80%, rgba(139,110,205,0.14) 0%, transparent 50%), #09090C',
          }}
        >
          <div className="relative z-10 mx-auto max-w-3xl px-5 sm:px-8">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-flamingo">
              FB.DEV // READY TO DEPLOY
            </p>
            <h2 className="mt-4 font-display text-4xl font-bold leading-[0.95] tracking-[-0.045em] text-white sm:text-6xl">
              Feedback that builds your product.
            </h2>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={authHref}
                className="inline-flex h-11 items-center gap-2 bg-white px-6 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#09090C] transition-colors hover:bg-flamingo hover:text-[#09090C]"
              >
                Create free project
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/boards"
                className="inline-flex h-11 items-center border border-white/20 bg-[#12121A]/80 px-6 font-mono text-xs font-bold uppercase tracking-[0.08em] text-white transition-colors hover:border-flamingo"
              >
                Browse public boards
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#09090C] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 font-mono text-xs text-[#8A8A9E] sm:flex-row sm:px-8">
          <div className="flex items-center gap-4">
            <BrandWordmark className="text-sm text-white" markClassName="h-5 w-5" />
            <span>© {new Date().getFullYear()} feedbacks.dev</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/docs" className="hover:text-white">Docs</Link>
            <Link href="/boards" className="hover:text-white">Public Boards</Link>
            <Link href="/early-access" className="hover:text-white">Join the Early Adopter Programme</Link>
            <Link href="/privacy" className="hover:text-white">Privacy</Link>
            <Link href="/terms" className="hover:text-white">Terms</Link>
            <PrivacyChoicesButton />
            <a
              href="https://github.com/WarriorSushi/Feedbacks.dev"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-white"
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
