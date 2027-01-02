'use client'

import * as React from 'react'
import Link from 'next/link'
import { Github } from 'lucide-react'
import { BrandWordmark } from '@/components/brand-wordmark'
import { PrivacyChoicesButton } from '@/components/privacy-choices-button'

const BLOCK_FONT: Record<string, string[]> = {
  F: ['#####', '#....', '####.', '#....', '#....'],
  E: ['#####', '#....', '####.', '#....', '#####'],
  D: ['####.', '#...#', '#...#', '#...#', '####.'],
  B: ['####.', '#...#', '####.', '#...#', '####.'],
  A: ['.###.', '#...#', '#####', '#...#', '#...#'],
  C: ['.####', '#....', '#....', '#....', '.####'],
  K: ['#...#', '#..#.', '###..', '#..#.', '#...#'],
  S: ['.####', '#....', '.###.', '....#', '####.'],
  V: ['#...#', '#...#', '#...#', '.#.#.', '..#..'],
  '.': ['.....', '.....', '.....', '..##.', '..##.'],
}

const WORD = 'FEEDBACKS.DEV'

function buildWordMask(): boolean[][] {
  const rows: boolean[][] = Array.from({ length: 5 }, () => [])
  for (let i = 0; i < WORD.length; i++) {
    const glyph = BLOCK_FONT[WORD[i]] || BLOCK_FONT['.']
    for (let r = 0; r < 5; r++) {
      for (const ch of glyph[r]) {
        rows[r].push(ch === '#')
      }
      if (i < WORD.length - 1) rows[r].push(false)
    }
  }
  return rows
}

const WORD_MASK = buildWordMask()
const MASK_H = WORD_MASK.length
const MASK_W = WORD_MASK[0].length
const WAVE_CHARS = ' ·:-=+*#'
const WORD_CHARS = ['#', '@', '%', '▓', '█']

