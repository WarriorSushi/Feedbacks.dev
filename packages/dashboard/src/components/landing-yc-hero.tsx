'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowRight, Check, Copy } from 'lucide-react'
import { cn } from '@/lib/utils'

type StackKey = 'nextjs' | 'html' | 'rn' | 'flutter'
type ModeKey = 'prompt' | 'mcp' | 'snippet'

const STACK_OPTIONS: readonly { id: StackKey; label: string }[] = [
  { id: 'nextjs', label: 'Next.js' },
  { id: 'html', label: 'HTML' },
  { id: 'rn', label: 'React Native' },
  { id: 'flutter', label: 'Flutter' },
]

const MODE_OPTIONS: readonly { id: ModeKey; label: string }[] = [
  { id: 'prompt', label: 'Vibe Prompt' },
  { id: 'mcp', label: 'MCP (/api/mcp)' },
  { id: 'snippet', label: 'Snippet' },
]

const SNIPPET_BY_STACK: Record<StackKey, string> = {
  nextjs: `<Script
  src="https://app.feedbacks.dev/widget/latest.js"
  data-project="fb_pub_your_project_key"
  strategy="afterInteractive"
/>`,
  html: `<script
  src="https://app.feedbacks.dev/widget/latest.js"
  data-project="fb_pub_your_project_key"
  defer
></script>`,
  rn: `await fetch('https://app.feedbacks.dev/api/v1/feedback', {
  method: 'POST',
  headers: { 'x-project-key': 'fb_pub_your_project_key' },
  body: JSON.stringify({ message, type: 'bug', device: Platform.OS }),
})`,
  flutter: `await http.post(
  Uri.parse('https://app.feedbacks.dev/api/v1/feedback'),
  headers: { 'x-project-key': 'fb_pub_your_project_key' },
  body: jsonEncode({'message': message, 'type': 'bug'}),
);`,
}

const PROMPT_BY_STACK: Record<StackKey, string> = {
  nextjs: `Install feedbacks.dev in this Next.js app:
1. Add <Script src="https://app.feedbacks.dev/widget/latest.js" data-project="fb_pub_..." strategy="afterInteractive" />
2. Connect Remote MCP: https://app.feedbacks.dev/api/mcp`,
  html: `Add feedbacks.dev to this web app:
1. Insert <script src="https://app.feedbacks.dev/widget/latest.js" data-project="fb_pub_..." defer></script>
2. Connect Remote MCP: https://app.feedbacks.dev/api/mcp`,
  rn: `Wire feedbacks.dev into this React Native app:
1. Add a feedback modal posting to /api/v1/feedback with device & console context
2. Connect Remote MCP: https://app.feedbacks.dev/api/mcp`,
  flutter: `Wire feedbacks.dev into this Flutter app:
1. Add a shake/button sheet posting to /api/v1/feedback with screenshot & device info
2. Connect Remote MCP: https://app.feedbacks.dev/api/mcp`,
}

const MCP_CONFIG = `{
  "mcpServers": {
    "feedbacks": {
      "url": "https://app.feedbacks.dev/api/mcp",
      "headers": {
        "Authorization": "Bearer fb_live_your_scoped_key"
      }
    }
  }
}`

const MONO_STACK =
  "'JetBrains Mono', 'SF Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"

const TOPO_CHARS = ' .·:;+=*#%'

type Rgb = readonly [number, number, number]

const AURORA_STOPS: readonly Rgb[] = [
  [243, 134, 161], // Flamingo #F386A1
  [139, 110, 205], // Purple #8B6ECD
  [9, 174, 161], // Teal #09AEA1
  [243, 166, 94], // Tangerine #F3A65E
]

function lerpColor(a: Rgb, b: Rgb, t: number): Rgb {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ]
}

function sampleAurora(u: number): Rgb {
  const clamped = Math.max(0, Math.min(1, u))
  const scaled = clamped * (AURORA_STOPS.length - 1)
  const idx = Math.min(AURORA_STOPS.length - 2, Math.floor(scaled))
  const local = scaled - idx
  return lerpColor(AURORA_STOPS[idx], AURORA_STOPS[idx + 1], local)
}

