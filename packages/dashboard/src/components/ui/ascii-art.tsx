'use client'

import * as React from 'react'
import { useTheme } from 'next-themes'
import { cn } from '@/lib/utils'

const BRAILLE_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'] as const
const SHADES = '.,-~:;=!*#$@'

type Shape3D =
  | 'torus'
  | 'cube'
  | 'helix'
  | 'saturn'
  | 'wave'
  | 'octahedron'
  | 'gyro'
  | 'sphere'

/**
 * Animated terminal braille spinner for crisp developer-native loading states.
 */
export function AsciiLoader({
  label,
  className,
}: {
  label?: string
  className?: string
}) {
  const [frame, setFrame] = React.useState(0)

  React.useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = motionQuery.matches
    let visible = document.visibilityState === 'visible'
    let id: number | null = null

    const sync = () => {
      if (!reduced && visible) {
        if (id === null) {
          id = window.setInterval(() => {
            setFrame((f) => (f + 1) % BRAILLE_FRAMES.length)
          }, 85)
        }
      } else if (id !== null) {
        window.clearInterval(id)
        id = null
      }
    }

    const onMotion = () => { reduced = motionQuery.matches; sync() }
    const onVis = () => { visible = document.visibilityState === 'visible'; sync() }

    sync()
    motionQuery.addEventListener('change', onMotion)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      if (id !== null) window.clearInterval(id)
      motionQuery.removeEventListener('change', onMotion)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  return (
    <span
      role="status"
      aria-label={label || 'Loading'}
      className={cn('inline-flex items-center gap-2 font-mono text-xs text-muted-foreground', className)}
    >
      <span aria-hidden="true" className="inline-block w-3 text-center text-lapis">
        {BRAILLE_FRAMES[frame]}
      </span>
      {label ? <span>{label}</span> : null}
    </span>
  )
}

/**
 * Projects and renders 8 distinct real-time 3D ASCII sculptures onto a 2D canvas.
 */