export function LandingEpicFooter({
  signupHref,
  earlyAccessHref,
  earlyAdopterLabel,
}: {
  signupHref: string
  earlyAccessHref: string
  earlyAdopterLabel: string
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const bannerRef = React.useRef<HTMLDivElement>(null)
  const pointerRef = React.useRef({ x: -1, y: -1, active: false })
  const currentYear = Math.max(2027, new Date().getFullYear())

  React.useEffect(() => {
    const canvas = canvasRef.current
    const wrap = bannerRef.current
    if (!canvas || !wrap) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = motionMedia.matches
    let inView = false
    let pageVisible = document.visibilityState === 'visible'
    let rafId = 0
    let lastTs = 0
    let elapsed = 0
    let width = 0
    let height = 0

    const resize = () => {
      const rect = wrap.getBoundingClientRect()
      width = Math.max(300, Math.floor(rect.width))
      height = Math.max(170, Math.floor(rect.height))
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const draw = () => {
      ctx.clearRect(0, 0, width, height)

      // Fit the 77-column wordmark with generous margins across both mobile and desktop
      const cellW = Math.max(3.8, Math.min(12.2, (width - 24) / (MASK_W + 4)))
      const cellH = Math.max(10, Math.min(20, cellW * 1.65))
      const cols = Math.floor(width / cellW)
      const rows = Math.floor(height / cellH)
      const startCol = Math.floor((cols - MASK_W) / 2)
      const startRow = Math.floor((rows - MASK_H) / 2)

      const fontSize = Math.max(7, Math.min(15, Math.round(cellW * 1.38)))
      ctx.font = `700 ${fontSize}px ui-monospace, Menlo, Monaco, monospace`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      const p = pointerRef.current

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const px = (c + 0.5) * cellW
          const py = (r + 0.5) * cellH

          const mr = r - startRow
          const mc = c - startCol
          const inWord = mr >= 0 && mr < MASK_H && mc >= 0 && mc < MASK_W && WORD_MASK[mr][mc]

          // Subtle cursor ripple
          let boost = 0
          if (p.active) {
            const dx = px - p.x
            const dy = py - p.y
            const dist = Math.hypot(dx, dy)
            if (dist < 110) {
              boost = (1 - dist / 110) * 1.4
            }
          }

          if (inWord) {
            const shimmer = Math.sin(c * 0.28 - elapsed * 2.6 + r * 0.55) + boost
            const isBrandPart = mc < 53 // "FEEDBACKS" in flamingo pink, ".DEV" in crisp ivory/emerald
            if (isBrandPart) {
              ctx.fillStyle = shimmer > 0.6 ? '#F9B4C6' : shimmer > -0.2 ? '#F386A1' : '#D96686'
            } else {
              ctx.fillStyle = shimmer > 0.55 ? '#6EE7B7' : '#FAF9F5'
            }
            const glyphIdx = Math.min(
              WORD_CHARS.length - 1,
              Math.max(0, Math.floor(((shimmer + 1.2) / 2.4) * WORD_CHARS.length)),
            )
            ctx.fillText(WORD_CHARS[glyphIdx], px, py)
          } else {
            const wave =
              Math.sin(c * 0.16 + elapsed * 1.35 + r * 0.35) * 0.5 +
              Math.cos(c * 0.08 - elapsed * 0.9 - r * 0.45) * 0.5 +
              boost
            const norm = Math.max(0, Math.min(1, (wave + 1) / 2.35))
            const idx = Math.floor(norm * (WAVE_CHARS.length - 1))
            const ch = WAVE_CHARS[idx]
            if (ch === ' ') continue

            if (boost > 0.35) {
              ctx.fillStyle = 'rgba(243, 134, 161, 0.52)'
            } else if (norm > 0.72) {
              ctx.fillStyle = 'rgba(52, 211, 153, 0.26)'
            } else {
              ctx.fillStyle = 'rgba(234, 232, 223, 0.16)'
            }
            ctx.fillText(ch, px, py)
          }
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
      elapsed += dt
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
            { threshold: 0.02 },
          )
        : null
    if (io) io.observe(wrap)
    else inView = true

    const onVisibility = () => {
      pageVisible = document.visibilityState === 'visible'
      sync()
    }
    const onMotion = () => {
      reducedMotion = motionMedia.matches
      sync()
    }
    const onPointerMove = (e: PointerEvent) => {
      const rect = wrap.getBoundingClientRect()
      pointerRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top, active: true }
    }
    const onPointerLeave = () => {
      pointerRef.current.active = false
    }

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { resize(); draw() }) : null
    if (ro) ro.observe(wrap)

    resize()
    draw()
    sync()

    document.addEventListener('visibilitychange', onVisibility)
    motionMedia.addEventListener('change', onMotion)
    wrap.addEventListener('pointermove', onPointerMove)
    wrap.addEventListener('pointerleave', onPointerLeave)

    return () => {
      stop()
      io?.disconnect()
      ro?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      motionMedia.removeEventListener('change', onMotion)
      wrap.removeEventListener('pointermove', onPointerMove)
      wrap.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [])

  return (
    <footer className="lp-epic-footer border-t-[2px] border-[#1A1A1A]">
      {/* Upper Super-SaaS Architecture Grid */}
      <div className="mx-auto max-w-[1180px] px-4 pb-12 pt-16 sm:px-8 sm:pb-14 sm:pt-20">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Brand Column */}
          <div className="lg:col-span-5">
            <Link href="/" className="inline-flex items-center" aria-label="feedbacks.dev home">
              <BrandWordmark pinkBrand onDark className="text-[19px]" markClassName="h-7 w-7" />
            </Link>
            <p className="mt-4 max-w-[380px] text-[14.5px] leading-relaxed text-[#B6B9C3]">
              The ~20 KB flight-recorder widget, MRR-ranked inbox, and 36-tool Remote MCP engine that turns raw customer bugs into verified fixes.
            </p>

            <div className="mt-5 inline-flex flex-wrap items-center gap-2 border border-[#34D399]/30 bg-[#0D1412]/80 px-3 py-1.5 font-mono text-[10.5px] font-semibold text-[#6EE7B7]">
              <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />
              <span>ALL SYSTEMS OPERATIONAL · $19/MO FLAT PRO</span>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href={signupHref} className="lp-btn-3d lp-btn-sm lp-btn-pink">
                Start Free &rarr;
              </Link>
              <Link href="/docs/quickstart" prefetch={false} className="lp-btn-3d lp-btn-sm">
                Quickstart Docs
              </Link>
            </div>
          </div>

          {/* Product Column */}
          <div className="lg:col-span-2">
            <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#F386A1]">
              Product
            </h3>
            <ul className="mt-4 space-y-2.5 text-[13.5px] text-[#C6C8D1]">
              <li><Link href="/#features" className="transition-colors hover:text-[#FAF9F5]">Features</Link></li>
              <li><Link href="/#demo" className="transition-colors hover:text-[#FAF9F5]">Live 10s Sandbox</Link></li>
              <li><Link href="/#capabilities" className="transition-colors hover:text-[#FAF9F5]">Capabilities</Link></li>
              <li><Link href="/#stack-compare" className="transition-colors hover:text-[#FAF9F5]">Stack Comparison</Link></li>
              <li><Link href="/pricing" className="transition-colors hover:text-[#FAF9F5]">Pricing</Link></li>
              <li><Link href="/feedback-widget" className="transition-colors hover:text-[#FAF9F5]">Feedbacks Widget</Link></li>
              <li><Link href="/boards" className="transition-colors hover:text-[#FAF9F5]">Public Boards</Link></li>
            </ul>
          </div>

          {/* Compare & Switch Column */}
          <div className="lg:col-span-2">
            <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#F386A1]">
              Compare
            </h3>
            <ul className="mt-4 space-y-2.5 text-[13.5px] text-[#C6C8D1]">
              <li><Link href="/canny-alternative" className="transition-colors hover:text-[#FAF9F5]">vs Canny</Link></li>
              <li><Link href="/featurebase-alternative" className="transition-colors hover:text-[#FAF9F5]">vs Featurebase</Link></li>
              <li><Link href="/userjot-alternative" className="transition-colors hover:text-[#FAF9F5]">vs UserJot</Link></li>
              <li><Link href="/#pricing-calculator" className="transition-colors hover:text-[#FAF9F5]">Savings Calculator</Link></li>
              <li>
                <Link href={earlyAccessHref} className="font-medium text-[#F79BB2] transition-colors hover:text-[#FAF9F5]">
                  {earlyAdopterLabel}
                </Link>
              </li>
            </ul>
          </div>

          {/* Developers & AI Column */}
          <div className="lg:col-span-3">
            <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#F386A1]">
              Developers &amp; AI
            </h3>
            <ul className="mt-4 space-y-2.5 text-[13.5px] text-[#C6C8D1]">
              <li><Link href="/docs" prefetch={false} className="transition-colors hover:text-[#FAF9F5]">Documentation</Link></li>
              <li><Link href="/docs/api/mcp" prefetch={false} className="transition-colors hover:text-[#FAF9F5]">36-Tool Remote MCP</Link></li>
              <li><Link href="/feedback-widget/nextjs" prefetch={false} className="transition-colors hover:text-[#FAF9F5]">Next.js Integration</Link></li>
              <li><Link href="/llms.txt" prefetch={false} className="font-mono text-[12.5px] transition-colors hover:text-[#34D399]">llms.txt</Link></li>
              <li><Link href="/pricing.md" prefetch={false} className="font-mono text-[12.5px] transition-colors hover:text-[#34D399]">pricing.md</Link></li>
              <li>
                <a
                  href="https://github.com/WarriorSushi/Feedbacks.dev"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#FAF9F5]"
                >
                  <Github className="h-3.5 w-3.5" />
                  <span>GitHub Repository</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Monumental Interactive ASCII Signal Art Canvas */}
        <div
          ref={bannerRef}
          className="lp-epic-footer-grid relative mt-14 h-[175px] w-full overflow-hidden border border-[#FAF9F5]/14 bg-[#0B0D12]/90 sm:h-[220px]"
        >
          <div className="pointer-events-none absolute left-3 top-2.5 z-10 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#9BA1AE]">
            SIGNAL STREAM<span className="hidden sm:inline"> · MOVE CURSOR TO RIPPLE</span>
          </div>
          <div className="pointer-events-none absolute right-3 top-2.5 z-10 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#34D399]">
            [ 36 MCP TOOLS ONLINE ]
          </div>
          <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />
        </div>
      </div>

      {/* Bottom-most Standard Copyright & Legal Bar */}
      <div className="border-t border-[#FAF9F5]/12 bg-[#0A0C10]/95">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-5 font-mono text-[11.5px] text-[#9BA1AE] sm:px-8">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>&copy; {currentYear} feedbacks.dev. All rights reserved.</span>
            <span className="hidden text-[#FAF9F5]/25 sm:inline">|</span>
            <span>FSL-1.1-MIT · Built for teams &amp; coding agents</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/privacy" className="transition-colors hover:text-[#FAF9F5] hover:underline">Privacy</Link>
            <PrivacyChoicesButton />
            <Link href="/terms" className="transition-colors hover:text-[#FAF9F5] hover:underline">Terms</Link>
            <a
              href="https://github.com/WarriorSushi/Feedbacks.dev"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-[#FAF9F5] hover:underline"
            >
              <Github className="h-3.5 w-3.5" />
              GitHub
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