function drawAuroraTopo(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
): void {
  ctx.fillStyle = '#09090C'
  ctx.fillRect(0, 0, w, h)

  // Soft underlying atmospheric glow
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.4, 24, w * 0.5, h * 0.42, Math.max(w, h) * 0.62)
  glow.addColorStop(0, 'rgba(139, 110, 205, 0.22)')
  glow.addColorStop(0.42, 'rgba(243, 134, 161, 0.14)')
  glow.addColorStop(0.72, 'rgba(9, 174, 161, 0.11)')
  glow.addColorStop(1, 'rgba(9, 9, 12, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  const compact = w < 640
  const cellX = compact ? 13 : 15
  const cellY = compact ? 16 : 18
  const cols = Math.ceil(w / cellX) + 1
  const rows = Math.ceil(h / cellY) + 1

  ctx.font = `${compact ? 10 : 11.5}px ${MONO_STACK}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const speed = t * 0.34

  for (let r = 0; r < rows; r++) {
    const ny = r / rows
    for (let c = 0; c < cols; c++) {
      const nx = c / cols

      const f1 = Math.sin(nx * 5.0 + speed + Math.cos(ny * 3.6 - speed * 0.7) * 1.1)
      const f2 = Math.cos(ny * 5.8 - speed * 0.55 + Math.sin(nx * 4.2 + speed * 0.45) * 1.0)
      const f3 = Math.sin((nx + ny) * 6.8 + speed * 0.38) * 0.45
      const raw = (f1 + f2 + f3) / 2.45
      const norm = Math.max(0, Math.min(1, (raw + 1) * 0.5))

      const contour = Math.abs(Math.sin(norm * Math.PI * 4.5))
      const band = contour > 0.84 ? 1.0 : contour * 0.42
      const intensity = Math.max(0, Math.min(1, norm * 0.48 + band * 0.52))
      if (intensity < 0.24) continue

      // Slightly soften center behind headline so copy stays effortless to read
      const dx = nx - 0.5
      const dy = ny - 0.34
      const centerDist = Math.hypot(dx * 1.05, dy * 1.4)
      const centerDim = centerDist < 0.3 ? 0.42 + (centerDist / 0.3) * 0.58 : 1.0

      const charIndex = Math.min(TOPO_CHARS.length - 1, Math.floor(intensity * TOPO_CHARS.length))
      const ch = TOPO_CHARS[charIndex]
      if (ch === ' ') continue

      const colorU = (nx * 0.78 + ny * 0.22 + Math.sin(t * 0.16) * 0.12 + 1) % 1
      const rgb = sampleAurora(colorU)
      const alpha = Math.min(0.84, (0.14 + intensity * 0.56) * centerDim)

      ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`
      ctx.fillText(ch, c * cellX + cellX * 0.5, r * cellY + cellY * 0.5)
    }
  }
}

function DitheredAuroraTopoCanvas() {
  const wrapRef = React.useRef<HTMLDivElement | null>(null)
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)

  React.useEffect(() => {
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    if (!wrap || !canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = motionQuery.matches
    let pageVisible = document.visibilityState === 'visible'
    let inView = true
    let rafId: number | null = null
    let elapsed = 2.4
    let lastTs = 0
    let width = 0
    let height = 0

    const resize = () => {
      const rect = wrap.getBoundingClientRect()
      width = Math.round(rect.width)
      height = Math.round(rect.height)
      if (width <= 0 || height <= 0) return

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const bw = Math.round(width * dpr)
      const bh = Math.round(height * dpr)
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw
        canvas.height = bh
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      drawAuroraTopo(ctx, width, height, elapsed)
    }

    const stop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
      lastTs = 0
    }

    const canRun = () => !reducedMotion && pageVisible && inView && width > 0 && height > 0

    const tick = (ts: number) => {
      if (!canRun()) {
        stop()
        return
      }
      if (lastTs === 0) {
        lastTs = ts
      } else {
        elapsed += Math.min(0.05, (ts - lastTs) / 1000)
        lastTs = ts
      }
      drawAuroraTopo(ctx, width, height, elapsed)
      rafId = window.requestAnimationFrame(tick)
    }

    const sync = () => {
      if (canRun()) {
        if (rafId === null) {
          lastTs = 0
          rafId = window.requestAnimationFrame(tick)
        }
      } else {
        stop()
        if (width > 0 && height > 0) drawAuroraTopo(ctx, width, height, elapsed)
      }
    }

    const resizeObs = new ResizeObserver(() => {
      resize()
      sync()
    })
    const ioObs = new IntersectionObserver(
      (entries) => {
        inView = entries.some((entry) => entry.isIntersecting)
        sync()
      },
      { threshold: 0.05 },
    )
    const onMotion = () => {
      reducedMotion = motionQuery.matches
      sync()
    }
    const onVis = () => {
      pageVisible = document.visibilityState === 'visible'
      sync()
    }

    resize()
    sync()
    resizeObs.observe(wrap)
    ioObs.observe(wrap)
    motionQuery.addEventListener('change', onMotion)
    document.addEventListener('visibilitychange', onVis)

    return () => {
      stop()
      resizeObs.disconnect()
      ioObs.disconnect()
      motionQuery.removeEventListener('change', onMotion)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  return (
    <div ref={wrapRef} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#09090C]">
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 34%, rgba(9,9,12,0.12) 0%, rgba(9,9,12,0.68) 72%, #09090C 100%), linear-gradient(180deg, rgba(9,9,12,0.5) 0%, rgba(9,9,12,0) 18%, rgba(9,9,12,0) 72%, #09090C 100%)',
        }}
      />
    </div>
  )
}

const PIPELINE_STAGES = [
  { label: '18.8 KB WIDGET', accent: 'text-flamingo' },
  { label: 'FLIGHT RECORDER', accent: 'text-[#C4B5FD]' },
  { label: 'MRR SIGNALS 2.1', accent: 'text-[#83A4DD]' },
  { label: '28 MCP TOOLS', accent: 'text-[#5EEAD4]' },
  { label: 'AUTO CHANGELOG', accent: 'text-[#F3A65E]' },
] as const