function renderAscii3DFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  shape: Shape3D,
  angleA: number,
  angleB: number,
  isDark: boolean,
  isError: boolean,
  compact: boolean,
) {
  ctx.fillStyle = isDark ? '#181C26' : '#F1F0E9'
  ctx.fillRect(0, 0, w, h)

  const cols = compact ? 30 : Math.max(38, Math.min(58, Math.floor(w / 9)))
  const rows = compact ? 15 : Math.max(18, Math.min(28, Math.floor(h / 12.5)))
  const size = cols * rows
  const zbuf = new Float32Array(size)
  const out = new Array<string>(size).fill(' ')
  const lumBuf = new Int8Array(size)

  const cosA = Math.cos(angleA)
  const sinA = Math.sin(angleA)
  const cosB = Math.cos(angleB)
  const sinB = Math.sin(angleB)

  const scaleX = cols * (compact ? 0.56 : 0.54)
  const scaleY = rows * (compact ? 0.56 : 0.54)
  const camZ = 5.4

  const plot = (x0: number, y0: number, z0: number, nx: number, ny: number, nz: number, boost = 0) => {
    // Rotate around X (angleA) then Y (angleB)
    const y1 = y0 * cosA - z0 * sinA
    const z1 = y0 * sinA + z0 * cosA
    const x2 = x0 * cosB + z1 * sinB
    const z2 = -x0 * sinB + z1 * cosB

    const ny1 = ny * cosA - nz * sinA
    const nz1 = ny * sinA + nz * cosA
    const nx2 = nx * cosB + nz1 * sinB
    const nz2 = -nx * sinB + nz1 * cosB

    const z = camZ + z2
    if (z <= 0.6) return
    const ooz = 1 / z
    const xp = Math.floor(cols / 2 + scaleX * ooz * x2)
    const yp = Math.floor(rows / 2 - scaleY * ooz * y1)
    if (xp < 0 || xp >= cols || yp < 0 || yp >= rows) return

    // Light vector from upper-front-right
    const lum = Math.max(0.08, nx2 * 0.45 + ny1 * 0.55 - nz2 * 0.72 + boost)
    const idx = xp + cols * yp
    if (ooz > zbuf[idx]) {
      zbuf[idx] = ooz
      const li = Math.min(SHADES.length - 1, Math.max(1, Math.floor(lum * (SHADES.length - 1))))
      out[idx] = SHADES[li]
      lumBuf[idx] = li
    }
  }

  if (shape === 'torus') {
    for (let theta = 0; theta < Math.PI * 2; theta += compact ? 0.14 : 0.1) {
      const ct = Math.cos(theta)
      const st = Math.sin(theta)
      for (let phi = 0; phi < Math.PI * 2; phi += compact ? 0.06 : 0.04) {
        const cp = Math.cos(phi)
        const sp = Math.sin(phi)
        const r = 1.9 + 0.85 * ct
        plot(r * cp, 0.85 * st, r * sp, ct * cp, st, ct * sp, 0.12)
      }
    }
  } else if (shape === 'cube') {
    const step = compact ? 0.24 : 0.17
    const half = 1.38
    for (let u = -half; u <= half; u += step) {
      for (let v = -half; v <= half; v += step) {
        const edge = Math.abs(Math.abs(u) - half) < step * 1.1 || Math.abs(Math.abs(v) - half) < step * 1.1 ? 0.35 : 0
        plot(u, v, half, 0, 0, 1, edge)
        plot(u, v, -half, 0, 0, -1, edge)
        plot(half, u, v, 1, 0, 0, edge)
        plot(-half, u, v, -1, 0, 0, edge)
        plot(u, half, v, 0, 1, 0, edge)
        plot(u, -half, v, 0, -1, 0, edge)
      }
    }
  } else if (shape === 'helix') {
    const strands = compact ? 42 : 68
    for (let i = 0; i < strands; i++) {
      const f = i / strands
      const y = (f - 0.5) * 3.8
      const a = f * Math.PI * 4.2
      const r = 1.3
      const x1 = Math.cos(a) * r
      const z1 = Math.sin(a) * r
      const x2 = Math.cos(a + Math.PI) * r
      const z2 = Math.sin(a + Math.PI) * r
      plot(x1, y, z1, Math.cos(a), 0.2, Math.sin(a), 0.32)
      plot(x1 * 0.92, y, z1 * 0.92, Math.cos(a), 0.2, Math.sin(a), 0.22)
      plot(x2, y, z2, -Math.cos(a), 0.2, -Math.sin(a), 0.32)
      if (i % 5 === 0) {
        for (let b = -1; b <= 1; b += 0.22) {
          plot(x1 * b, y, z1 * b, 0, 0.7, 0.5, 0.15)
        }
      }
    }
  } else if (shape === 'saturn') {
    // Core planet sphere
    for (let lat = -1.35; lat <= 1.35; lat += compact ? 0.22 : 0.15) {
      const cl = Math.cos(lat)
      const sl = Math.sin(lat)
      for (let lon = 0; lon < Math.PI * 2; lon += compact ? 0.22 : 0.14) {
        const x = 1.05 * cl * Math.cos(lon)
        const y = 1.05 * sl
        const z = 1.05 * cl * Math.sin(lon)
        plot(x, y, z, cl * Math.cos(lon), sl, cl * Math.sin(lon), 0.18)
      }
    }
    // Tilted 3D ring
    for (let rad = 1.65; rad <= 2.35; rad += compact ? 0.22 : 0.16) {
      for (let a = 0; a < Math.PI * 2; a += compact ? 0.1 : 0.06) {
        const rx = rad * Math.cos(a)
        const rz = rad * Math.sin(a)
        const ry = rx * 0.25
        plot(rx, ry, rz, 0.2, 0.9, 0.2, 0.28)
      }
    }
  } else if (shape === 'wave') {
    const step = compact ? 0.34 : 0.24
    for (let gx = -2.1; gx <= 2.1; gx += step) {
      for (let gz = -2.1; gz <= 2.1; gz += step) {
        const dist = Math.hypot(gx, gz)
        const gy = Math.sin(dist * 2.4 - angleA * 2.2) * 0.65
        const slope = Math.cos(dist * 2.4 - angleA * 2.2)
        plot(gx, gy, gz, -slope * 0.4, 0.85, -slope * 0.4, 0.22)
      }
    }
  } else if (shape === 'octahedron') {
    const step = compact ? 0.16 : 0.11
    const rad = 2.05
    const signs = [
      [1, 1, 1],
      [1, 1, -1],
      [1, -1, 1],
      [1, -1, -1],
      [-1, 1, 1],
      [-1, 1, -1],
      [-1, -1, 1],
      [-1, -1, -1],
    ] as const
    for (const [sx, sy, sz] of signs) {
      for (let u = 0; u <= 1; u += step) {
        for (let v = 0; v <= 1 - u; v += step) {
          const w0 = 1 - u - v
          const edge = u < step * 1.1 || v < step * 1.1 || w0 < step * 1.1 ? 0.35 : 0
          plot(sx * u * rad, sy * v * rad, sz * w0 * rad, sx * 0.58, sy * 0.58, sz * 0.58, edge)
        }
      }
    }
  } else if (shape === 'gyro') {
    const radii = [2.15, 1.55, 0.98]
    for (let ringIdx = 0; ringIdx < radii.length; ringIdx++) {
      const r = radii[ringIdx]
      const spin = angleA * (ringIdx + 1) * 0.55
      for (let a = 0; a < Math.PI * 2; a += compact ? 0.08 : 0.05) {
        let x = r * Math.cos(a)
        let y = r * Math.sin(a)
        let z = 0
        if (ringIdx === 1) {
          const ny = y * Math.cos(spin) - z * Math.sin(spin)
          const nz = y * Math.sin(spin) + z * Math.cos(spin)
          y = ny
          z = nz
        } else if (ringIdx === 2) {
          const nx = x * Math.cos(spin) + z * Math.sin(spin)
          const nz = -x * Math.sin(spin) + z * Math.cos(spin)
          x = nx
          z = nz
        }
        plot(x, y, z, x / r, y / r, 0.5, 0.32)
      }
    }
  } else {
    // Fibonacci-sphere 3D constellation
    const total = compact ? 130 : 240
    const golden = Math.PI * (3 - Math.sqrt(5))
    for (let i = 0; i < total; i++) {
      const y = 1 - (i / (total - 1)) * 2
      const radius = Math.sqrt(Math.max(0, 1 - y * y))
      const theta = golden * i
      const x = Math.cos(theta) * radius
      const z = Math.sin(theta) * radius
      const starBoost = i % 7 === 0 ? 0.42 : 0.15
      plot(x * 1.95, y * 1.95, z * 1.95, x, y, z, starBoost)
    }
  }

  const cellW = w / cols
  const cellH = h / rows
  const fontSize = Math.max(8, Math.min(12.5, Math.floor(cellH * 0.92)))
  ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = c + cols * r
      const ch = out[idx]
      if (ch === ' ') continue
      const l = lumBuf[idx]
      if (isError) {
        ctx.fillStyle = isDark
          ? l >= 7 ? '#FDA4AF' : '#FB7185'
          : l >= 7 ? '#B91C1C' : '#DC2626'
      } else if (isDark) {
        ctx.fillStyle =
          l >= 9 ? '#F9B4C6' : l >= 6 ? '#F386A1' : l >= 3 ? '#34D399' : '#93C5FD'
      } else {
        ctx.fillStyle =
          l >= 9 ? '#9E2449' : l >= 6 ? '#DB6A86' : l >= 3 ? '#047843' : '#1E40AF'
      }
      ctx.fillText(ch, (c + 0.5) * cellW, (r + 0.5) * cellH)
    }
  }
}

