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

  return (
    <section id="pricing-calculator" className="relative border-b-[1.2px] border-ink bg-flamingo text-ink">
      {/* Bitmap dither transition strip inspired by typesafe.ai */}
      <div className="v3-dither-edge" aria-hidden="true" />

      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        {/* Crop-marked editorial display header */}
        <div className="relative px-4 py-8 text-center sm:px-10 sm:py-10">
          {/* 4 corner editorial crop marks */}
          <span aria-hidden="true" className="absolute left-0 top-0 h-4 w-4 border-l-[1.5px] border-t-[1.5px] border-ink" />
          <span aria-hidden="true" className="absolute right-0 top-0 h-4 w-4 border-r-[1.5px] border-t-[1.5px] border-ink" />
          <span aria-hidden="true" className="absolute bottom-0 left-0 h-4 w-4 border-b-[1.5px] border-l-[1.5px] border-ink" />
          <span aria-hidden="true" className="absolute bottom-0 right-0 h-4 w-4 border-b-[1.5px] border-r-[1.5px] border-ink" />

          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/80">
            [02] NO TRACKED-USER TAX
          </p>
          <h2 className="mt-3 font-display text-4xl font-bold leading-[0.95] tracking-[-0.045em] text-ink sm:text-6xl">
            We Took The Opposite Pricing Direction
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-6 text-ink/85 sm:text-base">
            Legacy voting boards meter tracked users: every customer who posts, votes, or comments raises your bill.{' '}
            <strong className="font-semibold text-ink">feedbacks.dev</strong> is flat-rate forever with unlimited voters.
          </p>
        </div>

        {/* Interactive Retro-OS Calculator + Ruled Capability Matrix */}
        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          {/* Left OS Window: Slider & Live Cost Breakdown */}
          <div className="v3-os-window-light flex flex-col justify-between lg:col-span-7">
            <div className="v3-os-titlebar">
              <span>TRACKED_USER_TAX.EXE</span>
              <span className="text-paper/80">FLAT_RATE_LOCKED</span>
            </div>

            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink/65">
                    Active tracked voters &amp; commenters
                  </p>
                  <p className="mt-1 font-display text-4xl font-bold tabular-nums tracking-[-0.03em] text-ink">
                    {trackedUsers.toLocaleString('en-US')} users
                  </p>
                </div>
                <span className="border-[1.2px] border-ink bg-[#03AA5C]/15 px-3 py-1 font-mono text-xs font-bold text-[#036B3A]">
                  SAVE ${annualSavings.toLocaleString('en-US')}/YR
                </span>
              </div>

              <div className="mt-6">
                <input
                  type="range"
                  min={50}
                  max={3000}
                  step={50}
                  value={trackedUsers}
                  onChange={(e) => setTrackedUsers(Number(e.target.value))}
                  aria-label="Active tracked users"
                  className="h-2 w-full cursor-pointer appearance-none border border-ink bg-[#F386A1]/30 accent-ink"
                />
                <div className="mt-2 flex justify-between font-mono text-[11px] text-ink/70">
                  <span>50</span>
                  <span>500</span>
                  <span>1,000</span>
                  <span>2,000</span>
                  <span>3,000+</span>
                </div>
              </div>

              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                <div className="border-[1.2px] border-dashed border-ink/50 bg-[#FAFAFA] p-4">
                  <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink/65">Legacy feedback boards</p>
                  <p className="mt-2 font-display text-4xl font-bold tabular-nums text-ink/55">
                    <span className="line-through decoration-red-600 decoration-2">${legacyMonthly}</span>
                    <span className="ml-0.5 font-mono text-xs font-normal">/mo</span>
                  </p>
                  <p className="mt-1.5 font-mono text-[11px] text-ink/65">Scales up per tracked user</p>
                </div>
                <div className="border-[1.2px] border-ink bg-[#F386A1]/20 p-4">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-ink">feedbacks.dev Pro</p>
                  <p className="mt-2 font-display text-4xl font-bold tabular-nums text-ink">
                    ${feedbacksMonthly}
                    <span className="font-mono text-xs font-normal text-ink/70">/mo</span>
                  </p>
                  <p className="mt-1.5 font-mono text-[11px] text-ink/80">Flat rate · unlimited voters &amp; feedback</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right OS Window: Capability Comparison Matrix */}
          <div className="v3-os-window-light flex flex-col justify-between lg:col-span-5">
            <div className="v3-os-titlebar">
              <span>SPEC_DIFF.TBL</span>
              <span className="text-paper/80">US VS LEGACY</span>
            </div>

            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <div className="mb-2 grid grid-cols-[1fr_56px_74px] border-b-[1.2px] border-ink pb-2 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-ink">
                  <span>Capability</span>
                  <span className="text-center">Us</span>
                  <span className="text-center text-ink/60">Legacy</span>
                </div>
                <div className="divide-y divide-ink/15 text-xs">
                  {[
                    ['Unlimited tracked voters', true, false],
                    ['Hosted Remote MCP + Scoped Keys', true, 'Enterprise'],
                    ['Widget Flight Recorder (console + network)', true, false],
                    ['MRR-weighted Signal Clustering', true, '$399+/mo'],
                    ['1-click Agent Fix Specs (Cursor / Claude)', true, false],
                    ['In-app Changelog + Public Voting Board', true, true],
                  ].map(([feature, us, them]) => (
                    <div key={String(feature)} className="grid grid-cols-[1fr_56px_74px] items-center gap-2 py-2.5">
                      <span className="font-medium text-ink">{feature}</span>
                      <span className="flex justify-center text-live">
                        {us === true ? <Check className="h-4 w-4 stroke-[2.5]" /> : String(us)}
                      </span>
                      <span className="flex justify-center font-mono text-ink/60">
                        {them === true ? (
                          <Check className="h-4 w-4 text-ink/50" />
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
                className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 border-[1.2px] border-ink bg-ink font-mono text-xs font-bold uppercase tracking-[0.08em] text-paper shadow-[3px_3px_0_#F386A1] transition-colors hover:bg-flamingo hover:text-ink"
              >
                Switch in 5 minutes
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