export function LandingYcHero({ authHref }: { authHref: string }) {
  const [stack, setStack] = React.useState<StackKey>('nextjs')
  const [mode, setMode] = React.useState<ModeKey>('prompt')
  const [copied, setCopied] = React.useState(false)

  const code =
    mode === 'prompt'
      ? PROMPT_BY_STACK[stack]
      : mode === 'mcp'
        ? MCP_CONFIG
        : SNIPPET_BY_STACK[stack]

  const handleCopy = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {})
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <section className="relative overflow-hidden border-b border-white/10 bg-[#09090C] text-[#F8F8F2]">
      <DitheredAuroraTopoCanvas />

      <div className="relative z-10 mx-auto max-w-6xl px-5 pb-14 pt-16 text-center sm:px-8 sm:pb-20 sm:pt-24">
        <div className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border border-white/15 bg-[#0F0F15]/85 px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#D8D8E4] backdrop-blur-md">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-live shadow-[0_0_8px_#03AA5C]" aria-hidden="true" />
          <span className="whitespace-nowrap">{'FLIGHT-RECORDER -> REMOTE MCP'}</span>
          <span className="hidden text-white/30 sm:inline">·</span>
          <span className="whitespace-nowrap text-flamingo">18.8 KB</span>
        </div>

        <h1 className="mx-auto mt-6 max-w-4xl font-display text-[2.65rem] font-bold leading-[0.98] tracking-[-0.045em] text-white sm:text-6xl lg:text-[4.65rem]">
          Feedback that{' '}
          <span
            className="bg-clip-text text-transparent"
            style={{
              backgroundImage: 'linear-gradient(95deg, #F8F8F2 0%, #F386A1 42%, #8B6ECD 72%, #5EEAD4 100%)',
            }}
          >
            builds your product.
          </span>
        </h1>

        <p className="mx-auto mt-5 max-w-2xl text-[15px] leading-6 text-[#B6B6C6] sm:text-lg sm:leading-7">
          Capture real context in 18 KB, rank signals by customer revenue, and stream fixes straight to your team or AI coding agent.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={authHref}
            className="inline-flex h-11 items-center gap-2 bg-white px-6 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#09090C] transition-colors hover:bg-flamingo hover:text-[#09090C]"
          >
            Start free
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="#fb-os-desktop"
            className="inline-flex h-11 items-center gap-2 border border-white/20 bg-[#12121A]/80 px-6 font-mono text-xs font-semibold uppercase tracking-[0.08em] text-white backdrop-blur-md transition-colors hover:border-flamingo/70 hover:bg-[#191924]"
          >
            Watch live loop
          </Link>
        </div>

        {/* Concept 06: Spectral-beamed Stack × Mode prompt box */}
        <div className="mx-auto mt-12 max-w-3xl text-left">
          <div className="landing-spectral-border p-px">
            <div className="relative bg-[#0D0D13]/95 backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#12121A]/90 px-3 py-2.5 sm:px-4">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Select stack">
                  {STACK_OPTIONS.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setStack(option.id)}
                      className={cn(
                        'px-2.5 py-1 font-mono text-[11px] transition-colors',
                        stack === option.id
                          ? 'bg-white text-[#09090C] font-semibold'
                          : 'border border-white/10 bg-white/[0.03] text-[#A2A2B4] hover:border-white/25 hover:text-white',
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Select output format">
                  {MODE_OPTIONS.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setMode(option.id)}
                      className={cn(
                        'px-2 py-1 font-mono text-[10.5px] transition-colors',
                        mode === option.id
                          ? 'border border-flamingo/60 bg-flamingo/15 text-[#FFE8EE]'
                          : 'text-[#8E8EA0] hover:text-white',
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
                <pre className="min-w-0 flex-1 whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed text-[#E6E6F2] sm:text-xs">
                  <code>{code}</code>
                </pre>
                <button
                  type="button"
                  onClick={handleCopy}
                  className={cn(
                    'inline-flex h-8 shrink-0 items-center justify-center gap-1.5 border px-3 font-mono text-[11px] font-semibold transition-colors',
                    copied
                      ? 'border-live/60 bg-live/15 text-[#8EF0BF]'
                      : 'border-white/15 bg-[#181822] text-white hover:border-flamingo/70',
                  )}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Concept 03: Bottom ASCII Pipeline Strip */}
        <div className="mx-auto mt-10 flex max-w-5xl flex-wrap items-center justify-center gap-x-3 gap-y-2 border-t border-white/10 pt-6 font-mono text-[10.5px] font-semibold tracking-[0.1em] sm:text-xs">
          {PIPELINE_STAGES.map((stage, index) => (
            <React.Fragment key={stage.label}>
              <span className={stage.accent}>{stage.label}</span>
              {index < PIPELINE_STAGES.length - 1 && (
                <span aria-hidden="true" className="text-white/30">
                  -&gt;
                </span>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    </section>
  )
}
