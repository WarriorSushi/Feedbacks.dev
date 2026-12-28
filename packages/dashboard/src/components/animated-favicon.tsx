'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'

type FaviconFrame = 'idle' | 'wink' | 'hello' | 'spin0' | 'spin1' | 'spin2' | 'spin3'

function drawFaviconFrame(ctx: CanvasRenderingContext2D, frame: FaviconFrame) {
  ctx.clearRect(0, 0, 32, 32)

  // Crisp pixel circle rim (#F386A1) + dark charcoal fill (#1C1D20)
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
    // Pill bar + 2 dots
    ctx.fillRect(6, 14, 11, 4)
    ctx.fillRect(19, 14, 3, 4)
    ctx.fillRect(24, 14, 3, 4)
    return
  }

  if (frame === 'hello') {
    ctx.fillRect(10, 11, 3, 4)
    ctx.fillRect(19, 11, 3, 4)
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(11, 12, 1, 1)
    ctx.fillRect(20, 12, 1, 1)
    ctx.fillStyle = '#F386A1'
    ctx.fillRect(10, 18, 2, 2)
    ctx.fillRect(12, 19, 8, 2)
    ctx.fillRect(20, 18, 2, 2)
    return
  }

  if (frame === 'wink') {
    ctx.fillRect(10, 11, 3, 4)
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(11, 12, 1, 1)
    ctx.fillStyle = '#F386A1'
    ctx.fillRect(18, 13, 5, 2)
    ctx.fillRect(12, 19, 7, 2)
    ctx.fillRect(19, 18, 2, 2)
    return
  }

  // Orbital loading frames (spin0..spin3)
  const step = Number(frame.slice(4)) || 0
  const baseAngle = (step * Math.PI) / 2
  for (let i = 0; i < 4; i++) {
    const a = baseAngle + i * 0.85
    const x = Math.round(16 + Math.cos(a) * 7) - 1
    const y = Math.round(16 + Math.sin(a) * 7) - 1
    ctx.fillStyle = i === 0 ? '#FAB2C4' : '#F386A1'
    ctx.fillRect(x, y, 3, 3)
  }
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

  // Brief orbital spin on route change
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      applyFrame('idle')
      return
    }
    const frames: FaviconFrame[] = ['spin0', 'spin1', 'spin2', 'spin3', 'hello', 'idle']
    const timers: number[] = []
    frames.forEach((frame, index) => {
      timers.push(window.setTimeout(() => applyFrame(frame), index * 120))
    })
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [pathname, applyFrame])

  // Subtle playful periodic wink while tab is visible
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let winkTimeout: number | undefined
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      applyFrame('wink')
      winkTimeout = window.setTimeout(() => applyFrame('idle'), 1400)
    }, 15_000)

    return () => {
      window.clearInterval(interval)
      if (winkTimeout) window.clearTimeout(winkTimeout)
    }
  }, [applyFrame])

  return null
}
