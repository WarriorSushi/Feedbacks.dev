'use client'

import * as React from 'react'
import Link from 'next/link'

function estimateLegacyBoardMonthly(trackedUsers: number): number {
  if (trackedUsers <= 100) return 99
  if (trackedUsers <= 500) return 399
  if (trackedUsers <= 1000) return 599
  if (trackedUsers <= 2500) return 899
  return 1299
}

export function LandingCannyCalculator({ authHref }: { authHref: string }) {
  const [trackedUsers, setTrackedUsers] = React.useState(500)
  const priceRef = React.useRef<HTMLSpanElement>(null)
  const proBarRef = React.useRef<HTMLDivElement>(null)
  const burstTimerRef = React.useRef<number>(0)
  const settleTimerRef = React.useRef<number>(0)
  const jitterDirRef = React.useRef<number>(1)

  const legacyMonthly = estimateLegacyBoardMonthly(trackedUsers)
  const feedbacksMonthly = 19
  const annualSavings = (legacyMonthly - feedbacksMonthly) * 12
  const legacyWidthPct = Math.round((legacyMonthly / 1299) * 100)

  React.useEffect(() => {
    return () => {
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current)
      if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current)
    }
  }, [])

  const onSlide = (val: number) => {
    setTrackedUsers(val)

    const price = priceRef.current
    if (price) {
      price.classList.remove('lp-is-bursting')
      void price.offsetWidth
      price.classList.add('lp-is-bursting')
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current)
      burstTimerRef.current = window.setTimeout(() => {
        price.classList.remove('lp-is-bursting')
      }, 340)
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const proBar = proBarRef.current
    if (proBar && !reducedMotion) {
      jitterDirRef.current *= -1
      const shiftPx = jitterDirRef.current * 1.5
      const wPct = 6 + (jitterDirRef.current > 0 ? 0.35 : -0.25)
      proBar.classList.remove('is-jitter-burst')
      proBar.style.animation = 'none'
      proBar.style.width = `${wPct.toFixed(2)}%`
      proBar.style.transform = `translateX(${shiftPx.toFixed(1)}px) scaleX(1)`
      if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current)
      settleTimerRef.current = window.setTimeout(() => {
        proBar.style.width = '6%'
        proBar.style.transform = ''
        proBar.style.animation = ''
        proBar.classList.add('is-jitter-burst')
        window.setTimeout(() => proBar.classList.remove('is-jitter-burst'), 340)
      }, 120)
    }
  }

  return (
    <section
      id="pricing-calculator"
      className="v3-flamingo-desktop relative overflow-x-clip border-b-[1.5px] border-[#1A1A1A] text-[#1A1A1A]"
    >
      <div className="v3-dither-edge" aria-hidden="true" />

      <div className="mx-auto max-w-[1080px] px-4 py-14 sm:px-8 sm:py-20">
        <h2 className="font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-[#1A1A1A]">
          Flat rate forever. Watch the gap grow.
        </h2>
        <p className="mt-3 max-w-[650px] text-[15px] leading-relaxed text-[#1A1A1A]/85">
          Legacy voting boards meter every customer who posts, votes, or comments.{' '}
          <strong className="font-bold text-[#1A1A1A]">feedbacks.dev</strong> is flat-rate forever with unlimited voters.
        </p>

        <div className="mt-7 grid gap-5 lg:grid-cols-[1.25fr_0.95fr]">
          {/* Left Card: Slider & Curved Animated Bars */}
          <div className="flex flex-col justify-between border-[1.5px] border-[#1A1A1A] bg-card p-6 text-card-foreground shadow-[0_14px_36px_-14px_rgba(26,26,26,0.18)] sm:p-8 dark:border-border">
            <div>
              <div className="flex flex-wrap items-end justify-between gap-3.5">
                <div>
                  <div className="font-mono text-[11px] font-bold uppercase text-muted-foreground">
                    Active tracked users
                  </div>
                  <div className="mt-0.5 text-[36px] font-bold tabular-nums tracking-[-0.03em] sm:text-[38px]">
                    {trackedUsers.toLocaleString('en-US')} users
                  </div>
                </div>
                <span className="border-[1.5px] border-[#046C3A] bg-[#03A658]/15 px-3 py-1.5 font-mono text-xs font-bold text-[#046C3A] dark:border-emerald-400/50 dark:text-emerald-300">
                  SAVE ${annualSavings.toLocaleString('en-US')}/YR
                </span>
              </div>

              <input
                type="range"
                min={50}
                max={3000}
                step={50}
                value={trackedUsers}
                onChange={(e) => onSlide(Number(e.target.value))}
                aria-label="Active tracked users"
                className="mt-6 h-6 w-full cursor-pointer accent-lapis"
              />
              <div className="mt-2 flex justify-between font-mono text-[11px] text-muted-foreground" aria-hidden="true">
                <span>50</span>
                <span>500</span>
                <span>1,000</span>
                <span>2,000</span>
                <span>3,000+</span>
              </div>

              <div className="mt-6">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[clamp(16px,1.85vw,20px)] font-bold tracking-[-0.02em]">
                  <span className="text-muted-foreground">Legacy feedbacks boards</span>
                  <span className="tabular-nums text-[#C92A2A] line-through dark:text-rose-400">${legacyMonthly}/mo</span>
                </div>
                <div className="lp-bar-track">
                  <div
                    className="lp-bar-fill"
                    style={{
                      width: `${legacyWidthPct}%`,
                      background: 'linear-gradient(90deg, #E74836, #F3A65E)',
                    }}
                  />
                </div>
              </div>

              <div className="mt-6">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[clamp(16px,1.85vw,20px)] font-bold tracking-[-0.02em]">
                  <span>
                    <span className="font-extrabold text-[#B82552] dark:text-flamingo">feedbacks</span>.dev Pro
                  </span>
                  <span ref={priceRef} className="lp-pro-pulse-price tabular-nums">
                    ${feedbacksMonthly}/mo flat
                  </span>
                </div>
                <div className="lp-bar-track">
                  <div ref={proBarRef} className="lp-bar-fill lp-pro-pulse-bar" style={{ width: '6%' }} />
                </div>
              </div>
            </div>
          </div>

          {/* Right Card: Us vs Legacy Matrix */}
          <div className="flex flex-col justify-between border-[1.5px] border-[#1A1A1A] bg-card p-6 text-card-foreground shadow-[0_14px_36px_-14px_rgba(26,26,26,0.18)] sm:p-8 dark:border-border">
            <div>
              <div className="grid grid-cols-[1fr_44px_74px] items-center gap-2 border-b-[1.5px] border-border pb-2.5 font-mono text-[10.5px] font-bold uppercase">
                <span>Capability</span>
                <span className="text-center">Us</span>
                <span className="text-center text-muted-foreground">Legacy</span>
              </div>
              <div className="divide-y divide-border/60 text-[12.5px]">
                {[
                  ['Unlimited tracked voters', true, '–'],
                  ['Hosted Remote MCP + Scoped Keys', true, 'Enterprise'],
                  ['Widget Flight Recorder', true, '–'],
                  ['MRR-weighted Signal Clustering', true, '$399+/mo'],
                  ['1-click Agent Fix Specs', true, '–'],
                  ['Public Board + Changelog', true, '✓'],
                ].map(([cap, us, legacy]) => (
                  <div key={String(cap)} className="grid grid-cols-[1fr_44px_74px] items-center gap-2 py-2.5">
                    <span>{cap}</span>
                    <span className="text-center font-extrabold text-[#047843] dark:text-emerald-400">{us ? '✓' : '–'}</span>
                    <span
                      className={`text-center ${
                        String(legacy).length > 2
                          ? 'font-mono text-[10px] text-muted-foreground'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {legacy}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <Link href={authHref} className="lp-btn-3d lp-btn-primary mt-5 w-full">
              Switch in 5 Minutes &rarr;
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
