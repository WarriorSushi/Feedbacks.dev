'use client'

import * as React from 'react'
import Link from 'next/link'

const SHADES = '.,-~:;=!*#$@'

export function LandingFaqFlair() {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const frameRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const canvas = canvasRef.current
    const wrap = frameRef.current
    if (!canvas || !wrap) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = motionMedia.matches
    let inView = false
    let pageVisible = document.visibilityState === 'visible'
    let rafId = 0
    let lastTs = 0
    let angleA = 0.85
    let angleB = 0.45

    const cols = 46
    const rows = 22
    const zbuf = new Float32Array(cols * rows)
    const out = new Array<string>(cols * rows)
    const lumBuf = new Int8Array(cols * rows)

    const draw = () => {
      const rect = wrap.getBoundingClientRect()
      const w = Math.max(240, Math.floor(rect.width))
      const h = Math.max(210, Math.floor(rect.height))
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr)
        canvas.height = Math.floor(h * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      zbuf.fill(0)
      out.fill(' ')
      lumBuf.fill(0)

      const cosA = Math.cos(angleA)
      const sinA = Math.sin(angleA)
      const cosB = Math.cos(angleB)
      const sinB = Math.sin(angleB)

      for (let theta = 0; theta < Math.PI * 2; theta += 0.09) {
        const cost = Math.cos(theta)
        const sint = Math.sin(theta)
        for (let phi = 0; phi < Math.PI * 2; phi += 0.035) {
          const cosp = Math.cos(phi)
          const sinp = Math.sin(phi)
          const circlex = 2.0 + 0.88 * cost
          const circley = 0.88 * sint
          const x = circlex * (cosB * cosp + sinA * sinB * sinp) - circley * cosA * sinB
          const y = circlex * (sinB * cosp - sinA * cosB * sinp) + circley * cosA * cosB
          const z = 5.1 + cosA * circlex * sinp + circley * sinA
          const ooz = 1 / z
          const xp = Math.floor(cols / 2 + 25 * ooz * x)
          const yp = Math.floor(rows / 2 - 13 * ooz * y)
          const L =
            cosp * cost * sinB -
            cosA * cost * sinp -
            sinA * sint +
            cosB * (cosA * sint - cost * sinA * sinp)
          if (L > 0 && xp >= 0 && xp < cols && yp >= 0 && yp < rows) {
            const idx = xp + cols * yp
            if (ooz > zbuf[idx]) {
              zbuf[idx] = ooz
              const li = Math.min(SHADES.length - 1, Math.floor(L * 8.2))
              out[idx] = SHADES[li]
              lumBuf[idx] = li
            }
          }
        }
      }

      const cellW = w / cols
      const cellH = h / rows
      ctx.font = `700 ${Math.max(9, Math.min(13, Math.floor(cellH * 0.92)))}px ui-monospace, Menlo, monospace`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = c + cols * r
          const ch = out[idx]
          if (ch === ' ') continue
          const l = lumBuf[idx]
          ctx.fillStyle =
            l >= 9 ? '#F9B4C6' : l >= 6 ? '#F386A1' : l >= 3 ? '#34D399' : '#64748B'
          ctx.fillText(ch, (c + 0.5) * cellW, (r + 0.5) * cellH)
        }
      }
    }

    const stop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
      lastTs = 0
    }

    const tick = (ts: number) => {
      if (reducedMotion || !inView || !pageVisible) {
        stop()
        return
      }
      if (!lastTs) lastTs = ts
      const dt = Math.min(0.05, (ts - lastTs) / 1000)
      lastTs = ts
      // Calm, slow meditative 3D rotation
      angleA += dt * 0.68
      angleB += dt * 0.34
      draw()
      rafId = window.requestAnimationFrame(tick)
    }

    const sync = () => {
      if (!reducedMotion && inView && pageVisible) {
        if (!rafId) rafId = window.requestAnimationFrame(tick)
      } else {
        stop()
        draw()
      }
    }

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              inView = entries[0]?.isIntersecting ?? false
              sync()
            },
            { threshold: 0.05 },
          )
        : null
    if (io) io.observe(wrap)
    else inView = true

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => draw()) : null
    if (ro) ro.observe(wrap)

    const onVisibility = () => {
      pageVisible = document.visibilityState === 'visible'
      sync()
    }
    const onMotion = () => {
      reducedMotion = motionMedia.matches
      sync()
    }

    draw()
    sync()
    document.addEventListener('visibilitychange', onVisibility)
    motionMedia.addEventListener('change', onMotion)

    return () => {
      stop()
      io?.disconnect()
      ro?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      motionMedia.removeEventListener('change', onMotion)
    }
  }, [])

  return (
    <aside
      aria-label="3D ASCII closed feedback loop sculpture"
      className="flex flex-col justify-between border-2 border-border bg-[#0C0E13] text-[#EAE8DF] shadow-[0_16px_38px_-16px_rgba(26,26,26,0.34)]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#FAF9F5]/12 px-4 py-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em]">
        <span className="inline-flex items-center gap-1.5 text-[#F386A1]">
          <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />
          LOOP.OBJ · 3D ASCII ENGINE
        </span>
        <span className="text-[#34D399]">ZERO BLOAT</span>
      </div>

      <div ref={frameRef} className="relative h-[230px] w-full overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />
      </div>

      <div className="border-t border-[#FAF9F5]/12 px-4 py-3.5 font-mono text-[11px]">
        <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#9BA1AE]">
          Human &amp; AI agent specs
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link
            href="/docs"
            prefetch={false}
            className="border border-[#FAF9F5]/18 bg-[#181B22] px-2.5 py-1 text-[#EAE8DF] transition-colors hover:border-[#F386A1] hover:text-[#F386A1]"
          >
            /docs
          </Link>
          <Link
            href="/pricing.md"
            prefetch={false}
            className="border border-[#FAF9F5]/18 bg-[#181B22] px-2.5 py-1 text-[#EAE8DF] transition-colors hover:border-[#34D399] hover:text-[#34D399]"
          >
            /pricing.md
          </Link>
          <Link
            href="/llms.txt"
            prefetch={false}
            className="border border-[#FAF9F5]/18 bg-[#181B22] px-2.5 py-1 text-[#EAE8DF] transition-colors hover:border-[#60A5FA] hover:text-[#60A5FA]"
          >
            /llms.txt
          </Link>
        </div>
      </div>
    </aside>
  )
}