const EMPTY_ART_CONFIG = {
  inbox: { shape: 'cube' as Shape3D, caption: 'INBOX · READY' },
  signals: { shape: 'torus' as Shape3D, caption: 'SIGNALS · IDLE' },
  projects: { shape: 'octahedron' as Shape3D, caption: 'PROJECTS · 00' },
  keys: { shape: 'gyro' as Shape3D, caption: 'MCP KEYS · SCOPED' },
  updates: { shape: 'saturn' as Shape3D, caption: 'WHATS NEW · READY' },
  webhooks: { shape: 'helix' as Shape3D, caption: 'WEBHOOKS · IDLE' },
  boards: { shape: 'sphere' as Shape3D, caption: 'BOARD · OPEN' },
  terminal: { shape: 'wave' as Shape3D, caption: 'MCP · 36 LIVE' },
  error: { shape: 'cube' as Shape3D, caption: 'ERR · RETRY' },
} as const

export function AsciiEmptyArt({
  variant = 'inbox',
  className,
}: {
  variant?: keyof typeof EMPTY_ART_CONFIG
  className?: string
}) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const boxRef = React.useRef<HTMLDivElement | null>(null)
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'
  const isError = variant === 'error'
  const config = EMPTY_ART_CONFIG[variant]

  React.useEffect(() => {
    const canvas = canvasRef.current
    const box = boxRef.current
    if (!canvas || !box) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = motionQuery.matches
    let visible = document.visibilityState === 'visible'
    let inView = true
    let raf: number | null = null
    let last = 0
    let a = 0.65
    let b = 0.35

    const draw = () => {
      const w = 164
      const h = 92
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      renderAscii3DFrame(ctx, w, h, config.shape, a, b, isDark, isError, true)
    }

    const stop = () => {
      if (raf !== null) window.cancelAnimationFrame(raf)
      raf = null
      last = 0
    }

    const tick = (ts: number) => {
      if (reduced || !visible || !inView) {
        stop()
        return
      }
      if (last) {
        const dt = Math.min(0.05, (ts - last) / 1000)
        a += dt * 0.55
        b += dt * 0.3
      }
      last = ts
      draw()
      raf = window.requestAnimationFrame(tick)
    }

    const sync = () => {
      if (!reduced && visible && inView) {
        if (raf === null) raf = window.requestAnimationFrame(tick)
      } else {
        stop()
        draw()
      }
    }

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              inView = entries[0]?.isIntersecting ?? true
              sync()
            },
            { threshold: 0.05 },
          )
        : null
    io?.observe(box)

    const onMotion = () => { reduced = motionQuery.matches; sync() }
    const onVis = () => { visible = document.visibilityState === 'visible'; sync() }

    draw()
    sync()
    motionQuery.addEventListener('change', onMotion)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      stop()
      io?.disconnect()
      motionQuery.removeEventListener('change', onMotion)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [config.shape, isDark, isError])

  return (
    <div
      ref={boxRef}
      aria-hidden="true"
      className={cn(
        'ascii-art-box inline-flex w-[166px] max-w-full flex-col overflow-hidden border border-border bg-surface-soft/75 select-none',
        isError && 'border-destructive/50',
        className,
      )}
    >
      <canvas ref={canvasRef} className="block h-[92px] w-[164px]" />
      <div
        className={cn(
          'border-t border-border/70 px-2 py-1 text-center font-mono text-[9.5px] font-bold tracking-[0.06em]',
          isError ? 'text-destructive' : 'text-muted-foreground',
        )}
      >
        {config.caption}
      </div>
    </div>
  )
}

