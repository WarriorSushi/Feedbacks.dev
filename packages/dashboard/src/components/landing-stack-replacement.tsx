import Link from 'next/link'

const REPLACED_TOOLS = [
  {
    slot: '01 · BUG RECORDER',
    replaces: 'Marker.io / Jam / BugHerd',
    oldPrice: '$99-$199/mo',
    summary: 'Auto-captures console errors, HTTP 504s, clicks, annotated screenshots, and PII blur.',
    accent: 'text-[#1E40AF] dark:text-sky-300',
  },
  {
    slot: '02 · FEEDBACK PORTAL',
    replaces: 'Canny / Featurebase / UserJot',
    oldPrice: '$99-$399/mo',
    summary: 'Public or private boards, JWT auto-login, duplicate merging, and Stripe MRR ranking.',
    accent: 'text-[#9E2449] dark:text-[#F79BB2]',
  },
  {
    slot: '03 · CHANGELOG',
    replaces: 'Headway / Beamer / LaunchNotes',
    oldPrice: '$29-$99/mo',
    summary: 'Hosted What\'s New feed, unread widget badge, and automatic "we fixed it" customer emails.',
    accent: 'text-[#047843] dark:text-emerald-400',
  },
  {
    slot: '04 · AI AGENT GLUE',
    replaces: 'Custom scripts + manual copy/paste',
    oldPrice: 'Hours every week',
    summary: '36-tool OAuth 2.1 Remote MCP and ready-to-paste Fix Packets for Claude Code & Cursor.',
    accent: 'text-[#6D28D9] dark:text-violet-300',
  },
] as const

const COMPARISON_ROWS = [
  ['Flight-Recorder console errors & HTTP 504 traces', 'Included', 'No', 'Yes', 'No'],
  ['Annotated screenshots + automatic PII blur & token scrub', 'Included', 'No', 'Yes', 'No'],
  ['Zero-install shareable bug links (/report/<token>)', 'Included', 'No', 'Limited', 'No'],
  ['Automatic Stripe & Dodo customer MRR ranking', 'Included', '$399+/mo', 'No', 'No'],
  ['AI Signals that merge duplicate reports into 1 issue', 'Included', 'Add-on', 'No', 'No'],
  ['36-tool Remote MCP + AI Fix Packets (Claude / Cursor)', 'Included', 'Partial', 'Partial', 'No'],
  ['Public or Private boards (Password, Domain, JWT SSO)', 'Included', '$99+/mo', 'No', 'No'],
  ['Hosted What\'s New changelog + auto ship emails', 'Included', 'Higher tier', 'No', 'Yes'],
  ['2-way GitHub, Linear, Jira & Slack /feedbacks sync', 'Included', 'Higher tier', 'Yes', 'No'],
  ['365-day URL friction heatmaps & revenue analytics', 'Included', 'No', 'No', 'No'],
  ['Unlimited customers, feedbacks & team seats', 'Included', 'Metered', 'Per seat', 'Per seat'],
] as const

