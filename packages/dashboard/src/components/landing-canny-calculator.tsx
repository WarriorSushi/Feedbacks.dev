'use client'

import * as React from 'react'
import Link from 'next/link'

function estimateCannyMonthly(trackedUsers: number): number {
  if (trackedUsers <= 100) return 99
  if (trackedUsers <= 200) return 161
  if (trackedUsers <= 300) return 224
  if (trackedUsers <= 500) return 399
  if (trackedUsers <= 1000) return 599
  if (trackedUsers <= 2500) return 899
  return 1299
}

export function LandingCannyCalculator({ authHref }: { authHref: string }) {
  const [trackedUsers, setTrackedUsers] = React.useState(500)
  const [seats, setSeats] = React.useState(3)
  const priceRef = React.useRef<HTMLSpanElement>(null)
  const proBarRef = React.useRef<HTMLDivElement>(null)
  const burstTimerRef = React.useRef<number>(0)
  const settleTimerRef = React.useRef<number>(0)
  const jitterDirRef = React.useRef<number>(1)

  const cannyPlusMarker = estimateCannyMonthly(trackedUsers) + 199
  const featurebasePro = seats * 75
  const userJotPro = 119
  const feedbacksMonthly = 19
  const annualSavings = (cannyPlusMarker - feedbacksMonthly) * 12
  const maxRef = Math.max(cannyPlusMarker, featurebasePro, 1498)
  const legacyWidthPct = Math.min(100, Math.round((cannyPlusMarker / maxRef) * 100))
  const featurebaseWidthPct = Math.min(100, Math.round((featurebasePro / maxRef) * 100))
  const userJotWidthPct = Math.min(100, Math.round((userJotPro / maxRef) * 100))

  React.useEffect(() => {
    return () => {
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current)
      if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current)
    }
  }, [])

  const triggerProJitter = () => {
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

  const onSlideUsers = (val: number) => {
    setTrackedUsers(val)
    triggerProJitter()
  }

  const onSlideSeats = (val: number) => {
    setSeats(val)
    triggerProJitter()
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
        <p className="mt-3 max-w-[680px] text-[15px] leading-relaxed text-[#1A1A1A]/85">
          Teams usually buy a metered voting board <em>plus</em> a separate bug-capture tool with console logs.{' '}
          <strong className="font-bold text-[#1A1A1A]">feedbacks.dev</strong> unites both at{' '}
          <strong className="font-bold text-[#1A1A1A]">$19/mo flat</strong> ($15/mo annual) with unlimited voters.
        </p>

        <div className="mt-7 grid gap-5 lg:grid-cols-[1.2fr_0.98fr]">
          {/* Left Card: 2 Sliders & Curved Animated Bars */}
          <div className="flex flex-col justify-between border-[1.5px] border-[#1A1A1A] bg-card p-6 text-card-foreground shadow-[0_14px_36px_-14px_rgba(26,26,26,0.18)] sm:p-8 dark:border-border">
            <div>
              <div className="flex flex-wrap items-end justify-between gap-3.5">
                <div>
                  <div className="font-mono text-[11px] font-bold uppercase text-muted-foreground">
                    Tracked voters &amp; team seats
                  </div>
                  <div className="mt-0.5 text-[28px] font-bold tabular-nums tracking-[-0.03em] sm:text-[34px]">
                    {trackedUsers.toLocaleString('en-US')} voters · {seats} {seats === 1 ? 'seat' : 'seats'}
                  </div>
                </div>
                <span className="border-[1.5px] border-[#046C3A] bg-[#03A658]/15 px-3 py-1.5 font-mono text-xs font-bold text-[#046C3A] dark:border-emerald-400/50 dark:text-emerald-300">
                  SAVE ${annualSavings.toLocaleString('en-US')}/YR
                </span>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="flex justify-between font-mono text-[11px] font-bold text-muted-foreground">
                    <span>Tracked Voters</span>
                    <span className="text-foreground">{trackedUsers.toLocaleString('en-US')}</span>
                  </span>
                  <input
                    type="range"
                    min={50}
                    max={3000}
                    step={50}
                    value={trackedUsers}
                    onChange={(e) => onSlideUsers(Number(e.target.value))}
                    aria-label="Active tracked voters"
                    className="h-6 w-full cursor-pointer accent-lapis"
                  />
                  <span className="flex justify-between font-mono text-[10px] text-muted-foreground" aria-hidden="true">
                    <span>50</span>
                    <span>1,000</span>
                    <span>3,000+</span>
                  </span>
                </label>

                <label className="block space-y-1.5">
                  <span className="flex justify-between font-mono text-[11px] font-bold text-muted-foreground">
                    <span>Team Seats</span>
                    <span className="text-foreground">{seats}</span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    value={seats}
                    onChange={(e) => onSlideSeats(Number(e.target.value))}
                    aria-label="Team seats"
                    className="h-6 w-full cursor-pointer accent-lapis"
                  />
                  <span className="flex justify-between font-mono text-[10px] text-muted-foreground" aria-hidden="true">
                    <span>1</span>
                    <span>5</span>
                    <span>10</span>
                  </span>
                </label>
              </div>

              <div className="mt-6">
                <div className="mb-2 flex flex-nowrap items-baseline justify-between gap-2 text-[clamp(14px,1.65vw,18px)] font-bold tracking-[-0.02em]">
                  <span className="min-w-0 truncate text-muted-foreground">Canny Pro + Marker.io Team</span>
                  <span className="shrink-0 tabular-nums text-[#C92A2A] line-through dark:text-rose-400">${cannyPlusMarker}/mo</span>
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

              <div className="mt-4">
                <div className="mb-1.5 flex flex-nowrap items-baseline justify-between gap-2 text-[13.5px] font-bold tracking-[-0.015em]">
                  <span className="min-w-0 truncate text-muted-foreground">Featurebase Pro ({seats} {seats === 1 ? 'seat' : 'seats'} + AI fees)</span>
                  <span className="shrink-0 tabular-nums text-[#C92A2A] line-through dark:text-rose-400">${featurebasePro}/mo+</span>
                </div>
                <div className="lp-bar-track">
                  <div
                    className="lp-bar-fill"
                    style={{
                      width: `${featurebaseWidthPct}%`,
                      background: 'linear-gradient(90deg, #EA580C, #F59E0B)',
                    }}
                  />
                </div>
              </div>

              <div className="mt-4">
                <div className="mb-1.5 flex flex-nowrap items-baseline justify-between gap-2 text-[13.5px] font-bold tracking-[-0.015em]">
                  <span className="min-w-0 truncate text-muted-foreground">UserJot Pro (no bug telemetry)</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground line-through">${userJotPro}/mo</span>
                </div>
                <div className="lp-bar-track">
                  <div
                    className="lp-bar-fill"
                    style={{
                      width: `${userJotWidthPct}%`,
                      background: '#71717A',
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

          {/* Right Card: 3-Column Matrix (Us vs Legacy Boards vs Bug Reporters) */}
          <div className="flex flex-col justify-between border-[1.5px] border-[#1A1A1A] bg-card p-6 text-card-foreground shadow-[0_14px_36px_-14px_rgba(26,26,26,0.18)] sm:p-7 dark:border-border">
            <div>
              <div className="grid grid-cols-[1fr_42px_68px_68px] items-center gap-1.5 border-b-[1.5px] border-border pb-2.5 font-mono text-[10px] font-bold uppercase">
                <span>Capability</span>
                <span className="text-center text-[#9E2449] dark:text-[#F79BB2]">Us</span>
                <span className="text-center text-muted-foreground">Boards</span>
                <span className="text-center text-muted-foreground">Bug Tools</span>
              </div>
              <div className="divide-y divide-border/60 text-[12px]">
                {[
                  ['Flight-Recorder logs & 504s', '✓', '–', '✓'],
                  ['Annotated screenshot + PII blur', '✓', '–', '✓'],
                  ['Public board + voting + changelog', '✓', '✓', '–'],
                  ['MRR-weighted AI Signals', '✓', '$399+', '–'],
                  ['36-tool MCP + Fix Packets', '✓', 'Partial', 'Partial'],
                  ['JWT End-User SSO + Private boards', '$19', '$32–99', '–'],
                  ['Unlimited voters & seats', '✓', 'Varies', 'Per seat'],
                ].map(([cap, us, boards, bugs]) => (
                  <div key={cap} className="grid grid-cols-[1fr_42px_68px_68px] items-center gap-1.5 py-2.5">
                    <span className="font-medium">{cap}</span>
                    <span className="text-center font-extrabold text-[#047843] dark:text-emerald-400">{us}</span>
                    <span className="text-center font-mono text-[10.5px] text-muted-foreground">{boards}</span>
                    <span className="text-center font-mono text-[10.5px] text-muted-foreground">{bugs}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 border border-border/60 bg-surface-raised/60 px-3 py-2 text-[11.5px] text-muted-foreground">
                Moving from Canny, Featurebase, or GitHub Issues? <strong className="text-foreground">Import posts, votes, and statuses in 1 click.</strong>
              </p>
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
