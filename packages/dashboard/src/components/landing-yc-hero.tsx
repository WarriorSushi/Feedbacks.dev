'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  Bot,
  Check,
  Code2,
  Cpu,
  DollarSign,
  Rocket,
  Sparkles,
  Terminal,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

const STAGES = [
  {
    id: 'widget',
    step: '01',
    label: 'Flight-Recorder Widget',
    summary: 'Under 20KB gzip. Auto-captures console errors, failed API calls, breadcrumbs, viewport screenshot, and customer MRR.',
    icon: Terminal,
  },
  {
    id: 'signals',
    step: '02',
    label: 'MRR-Ranked Signals',
    summary: 'Duplicate reports cluster automatically and rank by real revenue impact - not noisy anonymous upvotes.',
    icon: Sparkles,
  },
  {
    id: 'mcp',
    step: '03',
    label: 'Remote MCP Hub',
    summary: 'ChatGPT, Claude, Cursor, and your support bots ping /api/mcp directly with scoped Bearer keys.',
    icon: Bot,
  },
  {
    id: 'ship',
    step: '04',
    label: 'Agent Fix → Shipped',
    summary: 'Copy an executable Agent Fix Spec or sync Linear/GitHub closes to auto-draft a changelog and notify users.',
    icon: Rocket,
  },
] as const

type StageId = (typeof STAGES)[number]['id']

