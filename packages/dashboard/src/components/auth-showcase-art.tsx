'use client'

import * as React from 'react'

type RippleTint = 'flamingo' | 'slate' | 'light'

type RippleEvent = {
  readonly u: number
  readonly v: number
  readonly label: string
  readonly tint: RippleTint
}

type ActiveRipple = {
  cx: number
  cy: number
  r: number
  fade: number
  label: string
  tint: RippleTint
}

const MONO_STACK =
  "'JetBrains Mono', 'SF Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"

const WASHOUT = 1.1
const INITIAL_TIME = 4.2
const RIPPLE_PERIOD = 2.6
const RIPPLE_LIFE = 5.4
const RIPPLE_CHARS = '·:+×#×+:·'

const RIPPLE_EVENTS: readonly RippleEvent[] = [
  { u: 0.28, v: 0.28, label: 'BUG · 500', tint: 'flamingo' },
  { u: 0.72, v: 0.34, label: 'IDEA · +12', tint: 'slate' },
  { u: 0.46, v: 0.5, label: 'MCP · SYNC', tint: 'flamingo' },
  { u: 0.66, v: 0.2, label: 'SHIP · v2.4', tint: 'light' },
  { u: 0.32, v: 0.58, label: 'VOTE · 38', tint: 'slate' },
]

function clamp(value: number, lo: number, hi: number): number {
  return value < lo ? lo : value > hi ? hi : value
}

function drawRippleFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  wash: number,
): void {
  ctx.fillStyle = '#09090c'
  ctx.fillRect(0, 0, w, h)

  const compact = w < 440
  const cellX = compact ? 13 : 15
  const cellY = compact ? 15 : 17
  const cols = Math.ceil(w / cellX) + 1
  const rows = Math.ceil(h / cellY) + 1

  const maxR = Math.hypot(w, h) * 0.42
  const currentIdx = Math.floor(t / RIPPLE_PERIOD)
  const ripples: ActiveRipple[] = []

  for (let k = 0; k < 3; k++) {
    const evIndex = currentIdx - k
    if (evIndex < 0) continue
    const age = t - evIndex * RIPPLE_PERIOD
    if (age < 0 || age > RIPPLE_LIFE) continue
    const ev = RIPPLE_EVENTS[evIndex % RIPPLE_EVENTS.length]
    const prog = age / RIPPLE_LIFE
    ripples.push({
      cx: ev.u * w,
      cy: ev.v * h,
      r: prog * maxR,
      fade: Math.pow(1 - prog, 1.35),
      label: ev.label,
      tint: ev.tint,
    })
  }

  ctx.font = `${compact ? 11 : 12}px ${MONO_STACK}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const ringW = compact ? 46 : 58

  for (let r = 0; r < rows; r++) {
    const y = r * cellY + cellY * 0.5
    for (let c = 0; c < cols; c++) {
      const x = c * cellX + cellX * 0.5

      let maxBoost = 0
      let tint: RippleTint | 'muted' = 'muted'
      let ch = '·'

      for (let ri = 0; ri < ripples.length; ri++) {
        const rp = ripples[ri]
        const dist = Math.hypot(x - rp.cx, y - rp.cy)
        const delta = Math.abs(dist - rp.r)
        if (delta < ringW) {
          const crest = (1 - delta / ringW) * rp.fade
          if (crest > maxBoost) {
            maxBoost = crest
            tint = rp.tint
            const charIdx = Math.min(
              RIPPLE_CHARS.length - 1,
              Math.floor((1 - delta / ringW) * (RIPPLE_CHARS.length * 0.55)),
            )
            ch = RIPPLE_CHARS[charIdx]
          }
        }
      }

      if (maxBoost > 0.04) {
        const alpha = clamp((0.18 + maxBoost * 0.72) * wash, 0, 0.92)
        if (tint === 'flamingo') {
          ctx.fillStyle = `rgba(243, 134, 161, ${alpha.toFixed(3)})`
        } else if (tint === 'slate') {
          ctx.fillStyle = `rgba(147, 184, 248, ${(alpha * 0.9).toFixed(3)})`
        } else {
          ctx.fillStyle = `rgba(232, 232, 240, ${(alpha * 0.9).toFixed(3)})`
        }
        ctx.fillText(ch, x, y)
      } else {
        ctx.fillStyle = `rgba(150, 150, 164, ${(0.14 * wash).toFixed(3)})`
        ctx.fillText('·', x, y)
      }
    }
  }

  ctx.font = `${compact ? 9.5 : 10.5}px ${MONO_STACK}`
  for (let li = 0; li < ripples.length; li++) {
    const rp = ripples[li]
    const alpha = clamp(rp.fade * 1.15 * wash, 0, 0.9)
    const labelText = `[ ${rp.label} ]`
    const lw = ctx.measureText(labelText).width

    ctx.fillStyle = `rgba(10, 10, 14, ${(alpha * 0.85).toFixed(3)})`
    ctx.fillRect(rp.cx - lw * 0.5 - 6, rp.cy - 9, lw + 12, 18)

    if (rp.tint === 'flamingo') {
      ctx.strokeStyle = `rgba(243, 134, 161, ${(alpha * 0.55).toFixed(3)})`
    } else if (rp.tint === 'slate') {
      ctx.strokeStyle = `rgba(147, 184, 248, ${(alpha * 0.5).toFixed(3)})`
    } else {
      ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.35).toFixed(3)})`
    }
    ctx.lineWidth = 1
    ctx.strokeRect(rp.cx - lw * 0.5 - 6, rp.cy - 9, lw + 12, 18)

    ctx.fillStyle = `rgba(244, 244, 248, ${alpha.toFixed(3)})`
    ctx.fillText(labelText, rp.cx, rp.cy + 0.5)
  }
}

