import Link from 'next/link'

type CellKind = 'yes' | 'no' | 'pay'

interface CompareRow {
  feature: string
  us: string
  canny: { text: string; kind: CellKind }
  featurebase: { text: string; kind: CellKind }
  marker: { text: string; kind: CellKind }
}

const SCORECARD_ROWS: readonly CompareRow[] = [
  {
    feature: 'Auto-records broken code & errors',
    us: '✓ Included',
    canny: { text: '✕ Missing', kind: 'no' },
    featurebase: { text: '✕ Missing', kind: 'no' },
    marker: { text: '✓ Yes', kind: 'yes' },
  },
  {
    feature: 'Blurs passwords & emails in screenshots',
    us: '✓ Included',
    canny: { text: '✕ Missing', kind: 'no' },
    featurebase: { text: '✕ Missing', kind: 'no' },
    marker: { text: '✕ Missing', kind: 'no' },
  },
  {
    feature: 'Public & private feedback board',
    us: '✓ Included',
    canny: { text: '✓ Yes', kind: 'yes' },
    featurebase: { text: '✓ Yes', kind: 'yes' },
    marker: { text: '✕ Missing', kind: 'no' },
  },
  {
    feature: 'Ranks bugs by customer Stripe MRR',
    us: '✓ Included',
    canny: { text: '$$$ $399+', kind: 'pay' },
    featurebase: { text: '$$$ Add-on', kind: 'pay' },
    marker: { text: '✕ Missing', kind: 'no' },
  },
  {
    feature: 'Sends fixes straight to Claude / Cursor',
    us: '✓ 36 MCP tools',
    canny: { text: '✕ Basic', kind: 'no' },
    featurebase: { text: '✕ Basic', kind: 'no' },
    marker: { text: '✕ Missing', kind: 'no' },
  },
  {
    feature: 'Emails customers when you ship',
    us: '✓ Included',
    canny: { text: '$$$ Higher tier', kind: 'pay' },
    featurebase: { text: '✓ Yes', kind: 'yes' },
    marker: { text: '✕ Missing', kind: 'no' },
  },
  {
    feature: '365-day URL friction & revenue analytics',
    us: '✓ Included',
    canny: { text: '✕ Missing', kind: 'no' },
    featurebase: { text: '✕ Missing', kind: 'no' },
    marker: { text: '✕ Missing', kind: 'no' },
  },
  {
    feature: 'Unlimited customers & team seats',
    us: '✓ Forever',
    canny: { text: '✕ Metered', kind: 'no' },
    featurebase: { text: '✕ Per seat', kind: 'no' },
    marker: { text: '✕ Per seat', kind: 'no' },
  },
]

function Pill({ text, kind }: { text: string; kind: CellKind }) {
  if (kind === 'yes') {
    return (
      <span className="inline-block border border-[#047843]/45 bg-[#03A658]/14 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[#046C3A] dark:border-[#34D399]/60 dark:bg-[#103023] dark:text-[#6EE7B7]">
        {text}
      </span>
    )
  }
  if (kind === 'pay') {
    return (
      <span className="inline-block border border-[#B45309]/45 bg-[#F59E0B]/16 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#92400E] dark:border-[#FBBF24]/55 dark:bg-[#332612] dark:text-[#FDE68A]">
        {text}
      </span>
    )
  }
  return (
    <span className="inline-block border border-[#C92A2A]/40 bg-[#C92A2A]/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#991B1B] dark:border-[#FB7185]/55 dark:bg-[#381A22] dark:text-[#FDA4AF]">
      {text}
    </span>
  )
}

export function LandingStackReplacement({ authHref }: { authHref: string }) {
  return (
    <section
      id="stack-compare"
      className="border-b-[1.5px] border-border bg-background px-4 py-14 sm:px-8 sm:py-20"
    >
      <div className="mx-auto max-w-[1080px]">
        <div className="max-w-[700px]">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#9E2449] dark:text-[#F79BB2]">
            <span className="h-2 w-2 rounded-full bg-[#F386A1]" aria-hidden="true" />
            Side-by-side named comparison
          </div>
          <h2 className="mt-2 font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
            How feedbacks.dev stacks up against named competitors.
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            No vague labels. Compare <strong className="text-foreground">feedbacks.dev ($19/mo)</strong> directly against Canny, Featurebase, and Marker.io.
          </p>
        </div>

        <p className="mt-6 font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-muted-foreground sm:hidden">
          Swipe table to compare all 4 tools &rarr;
        </p>

        <div className="mt-2 overflow-x-auto border-2 border-border bg-card shadow-[0_14px_36px_-14px_rgba(26,26,26,0.16)] sm:mt-7">
          <table className="w-full min-w-[660px] border-collapse text-left">
            <thead>
              <tr className="border-b-2 border-border bg-[#F2F2EC] font-mono text-[11px] font-extrabold uppercase tracking-[0.04em] dark:bg-surface-soft">
                <th scope="col" className="px-5 py-3.5 text-foreground">What you get</th>
                <th scope="col" className="bg-[#FCE7ED] px-4 py-3.5 text-center text-[#9E2449] dark:bg-[#31202A] dark:text-[#F9B4C6]">
                  feedbacks.dev ($19)
                </th>
                <th scope="col" className="px-4 py-3.5 text-center text-muted-foreground">Canny ($399+)</th>
                <th scope="col" className="px-4 py-3.5 text-center text-muted-foreground">Featurebase ($225+)</th>
                <th scope="col" className="px-4 py-3.5 text-center text-muted-foreground">Marker.io ($199)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-[13.5px]">
              {SCORECARD_ROWS.map((row) => (
                <tr key={row.feature} className="transition-colors hover:bg-surface-raised/50">
                  <th scope="row" className="px-5 py-3.5 font-semibold text-foreground">
                    {row.feature}
                  </th>
                  <td className="bg-[#FCE7ED]/40 px-4 py-3.5 text-center dark:bg-[#231B21]">
                    <Pill text={row.us} kind="yes" />
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <Pill text={row.canny.text} kind={row.canny.kind} />
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <Pill text={row.featurebase.text} kind={row.featurebase.kind} />
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <Pill text={row.marker.text} kind={row.marker.kind} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* High-Conversion Switcher Bar */}
        <div className="mt-5 flex flex-col items-start justify-between gap-4 border-[1.5px] border-border bg-[#F2F2EC] p-5 dark:bg-surface-soft sm:flex-row sm:items-center sm:p-6">
          <div>
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#047843] dark:text-emerald-400">
              Switch without losing a single post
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
              Deep-Dive vs Canny
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