export function LandingYcHero({ authHref }: { authHref: string }) {
  const [activeStage, setActiveStage] = React.useState<StageId>('mcp')

  return (
    <section className="relative overflow-hidden border-b bg-background">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,hsl(var(--primary)/0.14),transparent)]"
      />
      <div className="relative mx-auto max-w-7xl px-5 pb-20 pt-14 sm:px-6 sm:pt-20 lg:pb-24">
        {/* Eyebrow */}
        <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground shadow-sm">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>Hosted Remote MCP · Flight-Recorder Widget · $19/mo flat (unlimited tracked users)</span>
          </div>

          <h1 className="mt-7 text-balance text-4xl font-semibold tracking-[-0.045em] text-foreground sm:text-6xl lg:text-[64px] lg:leading-[1.04]">
            The feedback engine built for teams who ship with AI.
          </h1>

          <p className="mt-6 max-w-2xl text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
            Canny charges $399+/mo just to host a passive voting board.{' '}
            <span className="font-medium text-foreground">feedbacks.dev</span> captures bugs with console &amp; network
            telemetry in a &lt;20KB widget, clusters requests by customer MRR, and exposes everything to your chatbots &amp;
            coding agents over <span className="font-mono text-sm text-foreground">Remote MCP</span>.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href={authHref}>
              <Button size="lg" className="h-11 gap-2 px-6 text-sm font-semibold">
                Start free - no card required
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="#canny-calculator">
              <Button size="lg" variant="outline" className="h-11 px-6 text-sm font-medium">
                Compare vs. Canny pricing
              </Button>
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-primary" />Zero per-tracked-user fees</span>
            <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-primary" />19.8KB gzip widget + Flight Recorder</span>
            <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-primary" />Streamable HTTP MCP included on Free</span>
          </div>
        </div>

        {/* Interactive 4-Stage Product Showcase */}
        <div className="mx-auto mt-14 max-w-6xl overflow-hidden rounded-2xl border bg-card shadow-xl">
          {/* Stage Tabs */}
          <div className="grid border-b bg-muted/30 sm:grid-cols-2 lg:grid-cols-4">
            {STAGES.map((stage) => {
              const Icon = stage.icon
              const active = activeStage === stage.id
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setActiveStage(stage.id)}
                  className={`flex flex-col gap-1.5 border-b p-4 text-left transition-colors last:border-b-0 sm:border-r lg:border-b-0 lg:last:border-r-0 ${
                    active
                      ? 'bg-card text-foreground shadow-[inset_0_-2px_0_hsl(var(--primary))]'
                      : 'text-muted-foreground hover:bg-card/60 hover:text-foreground'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-primary">{stage.step}</span>
                    <Icon className={`h-4 w-4 ${active ? 'text-primary' : 'text-muted-foreground'}`} />
                  </div>
                  <p className="text-sm font-semibold">{stage.label}</p>
                  <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{stage.summary}</p>
                </button>
              )
            })}
          </div>

          {/* Interactive Stage Canvas */}
          <div className="grid gap-6 p-6 lg:grid-cols-12 lg:p-8">
            {activeStage === 'widget' && (
              <>
                <div className="space-y-4 lg:col-span-6">
                  <Badge variant="outline" className="font-mono text-[11px]">
                    1-line embed + optional identify()
                  </Badge>
                  <h3 className="text-xl font-semibold tracking-tight">
                    Stop getting &ldquo;it didn&apos;t work&rdquo; reports with zero context.
                  </h3>
                  <p className="text-sm leading-6 text-muted-foreground">
                    Our sub-20KB vanilla script ships a privacy-scrubbed Flight Recorder. When a user submits a bug, you
                    automatically receive their last console errors, failed HTTP calls, click breadcrumbs, viewport
                    screenshot, and customer MRR.
                  </p>
                  <pre className="overflow-x-auto rounded-xl border bg-zinc-950 p-4 font-mono text-xs leading-6 text-zinc-200">
{`<script src="https://app.feedbacks.dev/widget/latest.js"
  data-project="fb_pub_9a82c4..." defer></script>

<script>
  window.Feedbacks?.identify({
    userId: user.id,
    company: "Acme Corp",
    plan: "enterprise",
    mrr: 1400
  });
</script>`}
                  </pre>
                </div>
                <div className="space-y-3 rounded-xl border bg-muted/25 p-5 lg:col-span-6">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">Captured automatically on submit</span>
                    <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">Acme Corp · $1,400/mo</Badge>
                  </div>
                  <div className="rounded-lg border border-rose-500/25 bg-rose-500/5 p-3 font-mono text-xs">
                    <p className="text-[10px] font-semibold uppercase text-rose-500">Console Error</p>
                    <p className="mt-1 text-foreground">TypeError: Cannot read properties of undefined (reading &apos;rows&apos;)</p>
                  </div>
                  <div className="rounded-lg border bg-card p-3 font-mono text-xs">
                    <p className="text-[10px] font-semibold uppercase text-amber-600">Failed Network Call</p>
                    <div className="mt-1 flex items-center justify-between">
                      <span>POST /api/reports/export-csv</span>
                      <span className="font-semibold text-rose-500">HTTP 504 · 12,040ms</span>
                    </div>
                  </div>
                  <div className="rounded-lg border bg-card p-3 font-mono text-xs text-muted-foreground">
                    <p className="text-[10px] font-semibold uppercase text-foreground">Breadcrumbs</p>
                    <p className="mt-1">1. [navigation] /billing/invoices</p>
                    <p>2. [click] button: Export 2026 CSV</p>
                  </div>
                </div>
              </>
            )}

            {activeStage === 'signals' && (
              <>
                <div className="space-y-4 lg:col-span-5">
                  <Badge variant="outline" className="font-mono text-[11px]">
                    Impact = Volume × MRR × Urgency
                  </Badge>
                  <h3 className="text-xl font-semibold tracking-tight">
                    Know which 3 issues actually move revenue.
                  </h3>
                  <p className="text-sm leading-6 text-muted-foreground">
                    Instead of 40 duplicate inbox rows, feedbacks.dev clusters incoming widget reports, public board
                    votes, and chatbot submissions into canonical Signals weighted by paying customer MRR.
                  </p>
                  <div className="rounded-xl border bg-muted/30 p-4 text-xs text-muted-foreground">
                    <p className="font-semibold text-foreground">Instant Duplicate Deflection</p>
                    <p className="mt-1 leading-5">
                      When users or chatbots submit an already-tracked request, feedbacks.dev links their MRR &amp; +1 vote
                      to the existing cluster automatically.
                    </p>
                  </div>
                </div>
                <div className="space-y-2.5 lg:col-span-7">
                  {[
                    {
                      title: 'CSV export times out on >10k rows',
                      category: 'Bug',
                      reports: 14,
                      mrr: '$6,800/mo',
                      impact: 96,
                      traces: '9 console traces',
                    },
                    {
                      title: 'SAML SSO & SCIM seat provisioning',
                      category: 'Idea',
                      reports: 8,
                      mrr: '$11,200/mo',
                      impact: 91,
                      traces: '3 Enterprise asks',
                    },
                    {
                      title: 'Webhook retry backoff visibility in UI',
                      category: 'Idea',
                      reports: 11,
                      mrr: '$2,150/mo',
                      impact: 74,
                      traces: 'Public board #42',
                    },
                  ].map((sig) => (
                    <div key={sig.title} className="flex flex-col gap-2 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={sig.category === 'Bug' ? 'destructive' : 'secondary'} className="text-[10px]">
                            {sig.category}
                          </Badge>
                          <span className="text-sm font-semibold">{sig.title}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {sig.reports} reports · {sig.traces}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <DollarSign className="h-3 w-3" />
                          {sig.mrr}
                        </span>
                        <span className="font-mono text-xs font-semibold text-muted-foreground">
                          Score {sig.impact}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {activeStage === 'mcp' && (
              <>
                <div className="space-y-4 lg:col-span-6">
                  <Badge variant="outline" className="font-mono text-[11px]">
                    POST https://app.feedbacks.dev/api/mcp
                  </Badge>
                  <h3 className="text-xl font-semibold tracking-tight">
                    Give your chatbots &amp; AI coding agents live access with scoped MCP keys.
                  </h3>
                  <p className="text-sm leading-6 text-muted-foreground">
                    Issue separate least-privilege keys for your Support Chatbot (check known issues + submit deduplicated
                    feedback), Claude Code / Cursor (pull bug telemetry &amp; fix specs), or ChatGPT (weekly MRR digests).
                  </p>
                  <pre className="overflow-x-auto rounded-xl border bg-zinc-950 p-4 font-mono text-xs leading-6 text-zinc-200">
{`# Connect Claude Code in 1 command (zero local package)
claude mcp add --transport http feedbacks \\
  https://app.feedbacks.dev/api/mcp \\
  --header "Authorization: Bearer fb_live_bot_8f3a..."

# Scoped Presets:
# • Support Chatbot  -> check_known_issues, submit_or_upvote_feedback
# • Coding Agent     -> get_agent_fix_packet, list_top_signals
# • Analytics Bot    -> get_analytics_summary (read-only)`}
                  </pre>
                </div>
                <div className="space-y-3 rounded-xl border bg-zinc-950 p-5 font-mono text-xs text-zinc-200 lg:col-span-6">
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5 text-[11px] text-zinc-400">
                    <span className="flex items-center gap-1.5"><Cpu className="h-3.5 w-3.5 text-emerald-400" /> Live MCP Tool Response</span>
                    <span className="text-emerald-400">200 OK · 42ms</span>
                  </div>
                  <pre className="overflow-x-auto leading-5 text-zinc-300">
{`// Support bot calls: check_known_issues("csv export fails")
{
  "known_issue_found": true,
  "matches": [{
    "id": "fb_941c",
    "status": "in_progress",
    "votes": 14,
    "official_replies": [
      "Streaming exporter is in staging - shipping Thursday."
    ]
  }],
  "chatbot_guidance": "Share status with user or call submit_or_upvote_feedback to attach their MRR."
}`}
                  </pre>
                </div>
              </>
            )}

            {activeStage === 'ship' && (
              <>
                <div className="space-y-4 lg:col-span-6">
                  <Badge variant="outline" className="font-mono text-[11px]">
                    Feedback → Agent PR → Linear/GitHub → Changelog
                  </Badge>
                  <h3 className="text-xl font-semibold tracking-tight">
                    Close the loop from user report to shipped release note automatically.
                  </h3>
                  <p className="text-sm leading-6 text-muted-foreground">
                    Every signal and bug compiles into a structured Agent Fix Packet for Claude Code, Cursor, or Devin.
                    When your Linear or GitHub issue closes, feedbacks.dev marks the signal shipped, drafts your
                    What&apos;s New release note, and notifies every customer who asked.
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {[
                      '1-click Agent Fix Spec (Markdown + JSON)',
                      '2-way Linear & GitHub status sync',
                      'In-app What’s New changelog widget',
                      'Automatic public reply & voter notify',
                    ].map((line) => (
                      <div key={line} className="flex items-center gap-2 rounded-lg border bg-muted/25 px-3 py-2.5 text-xs font-medium">
                        <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                        {line}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-3 rounded-xl border bg-muted/25 p-5 lg:col-span-6">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-semibold"><Code2 className="h-4 w-4 text-primary" /> Automated Loop Closure</span>
                    <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">Shipped</Badge>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="rounded-lg border bg-card p-3">
                      <p className="font-medium text-foreground">1. Linear ENG-412 moved to Done</p>
                      <p className="text-muted-foreground">Webhook verified via HMAC-SHA256</p>
                    </div>
                    <div className="rounded-lg border bg-card p-3">
                      <p className="font-medium text-foreground">2. 14 linked feedback items marked Shipped</p>
                      <p className="text-muted-foreground">$6,800/mo impacted MRR closed automatically</p>
                    </div>
                    <div className="rounded-lg border bg-card p-3">
                      <p className="font-medium text-foreground">3. What&apos;s New release note drafted &amp; voters notified</p>
                      <p className="text-muted-foreground">&ldquo;Streaming CSV exports now handle 100k+ rows in under 2s.&rdquo;</p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
