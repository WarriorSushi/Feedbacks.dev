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
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) return undefined
    const id = window.setInterval(() => {
      setFrame((f) => (f + 1) % BRAILLE_FRAMES.length)
    }, 85)
    return () => window.clearInterval(id)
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
export function AsciiDashboardHero({ className }: { className?: string }) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'

  React.useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = motionQuery.matches
    let visible = document.visibilityState === 'visible'
    let raf: number | null = null
    let t = 2.4
    let last = 0
    let w = 0
    let h = 0

    const draw = () => {
      if (w <= 0 || h <= 0) return
      ctx.fillStyle = isDark ? '#141418' : '#F4F4F0'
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

      const beamX = ((t * 0.22) % 1.25 - 0.12) * cols

      for (let r = 0; r < rows; r++) {
        const y = offsetY + r * cellY + cellY * 0.5
        const midDist = Math.abs(r - (rows - 1) / 2)
        for (let c = 0; c < cols; c++) {
          const x = offsetX + c * cellX + cellX * 0.5
          const wave = Math.sin(c * 0.34 - t * 1.9 + r * 0.65)
          const pulse = Math.cos(c * 0.18 + t * 1.2 - r * 0.45)
          const beamBoost = Math.max(0, 1 - Math.abs(c - beamX) / 3.2)
          const energy = Math.max(0, Math.min(1, 0.22 + (wave * 0.5 + 0.5) * 0.38 + (pulse * 0.5 + 0.5) * 0.15 + beamBoost * 0.55 - midDist * 0.035))

          const idx = Math.min(SIGNAL_GLYPHS.length - 1, Math.floor(energy * SIGNAL_GLYPHS.length))
          const ch = energy > 0.28 ? SIGNAL_GLYPHS[idx] : '·'

          if (beamBoost > 0.52) {
            ctx.fillStyle = isDark
              ? `rgba(243, 134, 161, ${(0.55 + beamBoost * 0.4).toFixed(2)})`
              : `rgba(219, 106, 134, ${(0.65 + beamBoost * 0.3).toFixed(2)})`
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
      if (reduced || !visible) { stop(); return }
      if (last) t += Math.min(0.05, (ts - last) / 1000)
      last = ts
      draw()
      raf = window.requestAnimationFrame(tick)
    }

    const sync = () => {
      if (!reduced && visible && w > 0 && h > 0) {
        if (raf === null) raf = window.requestAnimationFrame(tick)
      } else {
        stop()
        draw()
      }
    }

    const onMotion = () => { reduced = motionQuery.matches; sync() }
    const onVis = () => { visible = document.visibilityState === 'visible'; sync() }
    const ro = new ResizeObserver(() => { resize(); sync() })

    resize()
    sync()
    ro.observe(container)
    motionQuery.addEventListener('change', onMotion)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      stop()
      ro.disconnect()
      motionQuery.removeEventListener('change', onMotion)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [isDark])

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn(
        'relative hidden overflow-hidden border-l border-border bg-surface-soft/75 lg:flex lg:flex-col',
        className,
      )}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 border border-border bg-card/90 px-2.5 py-1.5 backdrop-blur-sm">
        <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-live" />
          Live Signal Stream
        </span>
        <span className="font-mono text-[9.5px] font-semibold text-lapis">
          28 MCP TOOLS
        </span>
      </div>
    </div>
  )
}