/**
 * Full-bleed animated Kinetic Ripple Buffer terminal canvas for the /auth
 * showcase pane. Quiet monospace dot field disrupted by incoming bug, idea,
 * MCP sync, vote, and release ripples with washed-out contrast.
 */
export function AuthShowcaseArt() {
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)

  React.useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = motionQuery.matches
    let pageVisible = document.visibilityState === 'visible'
    let inView = true
    let rafId: number | null = null
    let elapsed = INITIAL_TIME
    let lastTs = 0
    let width = 0
    let height = 0

    const resize = () => {
      const rect = container.getBoundingClientRect()
      const nextW = Math.round(rect.width)
      const nextH = Math.round(rect.height)
      width = nextW
      height = nextH
      if (nextW <= 0 || nextH <= 0) return

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const backingW = Math.round(nextW * dpr)
      const backingH = Math.round(nextH * dpr)
      if (canvas.width !== backingW || canvas.height !== backingH) {
        canvas.width = backingW
        canvas.height = backingH
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      drawRippleFrame(ctx, nextW, nextH, elapsed, WASHOUT)
    }

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
      lastTs = 0
    }

    const shouldAnimate = () => !reducedMotion && pageVisible && inView && width > 0 && height > 0

    const tick = (ts: number) => {
      if (!shouldAnimate()) {
        stopLoop()
        return
      }
      if (lastTs === 0) {
        lastTs = ts
      } else {
        const dt = Math.min(0.05, (ts - lastTs) / 1000)
        lastTs = ts
        elapsed += dt
      }
      drawRippleFrame(ctx, width, height, elapsed, WASHOUT)
      rafId = window.requestAnimationFrame(tick)
    }

    const syncLoop = () => {
      if (shouldAnimate()) {
        if (rafId === null) {
          lastTs = 0
          rafId = window.requestAnimationFrame(tick)
        }
      } else {
        stopLoop()
        if (width > 0 && height > 0) {
          drawRippleFrame(ctx, width, height, elapsed, WASHOUT)
        }
      }
    }

    const handleMotionChange = () => {
      reducedMotion = motionQuery.matches
      syncLoop()
    }

    const handleVisibilityChange = () => {
      pageVisible = document.visibilityState === 'visible'
      syncLoop()
    }

    let resizeRaf = 0
    const observer = new ResizeObserver(() => {
      if (resizeRaf) window.cancelAnimationFrame(resizeRaf)
      resizeRaf = window.requestAnimationFrame(() => {
        resize()
        syncLoop()
      })
    })
    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            inView = entries[0]?.isIntersecting ?? true
            syncLoop()
          },
          { threshold: 0.01 },
        )
      : null

    resize()
    syncLoop()

    observer.observe(container)
    io?.observe(container)
    motionQuery.addEventListener('change', handleMotionChange)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      stopLoop()
      if (resizeRaf) window.cancelAnimationFrame(resizeRaf)
      observer.disconnect()
      io?.disconnect()
      motionQuery.removeEventListener('change', handleMotionChange)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-[#09090c] select-none"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Subtle radial and vertical vignette so controls and carousel card stay crisp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(10, 10, 13, 0) 28%, rgba(9, 9, 11, 0.58) 100%), linear-gradient(180deg, rgba(9, 9, 11, 0.55) 0%, rgba(9, 9, 11, 0) 18%, rgba(9, 9, 11, 0) 60%, rgba(9, 9, 11, 0.86) 100%)',
        }}
      />

      {/* Whisper-faint dot grain matching the preview atmosphere */}
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255, 255, 255, 0.7) 0.5px, transparent 0.5px), radial-gradient(rgba(243, 134, 161, 0.4) 0.5px, transparent 0.5px)',
          backgroundSize: '4px 4px, 7px 7px',
          backgroundPosition: '0 0, 2px 3px',
        }}
      />
    </div>
  )
}
