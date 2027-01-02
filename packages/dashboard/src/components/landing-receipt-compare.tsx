import Link from 'next/link'

const RECEIPTS = [
  { label: '1. Bug Recorder (Marker.io / Jam)', cost: '$199/mo' },
  { label: '2. Feedback Board (Canny / Featurebase)', cost: '$399/mo' },
  { label: '3. Changelog Tool (Beamer / Headway)', cost: '$99/mo' },
  { label: '4. Copying bugs into Claude / Cursor', cost: '5 hrs/wk' },
] as const

const INCLUDED_PILLARS = [
  'Bug Black-Box Recorder',
  'Public & Private Boards',
  "What's New Changelog",
  '36-Tool AI Coding MCP',
] as const

export function LandingReceiptCompare({ authHref }: { authHref: string }) {
  return (
    <section
      id="one-tool"
      className="border-b-[1.5px] border-border bg-background px-4 py-14 sm:px-8 sm:py-20"
    >
      <div className="mx-auto max-w-[1080px]">
        <h2 className="font-display text-[clamp(1.85rem,3.9vw,3rem)] font-bold leading-[1.03] tracking-[-0.04em] text-foreground">
          Why pay 4 separate bills when 1 tool does it all?
        </h2>
        <p className="mt-2.5 max-w-[660px] text-[15px] leading-relaxed text-muted-foreground">
          Most SaaS teams stitch together four disconnected tools and four logins.{' '}
          <strong className="text-foreground">feedbacks.dev</strong> snaps all four into one flat-rate engine.
        </p>

        <div className="mt-8 grid items-center gap-6 lg:grid-cols-[1fr_auto_1.05fr]">
          {/* Left: 4 Overpriced Receipts */}
          <div>
            <div className="mb-2.5 font-mono text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#C92A2A] dark:text-rose-400">
              What most teams pay today
            </div>
            <div className="grid gap-2.5">
              {RECEIPTS.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3 border-[1.5px] border-dashed border-border bg-card px-4 py-3 font-mono text-[12px]"
                >
                  <span className="min-w-0 font-medium text-foreground">{item.label}</span>
                  <span className="shrink-0 font-extrabold text-[#C92A2A] dark:text-rose-400">
                    {item.cost}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between gap-3 border-2 border-[#C92A2A] bg-[#C92A2A]/10 px-4 py-3 font-mono text-[13px] font-extrabold text-[#C92A2A] dark:border-rose-400 dark:text-rose-300">
                <span>TOTAL (4 LOGINS)</span>
                <span className="line-through">$697/mo</span>
              </div>
            </div>
          </div>

          {/* Center VS */}
          <div className="mx-auto flex h-11 w-11 items-center justify-center border-[1.5px] border-border bg-card font-mono text-sm font-extrabold text-foreground shadow-[3px_3px_0_rgba(26,26,26,0.16)]">
            VS
          </div>

          {/* Right: 1 Glowing All-in-One Box */}
          <div className="border-2 border-[#047843] bg-[#03A658]/10 p-6 shadow-[6px_6px_0_#047843] dark:border-emerald-400 dark:bg-emerald-500/12 dark:shadow-[6px_6px_0_rgba(52,211,153,0.45)] sm:p-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-mono text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#046C3A] dark:text-emerald-300">
                ONE TOOL · ONE LOGIN
              </span>
              <span className="font-display text-3xl font-extrabold tracking-[-0.04em] text-[#046C3A] dark:text-emerald-300">
                $19/mo
              </span>
            </div>

            <div className="mt-1.5 text-[19px] font-extrabold tracking-[-0.02em] text-foreground">
              <span className="text-[#9E2449] dark:text-[#F79BB2]">feedbacks</span>.dev Pro includes all 4:
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {INCLUDED_PILLARS.map((pillar) => (
                <div
                  key={pillar}
                  className="flex items-center gap-2 border-[1.5px] border-[#047843]/70 bg-card px-3 py-2.5 text-[12.5px] font-bold text-foreground dark:border-emerald-400/50"
                >
                  <span className="font-mono font-extrabold text-[#047843] dark:text-emerald-400">✓</span>
                  <span>{pillar}</span>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#047843]/25 pt-4">
              <span className="font-mono text-[11px] font-bold text-[#046C3A] dark:text-emerald-300">
                + 1-click import from Canny, Featurebase &amp; GitHub
              </span>
              <Link href={authHref} className="lp-btn-3d lp-btn-sm lp-btn-primary">
                Start Free &rarr;
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
