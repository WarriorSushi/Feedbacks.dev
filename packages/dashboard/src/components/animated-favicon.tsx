'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'

type FaviconFrame = 'logo' | 'morph' | 'face' | 'wink' | 'spin0' | 'spin1' | 'spin2' | 'spin3'

/**
 * Pure feedbacks.dev logo mark in 32x32 favicon canvas:
 * Exact horizontal logo at rest; bar drops down to mouth & 2 dots rise to eyes on wake, then folds back.
 */
function drawFaviconFrame(ctx: CanvasRenderingContext2D, frame: FaviconFrame) {
  ctx.clearRect(0, 0, 32, 32)

  ctx.fillStyle = '#F386A1'
  ctx.beginPath()
  ctx.arc(16, 16, 15, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#1C1D20'
  ctx.beginPath()
  ctx.arc(16, 16, 12.5, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#F386A1'

  if (frame === 'logo') {
    // Exact logo: pill bar + 2 dots
    ctx.fillRect(5, 14, 12, 4)
    ctx.fillRect(19, 14, 4, 4)
    ctx.fillRect(24, 14, 4, 4)
    return
  }

  if (frame === 'morph') {
    // Mid-transition: bar moving down, dots moving up
    ctx.fillRect(7, 17, 12, 4)
    ctx.fillRect(14, 11, 4, 4)
    ctx.fillRect(21, 11, 4, 4)
    return
  }

  if (frame === 'face') {
    // 2 dots as eyes above + bar dropped down as mouth
    ctx.fillRect(9, 10, 4, 4)
    ctx.fillRect(19, 10, 4, 4)
    ctx.fillRect(10, 20, 12, 3)
    return
  }

  if (frame === 'wink') {
    // Left dot eye open, right dot winks flat + bar mouth below
    ctx.fillRect(9, 10, 4, 4)
    ctx.fillRect(19, 12, 4, 2)
    ctx.fillRect(10, 20, 12, 3)
    return
  }

  // Orbital chasing bar + 2 dots (spin0..spin3)
  const step = Number(frame.slice(4)) || 0
  const baseAngle = (step * Math.PI) / 2
  for (let i = 0; i < 3; i++) {
    const a = baseAngle + i * 0.35
    const x = Math.round(16 + Math.cos(a) * 7.5) - 1
    const y = Math.round(16 + Math.sin(a) * 7.5) - 1
    ctx.fillStyle = '#F386A1'
    ctx.fillRect(x, y, 3, 3)
  }
  const d1a = baseAngle + 2.2
  const d2a = baseAngle + 3.0
  ctx.fillStyle = '#F386A1'
  ctx.fillRect(Math.round(16 + Math.cos(d1a) * 7.5) - 1, Math.round(16 + Math.sin(d1a) * 7.5) - 1, 3, 3)
  ctx.fillStyle = '#FAB2C4'
  ctx.fillRect(Math.round(16 + Math.cos(d2a) * 7.5) - 1, Math.round(16 + Math.sin(d2a) * 7.5) - 1, 3, 3)
}

export function AnimatedFavicon() {
  const pathname = usePathname()
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const linkRef = React.useRef<HTMLLinkElement | null>(null)

  const applyFrame = React.useCallback((frame: FaviconFrame) => {
    if (typeof document === 'undefined') return
    if (!canvasRef.current) {
      const c = document.createElement('canvas')
      c.width = 32
      c.height = 32
      canvasRef.current = c
    }
    const ctx = canvasRef.current.getContext('2d')
    if (!ctx) return
    drawFaviconFrame(ctx, frame)
    const dataUrl = canvasRef.current.toDataURL('image/png')

    if (!linkRef.current) {
      let existing = document.querySelector<HTMLLinkElement>('link[rel="icon"][data-animated-favicon]')
      if (!existing) {
        existing = document.createElement('link')
        existing.rel = 'icon'
        existing.type = 'image/png'
        existing.setAttribute('data-animated-favicon', '1')
        document.head.appendChild(existing)
      }
      linkRef.current = existing
    }
    linkRef.current.href = dataUrl
  }, [])

  // Brief orbital spin -> morph to face -> return to logo on route change
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      applyFrame('logo')
      return
    }
    const frames: FaviconFrame[] = ['spin0', 'spin1', 'spin2', 'spin3', 'face', 'morph', 'logo']
    const timers: number[] = []
    frames.forEach((frame, index) => {
      timers.push(window.setTimeout(() => applyFrame(frame), index * 95))
    })
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [pathname, applyFrame])

  // Calm periodic wake (logo -> morph -> wink -> morph -> logo) while tab is visible
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let timers: number[] = []
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      timers.forEach((t) => window.clearTimeout(t))
      const sequence: Array<[number, FaviconFrame]> = [
        [0, 'morph'],
        [100, 'face'],
        [240, 'wink'],
        [850, 'face'],
        [1000, 'morph'],
        [1100, 'logo'],
      ]
      timers = sequence.map(([ms, f]) => window.setTimeout(() => applyFrame(f), ms))
    }, 15_000)

    return () => {
      window.clearInterval(interval)
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [applyFrame])

  return null
}
