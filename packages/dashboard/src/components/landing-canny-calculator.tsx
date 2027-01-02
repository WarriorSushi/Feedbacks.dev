'use client'

import * as React from 'react'
import Link from 'next/link'

function estimateCannyMonthly(trackedCustomers: number): number {
  if (trackedCustomers <= 100) return 99
  if (trackedCustomers <= 200) return 161
  if (trackedCustomers <= 300) return 224
  if (trackedCustomers <= 500) return 399
  if (trackedCustomers <= 1000) return 599
  if (trackedCustomers <= 2500) return 899
  return 1299
}

export function LandingCannyCalculator({ authHref }: { authHref: string }) {
  const [trackedCustomers, setTrackedCustomers] = React.useState(500)
  const [seats, setSeats] = React.useState(3)
  const [autoPilot, setAutoPilot] = React.useState(true)
  const sectionRef = React.useRef<HTMLElement>(null)
  const priceRef = React.useRef<HTMLSpanElement>(null)
  const proBarRef = React.useRef<HTMLDivElement>(null)
  const burstTimerRef = React.useRef<number>(0)
  const settleTimerRef = React.useRef<number>(0)
  const jitterDirRef = React.useRef<number>(1)
  const phaseRef = React.useRef<number>(0.7)
  const inViewRef = React.useRef<boolean>(false)

  const cannyPlusMarker = estimateCannyMonthly(trackedCustomers) + 199
  const featurebasePro = seats * 75
  const userJotPro = 119
  const feedbacksMonthly = 19
  const annualSavings = (cannyPlusMarker - feedbacksMonthly) * 12
  const maxRef = Math.max(cannyPlusMarker, featurebasePro, 1498)
  const legacyWidthPct = Math.min(100, Math.round((cannyPlusMarker / maxRef) * 100))
  const featurebaseWidthPct = Math.min(100, Math.round((featurebasePro / maxRef) * 100))
  const userJotWidthPct = Math.min(100, Math.round((userJotPro / maxRef) * 100))

  React.useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      inViewRef.current = true
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        inViewRef.current = entries[0]?.isIntersecting ?? false
      },
      { threshold: 0.08 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Self-driving slider loop (4A) - smoothly glides 100 -> 3,000 customers by itself, yields if user drags
  React.useEffect(() => {
    if (!autoPilot) return
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || !inViewRef.current) return
      phaseRef.current += 0.042
      const norm = (Math.sin(phaseRef.current - Math.PI / 2) + 1) / 2
      const nextUsers = Math.round((100 + norm * 2900) / 50) * 50
      const nextSeats = Math.max(2, Math.min(10, Math.round(nextUsers / 320) + 1))
      setTrackedCustomers(nextUsers)
      setSeats(nextSeats)
    }, 110)
    return () => window.clearInterval(id)
  }, [autoPilot])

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

  const onSlideCustomers = (val: number) => {
    setAutoPilot(false)
    setTrackedCustomers(val)
    triggerProJitter()
  }

  const onSlideSeats = (val: number) => {
    setAutoPilot(false)
    setSeats(val)
    triggerProJitter()
  }

  return (
    <section
      ref={sectionRef}
      id="pricing-calculator"
      className="v3-flamingo-desktop relative overflow-x-clip border-b-[1.5px] border-[#1A1A1A] text-[#1A1A1A]"
    >
      <div className="v3-dither-edge" aria-hidden="true" />

      <div className="mx-auto max-w-[1080px] px-4 py-14 sm:px-8 sm:py-20">
        <h2 className="font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-[#1A1A1A]">
          Flat rate forever. Watch their bill explode.
        </h2>
        <p className="mt-3 max-w-[680px] text-[15px] leading-relaxed text-[#1A1A1A]/85">
          Watch what happens as your product grows from 100 to 3,000 customers.{' '}
          <strong className="font-bold text-[#1A1A1A]">feedbacks.dev Pro</strong> stays pinned at{' '}
          <strong className="font-bold text-[#1A1A1A]">$19/mo flat</strong> ($15/mo annual).
        </p>

        <div className="mt-7 border-2 border-[#1A1A1A] bg-card p-6 text-card-foreground shadow-[0_14px_36px_-14px_rgba(26,26,26,0.18)] sm:p-8 dark:border-border">
          <div className="grid gap-8 lg:grid-cols-[1.45fr_0.75fr] lg:items-stretch">
            <div>
              {/* Header + Live Savings Badge */}
              <div className="flex flex-wrap items-end justify-between gap-3.5">
                <div>
                  <div className="flex items-center gap-2 font-mono text-[10.5px] font-bold uppercase text-muted-foreground">
                    <span>{autoPilot ? 'Auto-simulating your growth' : 'Custom scale selected'}</span>
                    {!autoPilot && (
                      <button
                        type="button"
                        onClick={() => setAutoPilot(true)}
                        className="border border-border px-1.5 py-0.5 text-[9.5px] text-foreground hover:bg-surface-raised"
                      >
                        Resume loop
                      </button>
                    )}
                  </div>
                  <div className="mt-0.5 text-[24px] font-bold tabular-nums tracking-[-0.03em] sm:text-[30px]">
                    {trackedCustomers.toLocaleString('en-US')} customers · {seats} {seats === 1 ? 'seat' : 'seats'}
                  </div>
                </div>
                <span className="border-[1.5px] border-[#046C3A] bg-[#03A658]/15 px-3 py-1.5 font-mono text-xs font-bold tabular-nums text-[#046C3A] dark:border-emerald-400/50 dark:text-emerald-300">
                  SAVE ${annualSavings.toLocaleString('en-US')}/YR
                </span>
              </div>

              {/* 2 Sliders (auto-gliding by default, draggable anytime) */}
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="flex justify-between font-mono text-[11px] font-bold text-muted-foreground">
                    <span>Active Customers</span>
                    <span className="tabular-nums text-foreground">{trackedCustomers.toLocaleString('en-US')}</span>
                  </span>
                  <input
                    type="range"
                    min={50}
                    max={3000}
                    step={50}
                    value={trackedCustomers}
                    onPointerDown={() => setAutoPilot(false)}
                    onChange={(e) => onSlideCustomers(Number(e.target.value))}
                    aria-label="Active customers"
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
                    <span className="tabular-nums text-foreground">{seats}</span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    value={seats}
                    onPointerDown={() => setAutoPilot(false)}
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

              {/* feedbacks.dev Pro AT THE TOP with thin bar */}
              <div className="mt-6 border-[1.5px] border-[#047843]/55 bg-[#03A658]/10 p-3.5 dark:border-emerald-400/45 dark:bg-emerald-500/12">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[clamp(15px,1.75vw,19px)] font-bold tracking-[-0.02em]">
                  <span className="inline-flex items-center gap-2">
                    <span>
                      <span className="font-extrabold text-[#B82552] dark:text-flamingo">feedbacks</span>.dev Pro
                    </span>
                    <span className="border border-[#047843]/45 bg-background px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold uppercase text-[#046C3A] dark:text-emerald-300">
                      Still $19
                    </span>
                  </span>
                  <span ref={priceRef} className="lp-pro-pulse-price tabular-nums">
                    ${feedbacksMonthly}/mo flat
                  </span>
                </div>
                <div className="lp-bar-track">
                  <div ref={proBarRef} className="lp-bar-fill lp-pro-pulse-bar" style={{ width: '5%' }} />
                </div>
              </div>

              {/* Competitors BELOW with slim bars */}
              <div className="mt-4 space-y-3.5">
                <div>
                  <div className="mb-1.5 flex flex-nowrap items-baseline justify-between gap-2 text-[13.5px] font-bold tracking-[-0.015em]">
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

                <div>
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

                <div>
                  <div className="mb-1.5 flex flex-nowrap items-baseline justify-between gap-2 text-[13.5px] font-bold tracking-[-0.015em]">
                    <span className="min-w-0 truncate text-muted-foreground">UserJot Pro (no bug recorder)</span>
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
              </div>
            </div>

            {/* Right Receipt Panel: Clear Annual Math */}
            <div className="flex flex-col justify-between border-[1.5px] border-border bg-surface-raised/65 p-5">
              <div>
                <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                  Annual bill comparison
                </p>
                <div className="mt-3 space-y-2.5 border-b border-border/60 pb-4 font-mono text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Canny + Marker.io</span>
                    <span className="font-bold tabular-nums text-[#C92A2A] line-through dark:text-rose-400">
                      ${(cannyPlusMarker * 12).toLocaleString('en-US')}/yr
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-foreground">feedbacks.dev Pro</span>
                    <span className="font-bold tabular-nums text-[#047843] dark:text-emerald-400">
                      $228/yr
                    </span>
                  </div>
                </div>

                <p className="mt-4 font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                  Never metered on Pro
                </p>
                <ul className="mt-2.5 space-y-2 text-[12.5px] text-foreground">
                  <li className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#047843] dark:text-emerald-400">+</span>
                    <span>Unlimited active customers &amp; feedbacks</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#047843] dark:text-emerald-400">+</span>
                    <span>Unlimited team seats &amp; projects</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#047843] dark:text-emerald-400">+</span>
                    <span>No per-resolution AI surcharges</span>
                  </li>
                </ul>
              </div>

              <div className="mt-6 space-y-2.5">
                <Link href={authHref} className="lp-btn-3d lp-btn-primary w-full">
                  Lock in $19/mo Flat &rarr;
                </Link>
                <Link href="#stack-compare" className="lp-btn-3d lp-btn-sm w-full">
                  Compare vs Canny &amp; Marker &darr;
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
