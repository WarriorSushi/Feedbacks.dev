import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'
import { PLAN_MATRIX } from '@feedbacks/shared'
import { Button } from '@/components/ui/button'
import { MarketingAcquisitionShell, MarketingFinalCta } from '@/components/marketing-acquisition-shell'
import { publicEnv } from '@/lib/public-env'
import { SITE_ORIGIN } from '@/lib/site'

const authHref = `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/auth`
const proPlan = PLAN_MATRIX.pro
const canonicalPath = '/userjot-alternative'

export const metadata: Metadata = {
  title: 'UserJot Alternative - Flight-Recorder Telemetry + $19/mo White-Label & SSO',
  description:
    'Compare feedbacks.dev vs UserJot. Both offer flat pricing and MCP, but only feedbacks.dev attaches console errors, failed HTTP traces, annotated screenshots, and verified MRR, plus branding removal, webhooks, and JWT SSO at $19/mo instead of $99–$119/mo.',
  alternates: { canonical: canonicalPath },
  openGraph: {
    type: 'article',
    url: `${SITE_ORIGIN}${canonicalPath}`,
    siteName: 'feedbacks.dev',
    title: 'UserJot vs feedbacks.dev',
    description: 'Flight-Recorder bug telemetry + MRR Signals + branding removal, webhooks & JWT SSO for $19/mo flat.',
  },
}

const ROWS = [
  ['Entry paid tier (branding removal + SSO + webhooks)', `$${proPlan.monthlyPrice}/mo flat ($${proPlan.yearlyMonthlyPrice}/mo annual) - ALL included`, 'Pro tier: $99/mo annual ($119/mo monthly)'],
  ['Flight-Recorder bug telemetry', 'Console errors, HTTP 504 traces, breadcrumbs & PII-blurred screenshots', 'Not included (board & chat prose only)'],
  ['MRR-weighted AI Signals', 'Stripe/Dodo auto-MRR + JWT-verified revenue ranking', 'No MRR revenue signal ranking'],
  ['Outbound webhooks', 'Included on Free (unlimited on $19 Pro)', 'Gated at $99–$119/mo Pro'],
  ['Private / internal boards', `Included on $${proPlan.monthlyPrice}/mo Pro`, 'Starter ($32–$39/mo)'],
  ['Remote MCP for coding agents', '36 tools + OAuth 2.1 + executable Agent Fix Packets (Free & Pro)', '109 tools (no Flight-Recorder telemetry payloads)'],
  ['Zero-install Capture Links', '3 free / unlimited Pro', 'Not included'],
] as const

export default function UserJotAlternativePage() {
  return (
    <MarketingAcquisitionShell>
      <section className="landing-section landing-section-warm border-b py-16 sm:py-24">
        <div className="mx-auto max-w-5xl px-5 sm:px-6 text-center">
          <p className="text-sm font-semibold text-primary">A UserJot alternative built for real debugging</p>
          <h1 className="mt-4 text-[2.5rem] font-semibold leading-[1.03] tracking-[-0.05em] sm:text-[4rem]">
            Both have flat pricing and MCP. Only one sends your agent the stack trace.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            UserJot is great for simple voting boards, but locks branding removal, webhooks, and JWT SSO behind $99–$119/mo and lacks Flight-Recorder telemetry. feedbacks.dev includes every single one at ${proPlan.monthlyPrice}/mo flat.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg"><Link href={authHref}>Start Free <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/pricing">See Full Pricing</Link></Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Independent comparison based on public pricing. feedbacks.dev is not affiliated with UserJot.</p>
        </div>
      </section>

      <section className="border-b bg-background py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-5 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">Side-by-side comparison</h2>
          <p className="mt-5 font-mono text-[11px] text-muted-foreground sm:hidden">
            Swipe table horizontally to compare all columns &rarr;
          </p>
          <div className="mt-2 overflow-x-auto border border-border bg-card sm:mt-6">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead className="bg-surface-raised font-mono text-xs uppercase">
                <tr>
                  <th className="border-b border-border px-3 py-3 sm:px-4">Decision point</th>
                  <th className="border-b border-border bg-primary/[0.06] px-3 py-3 text-primary sm:px-4">feedbacks.dev</th>
                  <th className="border-b border-border px-3 py-3 sm:px-4">UserJot</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map(([label, us, them]) => (
                  <tr key={label} className="border-b border-border/30 last:border-0">
                    <td className="px-3 py-3.5 font-medium sm:px-4 sm:py-4">{label}</td>
                    <td className="bg-primary/[0.06] px-3 py-3.5 font-medium sm:px-4 sm:py-4"><Check className="mr-1.5 inline h-4 w-4 text-primary" />{us}</td>
                    <td className="px-3 py-3.5 text-muted-foreground sm:px-4 sm:py-4">{them}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <MarketingFinalCta
        title="Upgrade to real Flight-Recorder telemetry at $19/mo flat."
        body="Bring your existing CSV export over in 1 click and hand your coding agents stack traces, HTTP 504s, and verified MRR instead of vague prose."
        secondaryHref="/docs/api/mcp"
        secondaryLabel="Inspect MCP docs"
      />
    </MarketingAcquisitionShell>
  )
}
