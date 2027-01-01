'use client'

import * as React from 'react'
import { useTheme } from 'next-themes'
import { cn } from '@/lib/utils'

const BRAILLE_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'] as const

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

const EMPTY_ART_MAP = {
  inbox: [
    '┌──────────────────┐',
    '│  [ INBOX · 00 ]  │',
    '│   ·· · ·· · ··   │',
    '│  awaiting signal │',
    '└──────────────────┘',
  ].join('\n'),
  signals: [
    '  . · : + * + : · . ',
    '  ──┤ SIGNAL 0 ├──  ',
    '  · · · · · · · · · ',
  ].join('\n'),
  projects: [
    '┌───┐  ┌───┐  ┌───┐',
    '│ + │──│   │──│   │',
    '└───┘  └───┘  └───┘',
  ].join('\n'),
  keys: [
    '┌─ fb_live_•••• ──┐',
    '│  ○─┬─┬─  scoped │',
    '└─────────────────┘',
  ].join('\n'),
  updates: [
    '┌──────────────────┐',
    '│  [ WHATS · NEW ] │',
    '│   + v1.0 draft   │',
    '│  ready to ship   │',
    '└──────────────────┘',
  ].join('\n'),
  webhooks: [
    '┌──────────────────┐',
    '│  [ HOOK · IDLE ] │',
    '│   ○──> https://  │',
    '│  0 events routed │',
    '└──────────────────┘',
  ].join('\n'),
  boards: [
    '┌──────────────────┐',
    '│  [ BOARD · 00 ]  │',
    '│   ▲ +1  idea     │',
    '│  open for votes  │',
    '└──────────────────┘',
  ].join('\n'),
  terminal: [
    '┌──────────────────┐',
    '│  [ MCP · TRACE ] │',
    '│  $ tools/call _  │',
    '│  idle · 28 live  │',
    '└──────────────────┘',
  ].join('\n'),
  error: [
    '┌──────────────────┐',
    '│  [ ERR · HALT ]  │',
    '│   ! connection   │',
    '│   retry or home  │',
    '└──────────────────┘',
  ].join('\n'),
} as const

export function AsciiEmptyArt({
  variant = 'inbox',
  className,
}: {
  variant?: keyof typeof EMPTY_ART_MAP
  className?: string
}) {
  const isError = variant === 'error'
  return (
    <pre
      aria-hidden="true"
      className={cn(
        'ascii-art-box max-w-full select-none overflow-hidden whitespace-pre text-[10.5px] leading-[1.35]',
        isError ? 'text-destructive/80' : 'text-muted-foreground/75',
        className,
      )}
    >
      {EMPTY_ART_MAP[variant]}
    </pre>
  )
}

const SIGNAL_GLYPHS = '·:+*#@'

/**
 * Lightweight, theme-aware animated ASCII signal-stream canvas for the
 * dashboard "Ship from live signals" hero panel. Respects light/dark theme,
 * prefers-reduced-motion, and tab visibility.
 */
