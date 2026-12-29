'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowRight, Check, Minus } from 'lucide-react'

function estimateLegacyBoardMonthly(trackedUsers: number): number {
  if (trackedUsers <= 100) return 99
  if (trackedUsers <= 500) return 399
  if (trackedUsers <= 1000) return 599
  if (trackedUsers <= 2500) return 899
  return 1299
}

export function LandingCannyCalculator({ authHref }: { authHref: string }) {
  const [trackedUsers, setTrackedUsers] = React.useState(500)
  const legacyMonthly = estimateLegacyBoardMonthly(trackedUsers)
  const feedbacksMonthly = 19
  const annualSavings = (legacyMonthly - feedbacksMonthly) * 12
  const legacyBarPct = Math.min(100, Math.round((legacyMonthly / 1299) * 100))
  const flatBarPct = Math.max(4, Math.round((feedbacksMonthly / 1299) * 100))

  return (
    <section
      id="pricing-calculator"
      className="relative overflow-hidden border-b border-white/10 bg-[#09090C] py-20 text-[#F8F8F2] sm:py-28"
    >
      {/* Subtle spectral top hairline bridging sections */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{
          backgroundImage: 'linear-gradient(90deg, transparent 5%, #F386A1 30%, #8B6ECD 52%, #09AEA1 75%, transparent 95%)',
        }}
      />

      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-3xl">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-flamingo">
            [03] NO TRACKED-USER TAX
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold leading-[0.98] tracking-[-0.04em] text-white sm:text-5xl">
            Flat rate forever. Watch the gap grow.
          </h2>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          {/* Left Visual Bar Calculator */}
          <div className="flex flex-col justify-between border border-white/12 bg-[#101018] p-6 sm:p-8 lg:col-span-7">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9292A6]">
                  Active tracked voters &amp; commenters
                </p>
                <p className="mt-1 font-display text-4xl font-bold tabular-nums tracking-[-0.03em] text-white">
                  {trackedUsers.toLocaleString('en-US')} users
                </p>
              </div>
              <span className="border border-live/45 bg-live/15 px-3 py-1 font-mono text-xs font-bold text-[#8EF0BF]">
                SAVE ${annualSavings.toLocaleString('en-US')}/YR
              </span>
            </div>

            <div className="mt-7">
              <input
                type="range"
                min={50}
                max={3000}
                step={50}
                value={trackedUsers}
                onChange={(e) => setTrackedUsers(Number(e.target.value))}
                aria-label="Active tracked users"
                className="h-2 w-full cursor-pointer appearance-none bg-white/10 accent-[#F386A1]"
              />
              <div className="mt-2 flex justify-between font-mono text-[11px] text-[#7D7D92]">
                <span>50</span>
                <span>500</span>
                <span>1,000</span>
                <span>2,000</span>
                <span>3,000+</span>
              </div>
            </div>

            {/* Visual proportional bar comparison */}
            <div className="mt-8 space-y-5">
              <div>
                <div className="mb-2 flex items-baseline justify-between font-mono text-xs">
                  <span className="text-[#9E9EB2]">Legacy feedback boards</span>
                  <span className="font-bold text-[#F87171] tabular-nums line-through">${legacyMonthly}/mo</span>
                </div>
                <div className="h-5 w-full bg-white/[0.06]">
                  <div
                    className="h-full bg-gradient-to-r from-[#E74836]/75 to-[#F3A65E]/80 transition-all duration-300"
                    style={{ width: `${legacyBarPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-baseline justify-between font-mono text-xs">
                  <span className="font-semibold text-white">feedbacks.dev Pro</span>
                  <span className="font-bold text-[#8EF0BF] tabular-nums">${feedbacksMonthly}/mo flat</span>
                </div>
                <div className="h-5 w-full bg-white/[0.06]">
                  <div
                    className="h-full bg-gradient-to-r from-[#F386A1] to-[#09AEA1] transition-all duration-300"
                    style={{ width: `${flatBarPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Capability Matrix */}
          <div className="flex flex-col justify-between border border-white/12 bg-[#101018] p-6 lg:col-span-5">
            <div>
              <div className="mb-2 grid grid-cols-[1fr_52px_74px] border-b border-white/15 pb-2 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#A4A4B6]">
                <span>Capability</span>
                <span className="text-center text-white">Us</span>
                <span className="text-center">Legacy</span>
              </div>
              <div className="divide-y divide-white/[0.07] text-xs">
                {[
                  ['Unlimited tracked voters', true, false],
                  ['Hosted Remote MCP + Scoped Keys', true, 'Enterprise'],
                  ['Widget Flight Recorder (console + network)', true, false],
                  ['MRR-weighted Signal Clustering', true, '$399+/mo'],
                  ['1-click Agent Fix Specs (Cursor / Claude)', true, false],
                  ['In-app Changelog + Public Voting Board', true, true],
                ].map(([feature, us, them]) => (
                  <div key={String(feature)} className="grid grid-cols-[1fr_52px_74px] items-center gap-2 py-2.5">
                    <span className="font-medium text-[#E6E6F2]">{feature}</span>
                    <span className="flex justify-center text-live">
                      {us === true ? <Check className="h-4 w-4 stroke-[2.5]" /> : String(us)}
                    </span>
                    <span className="flex justify-center font-mono text-[#7C7C90]">
                      {them === true ? (
                        <Check className="h-4 w-4 opacity-50" />
                      ) : them === false ? (
                        <Minus className="h-4 w-4 opacity-40" />
                      ) : (
                        <span className="text-[10px] font-semibold">{String(them)}</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <Link
              href={authHref}
              className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 bg-white font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#09090C] transition-colors hover:bg-flamingo hover:text-[#09090C]"
            >
              Switch in 5 minutes
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
