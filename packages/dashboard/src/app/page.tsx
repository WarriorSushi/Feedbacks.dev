import Link from 'next/link'
import type { Metadata } from 'next'
import {
  ArrowRight,
  Check,
  Github,
} from 'lucide-react'
import { PLAN_MATRIX, generateInstallSnippets } from '@feedbacks/shared'
import { AuthenticatedRedirect } from './authenticated-redirect'
import { BrandWordmark } from '@/components/brand-wordmark'
import { LandingMobileMenu } from '@/components/landing-mobile-menu'
import { LandingScrollHeader } from '@/components/landing-scroll-header'
import { LandingRetroPreloader } from '@/components/landing-retro-preloader'
import { LandingYcHero } from '@/components/landing-yc-hero'
import { LandingCannyCalculator } from '@/components/landing-canny-calculator'
import { MascotPlaygroundStrip } from '@/components/feedbacks-mascot'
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
    title: 'feedbacks.dev | Agent-native feedback engine & Remote MCP',
    description:
      'Capture bugs with console & network telemetry in a <20KB widget, rank signals by customer MRR, connect chatbots & coding agents over Remote MCP, and pay $19/mo flat with unlimited tracked users.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'feedbacks.dev | Agent-native feedback engine & Remote MCP',
    description:
      'Flight-recorder feedback widget + MRR-ranked signals + Hosted Remote MCP for Claude, Cursor, ChatGPT & support bots. Flat $19/mo.',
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
    'Agent-native feedback widget with Flight Recorder telemetry, MRR-weighted signal clustering, public voting boards, changelogs, and Hosted Remote MCP.',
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