const ARTWORK_COLLECTION: readonly { id: Shape3D; title: string }[] = [
  { id: 'torus', title: '01 · 3D Signal Torus' },
  { id: 'cube', title: '02 · 3D Flight Blackbox' },
  { id: 'helix', title: '03 · 3D Neural Helix' },
  { id: 'saturn', title: '04 · 3D Orbital Dish' },
  { id: 'wave', title: '05 · 3D Signal Surface' },
  { id: 'octahedron', title: '06 · 3D Ship Crystal' },
  { id: 'gyro', title: '07 · 3D MCP Gyroscope' },
  { id: 'sphere', title: '08 · 3D Constellation' },
] as const

/**
 * Theme-aware real-time 3D ASCII sculpture gallery for the dashboard home hero.
 * Slow, meditative delta-time rotation with IntersectionObserver & reduced-motion support.
 */
export function AsciiDashboardHero({ className }: { className?: string }) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'
  const [sceneIndex, setSceneIndex] = React.useState(0)
  const sceneRef = React.useRef(0)

  React.useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem('fb_home_ascii_scene')
      const initial = saved !== null && /^\d+$/.test(saved)
        ? Number(saved) % ARTWORK_COLLECTION.length
        : Math.floor(Math.random() * ARTWORK_COLLECTION.length)
      sceneRef.current = initial
      setSceneIndex(initial)
      window.sessionStorage.setItem('fb_home_ascii_scene', String((initial + 1) % ARTWORK_COLLECTION.length))
    } catch {
      // Ignore storage restrictions
    }
  }, [])

  React.useEffect(() => {
    sceneRef.current = sceneIndex
  }, [sceneIndex])

  React.useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motionQuery.matches) return
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      setSceneIndex((prev) => (prev + 1) % ARTWORK_COLLECTION.length)
    }, 20_000)
    return () => window.clearInterval(timer)
  }, [])

  React.useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = motionQuery.matches
    let visible = document.visibilityState === 'visible'
    let inView = true
    let raf: number | null = null
    let last = 0
    let angleA = 0.72
    let angleB = 0.42
    let w = 0
    let h = 0

    const draw = () => {
      if (w <= 0 || h <= 0) return
      const shape = ARTWORK_COLLECTION[sceneRef.current % ARTWORK_COLLECTION.length].id
      renderAscii3DFrame(ctx, w, h, shape, angleA, angleB, isDark, false, false)
    }

    const resize = () => {
      const rect = container.getBoundingClientRect()
      w = Math.round(rect.width)
      h = Math.round(rect.height)
      if (w <= 0 || h <= 0) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      draw()
    }

    const stop = () => {
      if (raf !== null) window.cancelAnimationFrame(raf)
      raf = null
      last = 0
    }

    const tick = (ts: number) => {
      if (reduced || !visible || !inView) { stop(); return }
      if (last) {
        const dt = Math.min(0.05, (ts - last) / 1000)
        angleA += dt * 0.62
        angleB += dt * 0.34
      }
      last = ts
      draw()
      raf = window.requestAnimationFrame(tick)
    }

    const sync = () => {
      if (!reduced && visible && inView && w > 0 && h > 0) {
        if (raf === null) raf = window.requestAnimationFrame(tick)
      } else {
        stop()
        draw()
      }
    }

    const onMotion = () => { reduced = motionQuery.matches; sync() }
    const onVis = () => { visible = document.visibilityState === 'visible'; sync() }
    let resizeRaf: number | null = null
    const ro = new ResizeObserver(() => {
      if (resizeRaf !== null) return
      resizeRaf = window.requestAnimationFrame(() => {
        resizeRaf = null
        resize()
        sync()
      })
    })
    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            inView = entries[0]?.isIntersecting ?? true
            sync()
          },
          { threshold: 0.01 },
        )
      : null

    resize()
    sync()
    ro.observe(container)
    io?.observe(container)
    motionQuery.addEventListener('change', onMotion)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      if (resizeRaf !== null) window.cancelAnimationFrame(resizeRaf)
      stop()
      ro.disconnect()
      io?.disconnect()
      motionQuery.removeEventListener('change', onMotion)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [isDark, sceneIndex])

  const activeScene = ARTWORK_COLLECTION[sceneIndex % ARTWORK_COLLECTION.length]

  return (
    <div
      ref={containerRef}
      className={cn(
        'group relative hidden overflow-hidden border-l border-border bg-surface-soft/75 lg:flex lg:flex-col',
        className,
      )}
    >
      <canvas ref={canvasRef} aria-hidden="true" className="block h-full w-full" />
      <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-1.5 opacity-90 transition-opacity group-hover:opacity-100">
        <span className="border border-border bg-card/90 px-2 py-0.5 font-mono text-[9.5px] font-medium text-muted-foreground backdrop-blur-sm">
          {activeScene.title}
        </span>
        <div className="inline-flex items-center border border-border bg-card/90 backdrop-blur-sm">
          <button
            type="button"
            aria-label="Previous 3D ASCII artwork"
            title="Previous 3D ASCII artwork"
            onClick={() => setSceneIndex((s) => (s - 1 + ARTWORK_COLLECTION.length) % ARTWORK_COLLECTION.length)}
            className="px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground transition-colors hover:bg-lapis-soft hover:text-lapis"
          >
            &lt;
          </button>
          <button
            type="button"
            aria-label="Next 3D ASCII artwork"
            title="Next 3D ASCII artwork (auto-rotates every 20s)"
            onClick={() => setSceneIndex((s) => (s + 1) % ARTWORK_COLLECTION.length)}
            className="border-l border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground transition-colors hover:bg-lapis-soft hover:text-lapis"
          >
            &gt;
          </button>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-2 border border-border bg-card/90 px-2.5 py-1.5 backdrop-blur-sm">
        <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-foreground">
          <span className="live-signal-dot relative inline-block h-1.5 w-1.5 rounded-full bg-live" />
          Live 3D Signal Engine
        </span>
        <span className="font-mono text-[9.5px] font-semibold text-lapis">
          36 MCP TOOLS
        </span>
      </div>
    </div>
  )
}