const ARTWORK_COLLECTION = [
  { id: 'radar', title: '01 · Signal Radar' },
  { id: 'blackbox', title: '02 · Flight Blackbox' },
  { id: 'loom', title: '03 · Agent Neural Loom' },
  { id: 'orbital', title: '04 · Orbital Dish' },
  { id: 'spectrum', title: '05 · Harmonic Spectrum' },
  { id: 'velocity', title: '06 · Ship Velocity' },
  { id: 'circuit', title: '07 · Circuit Matrix' },
  { id: 'constellation', title: '08 · Constellation' },
] as const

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
    let t = 2.4
    let last = 0
    let w = 0
    let h = 0

    const draw = () => {
      if (w <= 0 || h <= 0) return
      ctx.fillStyle = isDark ? '#1E222D' : '#F1F0E9'
      ctx.fillRect(0, 0, w, h)

      const cellX = 11
      const cellY = 14
      const cols = Math.floor(w / cellX)
      const rows = Math.floor(h / cellY)
      const offsetX = Math.floor((w - cols * cellX) / 2)
      const offsetY = Math.floor((h - rows * cellY) / 2)

      ctx.font = '10.5px "Space Mono", "JetBrains Mono", ui-monospace, monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      const mode = sceneRef.current % ARTWORK_COLLECTION.length
      const centerC = (cols - 1) / 2
      const centerR = (rows - 1) / 2

      for (let r = 0; r < rows; r++) {
        const y = offsetY + r * cellY + cellY * 0.5
        const midDist = Math.abs(r - centerR)
        for (let c = 0; c < cols; c++) {
          const x = offsetX + c * cellX + cellX * 0.5
          let energy = 0.2
          let highlight = 0
          let ch = '·'

          if (mode === 0) {
            const beamX = ((t * 0.22) % 1.25 - 0.12) * cols
            const wave = Math.sin(c * 0.34 - t * 1.9 + r * 0.65)
            const pulse = Math.cos(c * 0.18 + t * 1.2 - r * 0.45)
            highlight = Math.max(0, 1 - Math.abs(c - beamX) / 3.2)
            energy = Math.max(0, Math.min(1, 0.22 + (wave * 0.5 + 0.5) * 0.38 + (pulse * 0.5 + 0.5) * 0.15 + highlight * 0.55 - midDist * 0.035))
            const idx = Math.min(SIGNAL_GLYPHS.length - 1, Math.floor(energy * SIGNAL_GLYPHS.length))
            ch = energy > 0.28 ? SIGNAL_GLYPHS[idx] : '·'
          } else if (mode === 1) {
            const drop = (r * 0.42 + c * 1.37 - t * 2.1) % 6
            const active = drop < 0 ? drop + 6 : drop
            highlight = active < 0.85 ? 1 - active : 0
            energy = Math.max(0.12, Math.min(1, (1 - active / 5.5) * 0.85))
            const glyphs = '·:01=+*#@'
            ch = glyphs[Math.min(glyphs.length - 1, Math.floor(energy * glyphs.length))]
          } else if (mode === 2) {
            const s1 = Math.sin(c * 0.28 + t * 1.5) * (rows * 0.26) + centerR
            const s2 = Math.cos(c * 0.24 - t * 1.3) * (rows * 0.24) + centerR
            const d1 = Math.abs(r - s1)
            const d2 = Math.abs(r - s2)
            const minD = Math.min(d1, d2)
            highlight = d1 < 1.1 && d2 < 1.1 ? 0.95 : 0
            energy = Math.max(0.1, Math.min(1, 1 - minD / 3.4))
            ch = minD < 0.8 ? (d1 < d2 ? '◈' : '◇') : minD < 1.8 ? '+' : '·'
          } else if (mode === 3) {
            const dx = (c - centerC) * 0.85
            const dy = r - centerR
            const dist = Math.sqrt(dx * dx + dy * dy)
            const angle = Math.atan2(dy, dx)
            const sweep = ((t * 1.15) % (Math.PI * 2)) - Math.PI
            const angDiff = Math.abs(Math.atan2(Math.sin(angle - sweep), Math.cos(angle - sweep)))
            const ring = Math.abs(Math.sin(dist * 0.85 - t * 1.2))
            highlight = angDiff < 0.35 && dist < Math.min(cols, rows) * 0.55 ? 0.9 : 0
            energy = Math.max(0.12, Math.min(1, ring * 0.72 + highlight * 0.45))
            ch = dist < 1.2 ? '◎' : ring > 0.82 ? '○' : energy > 0.45 ? '+' : '·'
          } else if (mode === 4) {
            const amp = (Math.sin(c * 0.45 + t * 2.1) * 0.5 + 0.5) * 0.55 + (Math.cos(c * 0.22 - t * 1.4) * 0.5 + 0.5) * 0.35
            const barTop = rows - 1 - Math.floor(amp * (rows - 2))
            const inBar = r >= barTop
            highlight = r === barTop ? 0.9 : 0
            energy = inBar ? Math.min(1, 0.45 + ((rows - r) / rows) * 0.55) : 0.14
            ch = r === barTop ? '▲' : inBar ? (c % 2 === 0 ? '▮' : '=') : '·'
          } else if (mode === 5) {
            const phase = (c - t * 4.2 - Math.abs(r - centerR) * 1.35) % 7
            const norm = phase < 0 ? phase + 7 : phase
            highlight = norm < 0.95 ? 0.88 : 0
            energy = norm < 2.4 ? 1 - norm / 3 : 0.15
            ch = norm < 1.0 ? '>' : norm < 2.1 ? '-' : '·'
          } else if (mode === 6) {
            const onBus = r % 3 === 1 || c % 4 === 2
            const packet = Math.sin((c + r) * 0.5 - t * 2.6)
            highlight = onBus && packet > 0.86 ? 0.92 : 0
            energy = onBus ? (packet > 0.4 ? 0.78 : 0.42) : 0.12
            ch = r % 3 === 1 && c % 4 === 2 ? (packet > 0.6 ? '▣' : '┼') : r % 3 === 1 ? '─' : c % 4 === 2 ? '│' : '·'
          } else {
            const seed = Math.sin(c * 12.9898 + r * 78.233) * 43758.5453
            const frac = seed - Math.floor(seed)
            const twinkle = Math.sin(t * 2.0 + frac * 18) * 0.5 + 0.5
            const isStar = frac > 0.91
            const isMinor = frac > 0.82
            highlight = isStar && twinkle > 0.65 ? 0.9 : 0
            energy = isStar ? 0.55 + twinkle * 0.45 : isMinor ? 0.38 : 0.12
            ch = isStar ? (twinkle > 0.55 ? '✦' : '*') : isMinor ? '+' : '·'
          }

          if (highlight > 0.52) {
            ctx.fillStyle = isDark
              ? `rgba(243, 134, 161, ${(0.55 + highlight * 0.4).toFixed(2)})`
              : `rgba(219, 106, 134, ${(0.65 + highlight * 0.3).toFixed(2)})`
          } else if (energy > 0.66) {
            ctx.fillStyle = isDark
              ? `rgba(147, 184, 248, ${(energy * 0.85).toFixed(2)})`
              : `rgba(52, 107, 203, ${(energy * 0.82).toFixed(2)})`
          } else if (energy > 0.48 && (r + c) % 5 === 0) {
            ctx.fillStyle = isDark ? 'rgba(3, 170, 92, 0.65)' : 'rgba(3, 145, 78, 0.7)'
          } else {
            ctx.fillStyle = isDark
              ? `rgba(228, 228, 231, ${(0.1 + energy * 0.28).toFixed(2)})`
              : `rgba(24, 24, 27, ${(0.1 + energy * 0.28).toFixed(2)})`
          }

          ctx.fillText(ch, x, y)
        }
      }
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
      if (last) t += Math.min(0.05, (ts - last) / 1000)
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
            aria-label="Previous ASCII artwork"
            title="Previous ASCII artwork"
            onClick={() => setSceneIndex((s) => (s - 1 + ARTWORK_COLLECTION.length) % ARTWORK_COLLECTION.length)}
            className="px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground transition-colors hover:bg-lapis-soft hover:text-lapis"
          >
            &lt;
          </button>
          <button
            type="button"
            aria-label="Next ASCII artwork"
            title="Next ASCII artwork (auto-rotates every 20s)"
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
          Live Signal Stream
        </span>
        <span className="font-mono text-[9.5px] font-semibold text-lapis">
          36 MCP TOOLS
        </span>
      </div>
    </div>
  )
}