const MOAT_CARDS = [
  {
    code: '01',
    eyebrow: 'Remote MCP Hub',
    title: 'Streamable HTTP MCP with scoped multi-keys',
    body: 'Issue least-privilege keys for Support Chatbots (check known issues & upvote duplicates), Claude Code/Cursor (pull bug telemetry & fix specs), and Analytics Bots with a live browser playground.',
  },
  {
    code: '02',
    eyebrow: 'Flight-Recorder Widget',
    title: 'Console errors, failed APIs & MRR in <20KB gzip',
    body: 'Every bug report arrives with recent console errors, failed HTTP status codes, click breadcrumbs, viewport screenshot, and customer plan/MRR via Feedbacks.identify().',
  },
  {
    code: '03',
    eyebrow: 'Signal Engine',
    title: 'Revenue-weighted clustering instead of flat noise',
    body: 'Automatically groups duplicate requests from widgets, public boards, and chatbots into canonical Signals scored by Votes x Customer MRR x Urgency.',
  },
  {
    code: '04',
    eyebrow: 'Closed-Loop Shipping',
    title: 'Agent Fix Spec -> Linear/GitHub -> Auto Changelog',
    body: 'Hand any cluster straight to Cursor or Claude Code in one click. When Linear or GitHub closes the issue, feedbacks.dev drafts the What’s New release note and notifies voters.',
  },
  {
    code: '05',
    eyebrow: 'Public Board + Changelog',
    title: 'Credible roadmap with live duplicate deflection',
    body: 'Share a crisp public voting board that surfaces existing requests as users type and announce shipped features in-app without installing a second script.',
  },
  {
    code: '06',
    eyebrow: 'Zero-Trust Security',
    title: 'Split publishable & hashed private keys, RLS everywhere',
    body: 'Browser keys can never read your private inbox. Private MCP keys are SHA-256 hashed at rest, rate-limited per key, and individually revocable.',
  },
] as const

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareApplicationJsonLd).replace(/</g, '\\u003c') }}
      />
      <AuthenticatedRedirect appOrigin={appOrigin} />

      {/* Pinned 40px V3 Editorial Block Navbar */}
      <LandingScrollHeader>
        <div className="flex h-10 w-full items-stretch justify-between">
          <div className="flex items-stretch">
            <Link
              href="/"
              className="inline-flex items-center border-r-[1.2px] border-border px-4 font-display text-[16px] font-bold tracking-[-0.04em] transition-colors hover:bg-flamingo hover:text-ink sm:px-5"
              aria-label="feedbacks.dev home"
            >
              <BrandWordmark className="text-[16px]" markClassName="h-5 w-5" priority />
            </Link>
          </div>

          <nav className="hidden items-center gap-6 lg:flex" aria-label="Main navigation">
            <Link href="#fb-os-desktop" className="text-xs font-medium text-foreground/85 transition-colors hover:text-foreground hover:underline">
              Signals
            </Link>
            <Link href="#install" className="text-xs font-medium text-foreground/85 transition-colors hover:text-foreground hover:underline">
              Remote MCP
            </Link>
            <Link href="#pricing-calculator" className="text-xs font-medium text-foreground/85 transition-colors hover:text-foreground hover:underline">
              Calculator
            </Link>
            <Link href="#pricing" className="text-xs font-medium text-foreground/85 transition-colors hover:text-foreground hover:underline">
              Pricing
            </Link>
            <Link href="/docs" prefetch={false} className="text-xs font-medium text-foreground/85 transition-colors hover:text-foreground hover:underline">
              Docs
            </Link>
          </nav>

          <div className="flex items-center gap-2 pr-3 sm:pr-4">
            <ThemeToggle landing />
            <LandingMobileMenu />
            <Link
              href={authHref}
              className="hidden h-7 items-center border-[1.2px] border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-flamingo hover:text-ink sm:inline-flex"
            >
              MCP Console
            </Link>
            <Link
              href={authHref}
              className="inline-flex h-7 items-center border-[1.2px] border-border bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-flamingo hover:text-ink"
            >
              Start Free
            </Link>
          </div>
        </div>
      </LandingScrollHeader>

      <main>
        <LandingRetroPreloader />
        {/* V3 Hero + Interactive Flamingo Retro-OS Desktop */}
        <LandingYcHero authHref={authHref} />

        {/* 6 Core Moats Ruled Editorial Grid */}
        <section id="capabilities" className="border-b-[1.2px] border-border bg-background py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="max-w-3xl">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                [01] ENGINEERED FOR SHIPPING VELOCITY
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold leading-[0.98] tracking-[-0.04em] sm:text-5xl">
                Everything legacy boards lock behind $399/mo tiers - built agent-first from day one.
              </h2>
            </div>

            <div className="mt-12 grid border-l-[1.2px] border-t-[1.2px] border-border md:grid-cols-2 lg:grid-cols-3">
              {MOAT_CARDS.map(({ code, eyebrow, title, body }) => (
                <article
                  key={title}
                  className="flex flex-col justify-between border-b-[1.2px] border-r-[1.2px] border-border bg-card p-6 transition-colors hover:bg-surface-selected/45"
                >
                  <div>
                    <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.08em]">
                      <span className="font-bold text-foreground">{eyebrow}</span>
                      <span className="text-muted-foreground">[{code}]</span>
                    </div>
                    <h3 className="mt-5 font-display text-xl font-bold leading-snug tracking-[-0.025em] text-foreground">
                      {title}
                    </h3>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">{body}</p>
                  </div>
                </article>
              ))}
            </div>

            <MascotPlaygroundStrip className="mt-8" />
          </div>
        </section>

        {/* Interactive Tracked-User Cost Calculator on Flamingo Pink Editorial Canvas */}
        <LandingCannyCalculator authHref={authHref} />

        {/* 2-Minute Install & Remote MCP Setup */}
        <section id="install" className="border-b-[1.2px] border-border bg-background py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-3xl">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                [03] 2-MINUTE DEVELOPER SETUP
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold leading-[0.98] tracking-[-0.04em] sm:text-5xl">
                One snippet for your app. One URL for your AI stack.
              </h2>
              <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base">
                Paste the script once - manage form fields, changelog updates, and scoped MCP keys remotely without ever
                redeploying your snippet.
              </p>
            </div>

            <div className="mt-12 grid gap-6 lg:grid-cols-2">
              <div className="v3-os-window min-w-0">
                <div className="v3-os-titlebar">
                  <span>01 / FLIGHT-RECORDER WIDGET</span>
                  <span className="text-paper/80">&lt;20KB GZIP</span>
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

              <div className="v3-os-window min-w-0">
                <div className="v3-os-titlebar">
                  <span>02 / REMOTE MCP HUB</span>
                  <span className="text-paper/80">STREAMABLE HTTP</span>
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

        {/* Transparent Flat Pricing */}
        <section id="pricing" className="border-b-[1.2px] border-border bg-surface-raised/60 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-3xl">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                [04] TRANSPARENT FLAT PRICING
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold leading-[0.98] tracking-[-0.04em] sm:text-5xl">
                Unlimited tracked users on every plan.
              </h2>
              <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base">
                Start free with no card and no trial timer. Upgrade only when you outgrow 2 projects or 500 monthly
                submissions.
              </p>
            </div>

            <div className="mt-12 grid gap-6 lg:grid-cols-2">
              <article className="v3-os-window flex flex-col">
                <div className="v3-os-titlebar">
                  <span>PLAN_01 // FREE FOREVER</span>
                  <span className="text-paper/80">NO CARD</span>
                </div>
                <div className="flex flex-1 flex-col p-6 sm:p-8">
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-5xl font-bold tracking-[-0.04em]">${freePlan.monthlyPrice}</span>
                    <span className="font-mono text-xs text-muted-foreground">/ month forever</span>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">
                    Full feedback loop for side projects, launches, and early-stage startups.
                  </p>
                  <ul className="mt-7 grid gap-2.5 text-sm sm:grid-cols-2">
                    {[
                      `${freePlan.projectLimit} projects`,
                      `${freePlan.feedbackMonthlyLimit} feedback / month`,
                      'Unlimited tracked voters',
                      'Flight-Recorder widget (<20KB)',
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
                    className="mt-auto inline-flex h-11 w-full items-center justify-center gap-2 border-[1.2px] border-border bg-background font-mono text-xs font-bold uppercase tracking-[0.08em] text-foreground transition-colors hover:bg-flamingo hover:text-ink mt-8"
                  >
                    Start free
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>

              <article className="v3-os-window flex flex-col">
                <div className="v3-os-titlebar">
                  <span>PLAN_02 // PRO FLAT</span>
                  <span className="bg-flamingo px-1.5 py-0.5 text-[10px] font-bold text-ink">FLAT RATE</span>
                </div>
                <div className="flex flex-1 flex-col p-6 sm:p-8">
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-5xl font-bold tracking-[-0.04em]">${proPlan.monthlyPrice}</span>
                    <span className="font-mono text-xs text-muted-foreground">/ month flat</span>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">
                    For growing SaaS products replacing $399+/mo legacy feedback tools.
                  </p>
                  <ul className="mt-7 space-y-2.5 text-sm">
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
                    className="mt-8 inline-flex h-11 w-full items-center justify-center gap-2 border-[1.2px] border-border bg-primary font-mono text-xs font-bold uppercase tracking-[0.08em] text-primary-foreground shadow-[3px_3px_0_#F386A1] transition-colors hover:bg-flamingo hover:text-ink"
                  >
                    Upgrade to Pro - $19/mo
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Crisp Technical FAQ */}
        <section className="border-b-[1.2px] border-border bg-background py-16 sm:py-24">
          <div className="mx-auto max-w-4xl px-5 sm:px-8">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              [05] TECHNICAL FAQ
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-[-0.04em] sm:text-4xl">
              Developer FAQ
            </h2>
            <div className="mt-8 divide-y divide-border border-[1.2px] border-border bg-card">
              {[
                [
                  'How do chatbots and AI coding agents connect over MCP?',
                  'Generate a named, scoped key (e.g. Support Chatbot or Coding Agent) in your project’s Remote MCP Hub and point any MCP client or HTTP caller to https://app.feedbacks.dev/api/mcp with Authorization: Bearer fb_live_.... No local npm package required.',
                ],
                [
                  'Will the Flight-Recorder widget slow down my app or leak secrets?',
                  'No. The complete bundle stays under a CI-enforced 20KB gzip budget, loads asynchronously, strips query strings & tokens from failed request paths, and never exposes private keys in browser code.',
                ],
                [
                  'Why is pricing flat instead of per tracked user?',
                  'Legacy feedback boards meter every user who votes or comments, punishing you as adoption grows. We use modern serverless infrastructure and flat-rate pricing ($0 Free / $19 Pro) so every user can participate without surprise invoices.',
                ],
                [
                  'Can we migrate from a legacy feedback board and keep GitHub/Linear?',
                  'Yes. Connect GitHub Issues or Linear webhooks for two-way status sync, or import and query items directly via our REST API and Remote MCP tools.',
                ],
              ].map(([q, a]) => (
                <details key={q} className="group px-5 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-foreground">
                    {q}
                    <span className="font-mono text-base font-bold text-foreground transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final Editorial CTA */}
        <section className="v3-flamingo-desktop border-b-[1.2px] border-ink py-16 text-ink sm:py-24">
          <div className="mx-auto max-w-4xl px-5 text-center sm:px-8">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/80">
              FB.DEV // READY TO DEPLOY
            </p>
            <h2 className="mt-4 font-display text-4xl font-bold leading-[0.95] tracking-[-0.045em] text-ink sm:text-6xl">
              Ship what your paying users actually ask for.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-ink/85 sm:text-base">
              Install the &lt;20KB Flight-Recorder widget, connect your AI agents over Remote MCP, and ditch per-tracked-user pricing forever.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                href={authHref}
                className="inline-flex h-11 items-center gap-2 border-[1.2px] border-ink bg-ink px-6 font-mono text-xs font-bold uppercase tracking-[0.08em] text-paper shadow-[4px_4px_0_#FEFEFE] transition-colors hover:bg-paper hover:text-ink"
              >
                Create free project
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/boards"
                className="inline-flex h-11 items-center border-[1.2px] border-ink bg-paper px-6 font-mono text-xs font-bold uppercase tracking-[0.08em] text-ink shadow-[4px_4px_0_#1E1E1E] transition-colors hover:bg-ink hover:text-paper"
              >
                Browse public boards
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-background py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 font-mono text-xs text-muted-foreground sm:flex-row sm:px-8">
          <div className="flex items-center gap-4">
            <BrandWordmark className="text-sm text-foreground" markClassName="h-5 w-5" />
            <span>© {new Date().getFullYear()} feedbacks.dev</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/docs" className="hover:text-foreground">Docs</Link>
            <Link href="/boards" className="hover:text-foreground">Public Boards</Link>
            <Link href="/early-access" className="hover:text-foreground">Join the Early Adopter Programme</Link>
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
            <PrivacyChoicesButton />
            <a
              href="https://github.com/WarriorSushi/Feedbacks.dev"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-foreground"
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
