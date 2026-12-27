import Link from 'next/link'
import type { Metadata } from 'next'
import {
  ArrowRight,
  Bot,
  Check,
  Code2,
  Gauge,
  Github,
  Layers,
  LockKeyhole,
  Rocket,
  Sparkles,
  Terminal,
} from 'lucide-react'
import { PLAN_MATRIX, generateInstallSnippets } from '@feedbacks/shared'
import { AuthenticatedRedirect } from './authenticated-redirect'
import { BrandWordmark } from '@/components/brand-wordmark'
import { LandingMobileMenu } from '@/components/landing-mobile-menu'
import { LandingScrollHeader } from '@/components/landing-scroll-header'
import { LandingYcHero } from '@/components/landing-yc-hero'
import { LandingCannyCalculator } from '@/components/landing-canny-calculator'
import { PrivacyChoicesButton } from '@/components/privacy-choices-button'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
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
      'Capture bugs with console & network telemetry in a <20KB widget, rank signals by customer MRR, connect chatbots & coding agents over Remote MCP, and undercut Canny at $19/mo flat.',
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
    Icon: Bot,
    eyebrow: 'Remote MCP Hub',
    title: 'First-class Streamable HTTP MCP with scoped keys',
    body: 'Issue dedicated keys for Support Chatbots (check known issues & upvote duplicates), Claude Code/Cursor (pull bug telemetry & fix specs), and read-only Analytics Bots - with a built-in live playground and audit logs.',
  },
  {
    Icon: Terminal,
    eyebrow: 'Flight-Recorder Widget',
    title: 'Console errors, failed APIs & MRR in <20KB gzip',
    body: 'Every bug report arrives with the last console errors, failed fetch status codes, click breadcrumbs, viewport screenshot, and customer plan/MRR via Feedbacks.identify().',
  },
  {
    Icon: Sparkles,
    eyebrow: 'Signal Engine',
    title: 'Revenue-weighted clustering instead of inbox noise',
    body: 'Automatically groups duplicate requests from widgets, public boards, and chatbots into canonical Signals scored by Votes × Customer MRR × Urgency.',
  },
  {
    Icon: Rocket,
    eyebrow: 'Closed-Loop Shipping',
    title: 'Agent Fix Spec → Linear/GitHub → Auto Changelog',
    body: 'Hand any cluster straight to Cursor or Claude Code in one click. When Linear or GitHub closes the issue, feedbacks.dev drafts the What’s New release note and notifies voters.',
  },
  {
    Icon: Layers,
    eyebrow: 'Public Board + Changelog',
    title: 'Credible roadmap & in-app What’s New in one embed',
    body: 'Share a crisp public voting board with instant duplicate deflection and announce shipped features in-app without installing a second script.',
  },
  {
    Icon: LockKeyhole,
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

      <LandingScrollHeader>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-6">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center font-semibold transition-opacity hover:opacity-80"
            aria-label="feedbacks.dev home"
          >
            <BrandWordmark className="text-lg" textClassName="hidden sm:inline" priority />
          </Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
            <Link href="#capabilities"><Button variant="ghost" size="sm">Capabilities</Button></Link>
            <Link href="#canny-calculator"><Button variant="ghost" size="sm">vs. Canny</Button></Link>
            <Link href="#install"><Button variant="ghost" size="sm">Install &amp; MCP</Button></Link>
            <Link href="#pricing"><Button variant="ghost" size="sm">Pricing</Button></Link>
            <Link href="/docs" prefetch={false}><Button variant="ghost" size="sm">Docs</Button></Link>
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <ThemeToggle landing />
            <LandingMobileMenu />
            <Link href={authHref}>
              <Button size="sm" className="h-9 gap-1.5 px-3.5 font-medium">
                Get started
                <ArrowRight className="hidden h-3.5 w-3.5 sm:block" />
              </Button>
            </Link>
          </div>
        </div>
      </LandingScrollHeader>

      <main>
        {/* YC-Grade Hero + Live 4-Stage Pipeline */}
        <LandingYcHero authHref={authHref} />

        {/* 6 Core Moats Grid */}
        <section id="capabilities" className="border-b py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-6">
            <div className="max-w-3xl">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">
                Engineered for shipping velocity
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] sm:text-5xl">
                Everything Canny charges enterprise rates for - built agent-first from day one.
              </h2>
            </div>

            <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {MOAT_CARDS.map(({ Icon, eyebrow, title, body }) => (
                <article
                  key={title}
                  className="flex flex-col rounded-xl border bg-card p-6 transition-colors hover:border-primary/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                      {eyebrow}
                    </span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border bg-muted/40">
                      <Icon className="h-4 w-4 text-primary" />
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-semibold tracking-tight text-foreground">{title}</h3>
                  <p className="mt-2.5 text-sm leading-6 text-muted-foreground">{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Canny Cost Calculator */}
        <LandingCannyCalculator authHref={authHref} />

        {/* 2-Minute Install & Remote MCP Setup */}
        <section id="install" className="border-b py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <div className="mx-auto max-w-3xl text-center">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">
                2-minute developer setup
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] sm:text-5xl">
                One snippet for your app. One URL for your AI stack.
              </h2>
              <p className="mt-4 text-base leading-7 text-muted-foreground">
                Paste the script once - manage form fields, changelog updates, and MCP keys remotely without ever
                redeploying your snippet.
              </p>
            </div>

            <div className="mt-12 grid gap-6 lg:grid-cols-2">
              <div className="space-y-3 rounded-2xl border bg-card p-6">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <Code2 className="h-4 w-4 text-primary" />
                    1. Drop-in Flight-Recorder Widget
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">&lt;20KB gzip</span>
                </div>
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

              <div className="space-y-3 rounded-2xl border bg-card p-6">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <Bot className="h-4 w-4 text-primary" />
                    2. Connect Remote MCP (Any Bot or IDE)
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">Streamable HTTP</span>
                </div>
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
        </section>

        {/* Transparent Flat Pricing */}
        <section id="pricing" className="border-b bg-muted/20 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <div className="mx-auto max-w-3xl text-center">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">
                Transparent flat pricing
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] sm:text-5xl">
                Unlimited tracked users on every plan.
              </h2>
              <p className="mt-4 text-base leading-7 text-muted-foreground">
                Start free with no card and no trial timer. Upgrade only when you outgrow 2 projects or 500 monthly
                submissions.
              </p>
            </div>

            <div className="mt-12 grid gap-6 lg:grid-cols-2">
              <article className="flex flex-col rounded-2xl border bg-card p-8">
                <p className="text-sm font-semibold text-foreground">Free forever</p>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-5xl font-semibold tracking-tight">${freePlan.monthlyPrice}</span>
                  <span className="text-sm text-muted-foreground">no card required</span>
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
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <Link href={authHref} className="mt-auto block pt-8">
                  <Button variant="outline" className="h-11 w-full gap-2">
                    Start free
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </article>

              <article className="relative flex flex-col rounded-2xl border-2 border-primary bg-card p-8 shadow-lg">
                <div className="absolute right-6 top-6 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground">
                  Best value vs. Canny
                </div>
                <p className="text-sm font-semibold text-primary">Pro</p>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-5xl font-semibold tracking-tight">${proPlan.monthlyPrice}</span>
                  <span className="text-sm text-muted-foreground">/ month flat</span>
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
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <Link href={proAuthHref} className="mt-auto block pt-8">
                  <Button className="h-11 w-full gap-2 font-semibold">
                    Upgrade to Pro - $19/mo
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </article>
            </div>
          </div>
        </section>

        {/* Crisp Technical FAQ */}
        <section className="border-b py-20 sm:py-24">
          <div className="mx-auto max-w-4xl px-5 sm:px-6">
            <h2 className="text-center text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
              Developer FAQ
            </h2>
            <div className="mt-10 divide-y rounded-xl border bg-card">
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
                  'Why are you so much cheaper than Canny?',
                  'Canny charges per tracked user, punishing you as adoption grows. We use modern serverless infrastructure and flat-rate pricing ($0 Free / $19 Pro) so every user can vote and submit feedback without surprise invoices.',
                ],
                [
                  'Can we migrate off Canny or keep using our existing GitHub/Linear workflow?',
                  'Yes. Connect GitHub Issues or Linear webhooks for two-way status sync, or import/query items directly via our REST API and Remote MCP tools.',
                ],
              ].map(([q, a]) => (
                <details key={q} className="group px-6 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-foreground">
                    {q}
                    <span className="font-mono text-lg text-primary transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-20 sm:py-28">
          <div className="mx-auto max-w-3xl px-5 text-center sm:px-6">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border bg-card">
              <Gauge className="h-5 w-5 text-primary" />
            </div>
            <h2 className="mt-6 text-3xl font-semibold tracking-[-0.045em] sm:text-5xl">
              Ship what your paying users actually ask for.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-muted-foreground">
              Install the &lt;20KB widget, connect your AI agents over Remote MCP, and stop paying the Canny tax.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link href={authHref}>
                <Button size="lg" className="h-11 gap-2 px-6">
                  Create free project
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/boards">
                <Button size="lg" variant="outline" className="h-11 px-6">
                  Browse public boards
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t bg-card py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-4">
            <BrandWordmark className="text-sm" />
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