export function LandingStackReplacement({ authHref }: { authHref: string }) {
  return (
    <section
      id="stack-compare"
      className="border-b-[1.5px] border-border bg-background px-4 py-14 sm:px-8 sm:py-20"
    >
      <div className="mx-auto max-w-[1080px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-[700px]">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#9E2449] dark:text-[#F79BB2]">
              <span className="h-2 w-2 rounded-full bg-[#F386A1]" aria-hidden="true" />
              One engine instead of four bills
            </div>
            <h2 className="mt-2 font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
              Everything you need from bug report to shipped fix.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              Most teams stitch together a bug tool, a feedback portal, a changelog widget, and manual AI prompts.
              Here is every piece <strong className="text-foreground">feedbacks.dev</strong> replaces out of the box.
            </p>
          </div>
          <div className="border-[1.5px] border-border bg-card px-4 py-3 font-mono text-xs shadow-[3px_3px_0_rgba(26,26,26,0.12)]">
            <div className="text-[10px] uppercase text-muted-foreground">Typical 4-tool stack</div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-sm font-bold text-[#C92A2A] line-through dark:text-rose-400">$298-$728+/mo</span>
              <span className="text-muted-foreground">&rarr;</span>
              <span className="text-base font-extrabold text-[#047843] dark:text-emerald-400">$19/mo</span>
            </div>
          </div>
        </div>

        {/* 4-to-1 Visual Consolidation Cards */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {REPLACED_TOOLS.map((item) => (
            <article
              key={item.slot}
              className="flex flex-col justify-between border-[1.5px] border-border bg-card p-4 shadow-[0_10px_28px_-16px_rgba(26,26,26,0.18)]"
            >
              <div>
                <div className={`font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${item.accent}`}>
                  {item.slot}
                </div>
                <h3 className="mt-1.5 text-[14.5px] font-bold leading-snug text-foreground">
                  Replaces {item.replaces}
                </h3>
                <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
                  {item.summary}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 font-mono text-[10.5px]">
                <span className="text-[#C92A2A] line-through dark:text-rose-400">{item.oldPrice}</span>
                <span className="font-bold text-[#047843] dark:text-emerald-400">Included ✓</span>
              </div>
            </article>
          ))}
        </div>

        {/* Extensive Feature-by-Feature Comparison Table */}
        <p className="mt-6 font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-muted-foreground sm:hidden">
          Swipe table horizontally to compare all tools &rarr;
        </p>
        <div className="mt-2 overflow-x-auto border-[1.5px] border-border bg-card shadow-[0_14px_36px_-14px_rgba(26,26,26,0.16)] sm:mt-7">
          <div className="min-w-[660px]">
            <div className="grid grid-cols-[1.6fr_0.75fr_0.65fr_0.65fr_0.65fr] items-center gap-2 border-b-[1.5px] border-border bg-[#F2F2EC] px-5 py-3 font-mono text-[10.5px] font-bold uppercase tracking-[0.05em] dark:bg-surface-soft">
              <span className="text-foreground">Capability</span>
              <span className="text-center text-[#9E2449] dark:text-[#F79BB2]">feedbacks.dev ($19)</span>
              <span className="text-center text-muted-foreground">Feedback Boards</span>
              <span className="text-center text-muted-foreground">Bug Tools</span>
              <span className="text-center text-muted-foreground">Changelogs</span>
            </div>

            <div className="divide-y divide-border/60 text-[13px]">
              {COMPARISON_ROWS.map(([capability, us, boards, bugs, changelogs]) => (
                <div
                  key={capability}
                  className="grid grid-cols-[1.6fr_0.75fr_0.65fr_0.65fr_0.65fr] items-center gap-2 px-5 py-3 transition-colors hover:bg-surface-raised/50"
                >
                  <span className="font-medium text-foreground">{capability}</span>
                  <span className="text-center font-mono text-[11.5px] font-extrabold text-[#047843] dark:text-emerald-400">
                    ✓ {us}
                  </span>
                  <span className="text-center font-mono text-[11px] text-muted-foreground">{boards}</span>
                  <span className="text-center font-mono text-[11px] text-muted-foreground">{bugs}</span>
                  <span className="text-center font-mono text-[11px] text-muted-foreground">{changelogs}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* High-Conversion Switcher Bar */}
        <div className="mt-5 flex flex-col items-start justify-between gap-4 border-[1.5px] border-border bg-[#F2F2EC] p-5 dark:bg-surface-soft sm:flex-row sm:items-center sm:p-6">
          <div>
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#047843] dark:text-emerald-400">
              Zero migration headache
            </p>
            <p className="mt-1 text-[14.5px] font-semibold text-foreground">
              Already on Canny, Featurebase, or GitHub Issues? Import your posts, history, and statuses in 1 click.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href={authHref} className="lp-btn-3d lp-btn-primary">
              Switch in 5 Minutes &rarr;
            </Link>
            <Link href="/canny-alternative" className="lp-btn-3d lp-btn-sm">
              Compare vs Canny
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
