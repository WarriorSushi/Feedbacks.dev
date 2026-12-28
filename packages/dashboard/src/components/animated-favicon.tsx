'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'

type FaviconFrame = 'idle' | 'blink' | 'wink' | 'glance' | 'spin0' | 'spin1' | 'spin2' | 'spin3'

/**
 * Pure feedbacks.dev logo mark in 32x32 favicon canvas:
 * Dark circular badge + Flamingo Pink rim + strictly 1 pill bar & 2 dots.
 */
function drawFaviconFrame(ctx: CanvasRenderingContext2D, frame: FaviconFrame) {
  ctx.clearRect(0, 0, 32, 32)

  // Crisp circle rim (#F386A1) + dark charcoal fill (#1C1D20)
  ctx.fillStyle = '#F386A1'
  ctx.beginPath()
  ctx.arc(16, 16, 15, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#1C1D20'
  ctx.beginPath()
  ctx.arc(16, 16, 12.5, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#F386A1'

  if (frame === 'idle') {
    // Exact logo: pill bar + 2 dots
    ctx.fillRect(5, 14, 12, 4)
    ctx.fillRect(19, 14, 4, 4)
    ctx.fillRect(24, 14, 4, 4)
    return
  }

  if (frame === 'blink') {
    // Both dots flatten into crisp 1px blink dashes
    ctx.fillRect(5, 14, 12, 3)
    ctx.fillRect(19, 15, 4, 2)
    ctx.fillRect(24, 15, 4, 2)
    return
  }

  if (frame === 'wink') {
    // Left dot open, right dot winks flat
    ctx.fillRect(5, 14, 12, 4)
    ctx.fillRect(19, 13, 4, 4)
    ctx.fillRect(24, 15, 4, 2)
    return
  }

  if (frame === 'glance') {
    // Subtle glance right
    ctx.fillRect(7, 14, 11, 4)
    ctx.fillRect(20, 14, 4, 4)
    ctx.fillRect(25, 14, 3, 4)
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

  // Brief orbital spin + settle blink on route change
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      applyFrame('idle')
      return
    }
    const frames: FaviconFrame[] = ['spin0', 'spin1', 'spin2', 'spin3', 'blink', 'idle']
    const timers: number[] = []
    frames.forEach((frame, index) => {
      timers.push(window.setTimeout(() => applyFrame(frame), index * 95))
    })
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [pathname, applyFrame])

  // Calm periodic wink/blink while tab is visible
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let resetTimer: number | undefined
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      applyFrame('wink')
      resetTimer = window.setTimeout(() => applyFrame('idle'), 900)
    }, 14_000)

    return () => {
      window.clearInterval(interval)
      if (resetTimer) window.clearTimeout(resetTimer)
    }
  }, [applyFrame])

  return null
}
