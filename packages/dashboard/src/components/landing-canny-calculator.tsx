'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowRight, Check, Minus } from 'lucide-react'
import { Button } from '@/components/ui/button'

function estimateCannyMonthly(trackedUsers: number): number {
  if (trackedUsers <= 100) return 99
  if (trackedUsers <= 500) return 399
  if (trackedUsers <= 1000) return 599
  if (trackedUsers <= 2500) return 899
  return 1299
}

export function LandingCannyCalculator({ authHref }: { authHref: string }) {
  const [trackedUsers, setTrackedUsers] = React.useState(500)
  const cannyMonthly = estimateCannyMonthly(trackedUsers)
  const feedbacksMonthly = 19
  const annualSavings = (cannyMonthly - feedbacksMonthly) * 12

  return (
    <section id="canny-calculator" className="border-b bg-muted/20 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">
            No tracked-user tax
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] sm:text-5xl">
            Stop paying more every time your users actually care.
          </h2>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            Canny meters &ldquo;tracked users&rdquo; - anyone who posts, votes, or comments raises your bill.{' '}
            <span className="font-medium text-foreground">feedbacks.dev</span> is flat-rate forever with unlimited voters.
          </p>
        </div>

        {/* Interactive Slider Card */}
        <div className="mt-12 grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8 lg:col-span-7">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Active tracked voters &amp; commenters
                </p>
                <p className="mt-1 text-3xl font-semibold tabular-nums">
                  {trackedUsers.toLocaleString('en-US')} users
                </p>
              </div>
              <span className="rounded-md bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Save ${annualSavings.toLocaleString('en-US')}/year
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
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-muted accent-primary"
              />
              <div className="mt-2 flex justify-between font-mono text-[11px] text-muted-foreground">
                <span>50</span>
                <span>500</span>
                <span>1,000</span>
                <span>2,000</span>
                <span>3,000+</span>
              </div>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-dashed bg-muted/30 p-4">
                <p className="text-xs font-medium text-muted-foreground">Canny (estimated)</p>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-muted-foreground line-through decoration-rose-500/70">
                  ${cannyMonthly}
                  <span className="text-sm font-normal">/mo</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Scales up as community grows</p>
              </div>
              <div className="rounded-xl border border-primary/40 bg-primary/5 p-4">
                <p className="text-xs font-semibold text-primary">feedbacks.dev Pro</p>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-foreground">
                  ${feedbacksMonthly}
                  <span className="text-sm font-normal text-muted-foreground">/mo</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Flat rate · unlimited voters &amp; feedback</p>
              </div>
            </div>
          </div>

          {/* Capability Matrix */}
          <div className="flex flex-col justify-between rounded-2xl border bg-card p-6 shadow-sm sm:p-8 lg:col-span-5">
            <div>
              <p className="text-sm font-semibold text-foreground">Why teams switch from Canny</p>
              <div className="mt-4 divide-y text-xs">
                {[
                  ['Unlimited tracked voters', true, false],
                  ['Hosted Remote MCP + Scoped Keys', true, 'Enterprise'],
                  ['Widget Flight Recorder (console + network)', true, false],
                  ['MRR-weighted Signal Clustering', true, '$399+/mo'],
                  ['1-click Agent Fix Specs (Cursor / Claude)', true, false],
                  ['In-app Changelog + Public Voting Board', true, true],
                ].map(([feature, us, them]) => (
                  <div key={String(feature)} className="grid grid-cols-[1fr_64px_76px] items-center gap-2 py-2.5">
                    <span className="font-medium text-foreground">{feature}</span>
                    <span className="flex justify-center text-emerald-600 dark:text-emerald-400">
                      {us === true ? <Check className="h-4 w-4" /> : String(us)}
                    </span>
                    <span className="flex justify-center text-muted-foreground">
                      {them === true ? (
                        <Check className="h-4 w-4 text-muted-foreground" />
                      ) : them === false ? (
                        <Minus className="h-4 w-4 opacity-50" />
                      ) : (
                        <span className="text-[10px] font-medium">{String(them)}</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-2 grid grid-cols-[1fr_64px_76px] text-center font-mono text-[10px] uppercase text-muted-foreground">
                <span />
                <span className="text-primary font-semibold">Us</span>
                <span>Canny</span>
              </div>
            </div>

            <Link href={authHref} className="mt-6 block">
              <Button className="w-full gap-2">
                Switch in 5 minutes
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
