'use client'

import * as React from 'react'
import { Check, Radio, Rocket, ShieldCheck, Sparkles, Terminal } from 'lucide-react'
import { cn } from '@/lib/utils'

type ScenarioKey = 'csv' | 'saml' | 'mobile'

type FlowNode = {
  step: string
  title: string
  subtitle: string
  accent: string
  borderActive: string
}

const FLOW_NODES: readonly FlowNode[] = [
  {
    step: '01',
    title: '18KB Widget',
    subtitle: 'Web + 4 Mobile SDKs',
    accent: 'text-flamingo',
    borderActive: 'border-flamingo/80 shadow-[0_0_26px_-6px_rgba(243,134,161,0.55)]',
  },
  {
    step: '02',
    title: 'Flight Recorder',
    subtitle: 'Console + HTTP + Shot',
    accent: 'text-[#C4B5FD]',
    borderActive: 'border-[#8B6ECD]/85 shadow-[0_0_26px_-6px_rgba(139,110,205,0.55)]',
  },
  {
    step: '03',
    title: 'MRR Signals',
    subtitle: 'Votes x Revenue',
    accent: 'text-[#83A4DD]',
    borderActive: 'border-[#83A4DD]/85 shadow-[0_0_26px_-6px_rgba(131,164,221,0.5)]',
  },
  {
    step: '04',
    title: '28 MCP Tools',
    subtitle: 'Cursor · Claude · Bots',
    accent: 'text-[#5EEAD4]',
    borderActive: 'border-[#09AEA1]/85 shadow-[0_0_26px_-6px_rgba(9,174,161,0.55)]',
  },
  {
    step: '05',
    title: 'Auto Changelog',
    subtitle: 'Voters notified live',
    accent: 'text-[#F3A65E]',
    borderActive: 'border-[#F3A65E]/85 shadow-[0_0_26px_-6px_rgba(243,166,94,0.5)]',
  },
]

const SCENARIOS: Record<
  ScenarioKey,
  {
    label: string
    badge: string
    mrr: string
    readouts: readonly { label: string; lines: readonly string[] }[]
  }
> = {
  csv: {
    label: 'CSV 504 Bug',
    badge: 'SIG-408',
    mrr: '$6.8k/mo MRR',
    readouts: [
      { label: 'widget.capture', lines: ['POST /api/v1/feedback  201 (18ms)', 'user: ops@acme.io  plan: enterprise  shot: 34kb.webp'] },
      { label: 'flight.recorder', lines: ['console.err: QueryTimeoutError after 30000ms', 'network.fail: POST /api/export/csv -> HTTP 504'] },
      { label: 'signals.cluster', lines: ['merged: 14 duplicate reports from 5 paying orgs', 'priority_score: 94/100  revenue_at_risk: $6,800/mo'] },
      { label: 'mcp.get_agent_fix_spec', lines: ['target: src/routes/export.ts:48', 'patch: stream cursor chunks (500 rows/batch)'] },
      { label: 'changelog.published', lines: ['note: "What\'s New: Streaming CSV exports (v2.4.1)"', 'status: 14 affected users notified in-app'] },
    ],
  },
  saml: {
    label: 'SAML SSO ($11.2k)',
    badge: 'SIG-219',
    mrr: '$11.2k/mo MRR',
    readouts: [
      { label: 'board.upvote', lines: ['+1 Me too on "Okta SAML 2.0 + SCIM"', 'deflected: 5 duplicate chatbot threads'] },
      { label: 'identity.enrich', lines: ['org: Northstar Labs  seats: 42  tier: enterprise', 'verified_domain: northstar.io'] },
      { label: 'signals.rank', lines: ['rank: #1 overall by revenue weight', 'impact: 8 enterprise orgs ($11,200/mo MRR)'] },
      { label: 'mcp.sync_linear', lines: ['created: ENG-419  linked_signal: SIG-219', 'status: exposed to PM & coding agent keys'] },
      { label: 'changelog.drafted', lines: ['note: "Enterprise SAML SSO is live"', 'status: queued for 8 requesting teams'] },
    ],
  },
  mobile: {
    label: 'Mobile Crash',
    badge: 'SIG-512',
    mrr: '$3.4k/mo MRR',
    readouts: [
      { label: 'swiftui.sdk', lines: ['capture: shake-to-report triggered on iOS 18.2', 'build: 2.3.9 (418)  device: iPhone 16 Pro'] },
      { label: 'device.telemetry', lines: ['breadcrumbs: Cart -> ApplyCoupon -> Checkout', 'memory_peak: 312MB  crash: nil unwrap at line 91'] },
      { label: 'signals.cluster', lines: ['grouped: 6 mobile reports across iOS 18.x', 'revenue_weight: $3,400/mo MRR'] },
      { label: 'mcp.cursor_fix', lines: ['file: CheckoutView.swift:91', 'guard let discount = coupon?.amount else { return }'] },
      { label: 'release.announced', lines: ['in-app card targeted to iOS 2.3.x users', 'status: resolved & verified live'] },
    ],
  },
}

const STREAM_COLORS: readonly string[] = [
  '243, 134, 161', // Flamingo
  '139, 110, 205', // Purple
  '131, 164, 221', // Lapis
  '9, 174, 161', // Teal
]

function drawFlowField(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
): void {
  ctx.fillStyle = '#09090C'
  ctx.fillRect(0, 0, w, h)

  const curveCount = w < 640 ? 18 : 30

  for (let i = 0; i < curveCount; i++) {
    const ratio = i / Math.max(1, curveCount - 1)
    const color = STREAM_COLORS[i % STREAM_COLORS.length]
    const yBase = h * (0.14 + ratio * 0.72)
    const amp = h * (0.06 + (i % 4) * 0.028)
    const phase = t * (0.35 + (i % 3) * 0.11) + i * 0.45

    ctx.beginPath()
    ctx.moveTo(0, yBase + Math.sin(phase) * amp * 0.4)
    ctx.bezierCurveTo(
      w * 0.28,
      yBase - Math.cos(phase * 0.85) * amp,
      w * 0.68,
      yBase + Math.sin(phase * 0.92 + 1.1) * amp,
      w,
      yBase - Math.sin(phase * 0.7 + 2.0) * amp * 0.5,
    )
    ctx.strokeStyle = `rgba(${color}, ${(0.14 + (i % 3) * 0.065).toFixed(3)})`
    ctx.lineWidth = i % 5 === 0 ? 1.65 : 1.15
    ctx.stroke()

    // Glowing particle gliding along selected streamlines
    if (i % 3 === 0) {
      const u = (t * (0.12 + (i % 4) * 0.025) + ratio * 1.7) % 1
      const inv = 1 - u
      const p0y = yBase + Math.sin(phase) * amp * 0.4
      const p1y = yBase - Math.cos(phase * 0.85) * amp
      const p2y = yBase + Math.sin(phase * 0.92 + 1.1) * amp
      const p3y = yBase - Math.sin(phase * 0.7 + 2.0) * amp * 0.5
      const px =
        inv * inv * inv * 0 +
        3 * inv * inv * u * (w * 0.28) +
        3 * inv * u * u * (w * 0.68) +
        u * u * u * w
      const py =
        inv * inv * inv * p0y +
        3 * inv * inv * u * p1y +
        3 * inv * u * u * p2y +
        u * u * u * p3y

      const dotGlow = ctx.createRadialGradient(px, py, 0, px, py, 10)
      dotGlow.addColorStop(0, `rgba(${color}, 0.85)`)
      dotGlow.addColorStop(1, `rgba(${color}, 0)`)
      ctx.fillStyle = dotGlow
      ctx.beginPath()
      ctx.arc(px, py, 10, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function BioluminescentFlowCanvas() {
  const wrapRef = React.useRef<HTMLDivElement | null>(null)
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)

  React.useEffect(() => {
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    if (!wrap || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = mq.matches
    let visible = document.visibilityState === 'visible'
    let inView = false
    let rafId: number | null = null
    let elapsed = 1.6
    let lastTs = 0
    let w = 0
    let h = 0

    const resize = () => {
      const rect = wrap.getBoundingClientRect()
      w = Math.round(rect.width)
      h = Math.round(rect.height)
      if (w <= 0 || h <= 0) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      drawFlowField(ctx, w, h, elapsed)
    }

    const stop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
      lastTs = 0
    }

    const canRun = () => !reduced && visible && inView && w > 0 && h > 0

    const tick = (ts: number) => {
      if (!canRun()) {
        stop()
        return
      }
      if (lastTs === 0) lastTs = ts
      else {
        elapsed += Math.min(0.05, (ts - lastTs) / 1000)
        lastTs = ts
      }
      drawFlowField(ctx, w, h, elapsed)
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
        if (w > 0 && h > 0) drawFlowField(ctx, w, h, elapsed)
      }
    }

    const ro = new ResizeObserver(() => {
      resize()
      sync()
    })
    const io = new IntersectionObserver(
      (entries) => {
        inView = entries.some((entry) => entry.isIntersecting)
        sync()
      },
      { threshold: 0.05 },
    )
    const onMotion = () => {
      reduced = mq.matches
      sync()
    }
    const onVis = () => {
      visible = document.visibilityState === 'visible'
      sync()
    }

    resize()
    sync()
    ro.observe(wrap)
    io.observe(wrap)
    mq.addEventListener('change', onMotion)
    document.addEventListener('visibilitychange', onVis)

    return () => {
      stop()
      ro.disconnect()
      io.disconnect()
      mq.removeEventListener('change', onMotion)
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
            'linear-gradient(180deg, #09090C 0%, rgba(9,9,12,0.22) 22%, rgba(9,9,12,0.25) 78%, #09090C 100%)',
        }}
      />
    </div>
  )
}

export function LandingFlowFieldSection() {
  const [scenario, setScenario] = React.useState<ScenarioKey>('csv')
  const [activeNode, setActiveNode] = React.useState<number>(0)
  const [autoPlay, setAutoPlay] = React.useState(true)

  React.useEffect(() => {
    if (!autoPlay) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (mq.matches) return
    const timer = window.setInterval(() => {
      setActiveNode((curr) => (curr + 1) % FLOW_NODES.length)
    }, 2400)
    return () => window.clearInterval(timer)
  }, [autoPlay])

  const data = SCENARIOS[scenario]
  const currentReadout = data.readouts[activeNode]

  return (
    <section
      id="fb-os-desktop"
      className="relative overflow-hidden border-b border-white/10 bg-[#09090C] py-20 text-[#F8F8F2] sm:py-28"
    >
      <BioluminescentFlowCanvas />

      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-flamingo">
              [01] LIVE SIGNAL ARCHITECTURE
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-[-0.04em] text-white sm:text-5xl">
              Watch one click close the loop.
            </h2>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Choose live scenario">
            {(Object.keys(SCENARIOS) as ScenarioKey[]).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={scenario === key}
                onClick={() => {
                  setScenario(key)
                  setActiveNode(0)
                }}
                className={cn(
                  'border px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors',
                  scenario === key
                    ? 'border-flamingo/80 bg-flamingo/15 text-white'
                    : 'border-white/15 bg-[#12121A]/85 text-[#A4A4B6] hover:border-white/35 hover:text-white',
                )}
              >
                {SCENARIOS[key].label}
              </button>
            ))}
          </div>
        </div>

        {/* Concept 05: Interactive 5-Node Flowchart */}
        <div
          className="mt-12 grid gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr_auto_1fr] lg:items-center"
          onMouseEnter={() => setAutoPlay(false)}
          onMouseLeave={() => setAutoPlay(true)}
        >
          {FLOW_NODES.map((node, idx) => {
            const isActive = activeNode === idx
            return (
              <React.Fragment key={node.step}>
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlay(false)
                    setActiveNode(idx)
                  }}
                  className={cn(
                    'flex min-h-[104px] flex-col items-start justify-between border p-4 text-left backdrop-blur-md transition-all',
                    isActive
                      ? cn('bg-[#161621]/95', node.borderActive)
                      : 'border-white/12 bg-[#0F0F16]/85 hover:border-white/30 hover:bg-[#14141D]/90',
                  )}
                >
                  <span className={cn('font-mono text-[10px] font-bold tracking-[0.12em]', node.accent)}>
                    [{node.step}]
                  </span>
                  <div className="mt-3">
                    <div className="font-display text-[15px] font-bold tracking-[-0.02em] text-white">
                      {node.title}
                    </div>
                    <div className="mt-0.5 font-mono text-[10.5px] text-[#9A9AAE]">
                      {node.subtitle}
                    </div>
                  </div>
                </button>
                {idx < FLOW_NODES.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="relative hidden h-px w-5 overflow-hidden bg-white/15 lg:block"
                  >
                    <span
                      className="landing-conveyor-packet absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-transparent via-flamingo to-transparent"
                      style={{ animationDelay: `${idx * 0.35}s` }}
                    />
                  </div>
                )}
              </React.Fragment>
            )
          })}
        </div>

        {/* Live Telemetry Readout Terminal */}
        <div className="mt-6 border border-white/15 bg-[#0C0C12]/92 backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#12121A] px-4 py-2.5 font-mono text-[11px]">
            <div className="flex items-center gap-2 text-[#D8D8E6]">
              <Terminal className="h-3.5 w-3.5 text-flamingo" />
              <span>{currentReadout.label}</span>
              <span className="text-white/30">·</span>
              <span className="text-[#83A4DD]">{data.badge}</span>
            </div>
            <span className="border border-live/40 bg-live/10 px-2 py-0.5 text-[10px] font-bold text-[#8EF0BF]">
              {data.mrr}
            </span>
          </div>
          <div className="space-y-1.5 p-4 font-mono text-xs leading-relaxed text-[#E2E2F0] sm:p-5 sm:text-[13px]">
            {currentReadout.lines.map((line, lineIdx) => (
              <div key={line} className="flex items-start gap-2.5">
                <span className={lineIdx === 0 ? 'text-flamingo' : 'text-[#5EEAD4]'}>
                  {lineIdx === 0 ? '>' : '+'}
                </span>
                <span className="min-w-0 break-words">{line}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

const CONVEYOR_TRACKS = [
  {
    lane: 'CAPTURE',
    accent: '#F386A1',
    items: ['18.8 KB Widget', 'Console + HTTP + Shot', 'Split Publishable Keys'],
  },
  {
    lane: 'PRIORITIZE',
    accent: '#8B6ECD',
    items: ['Votes x Customer MRR', '28 Scoped MCP Tools', 'Cursor · Claude · Linear'],
  },
  {
    lane: 'CLOSE LOOP',
    accent: '#09AEA1',
    items: ['Mark Shipped', "In-App What's New", 'Public Board + Alerts'],
  },
] as const

const WATERFALL_ROWS = [
  { time: '0ms', label: 'user.click("Export CSV")', width: '24%', color: 'bg-[#83A4DD]' },
  { time: '12ms', label: 'console.err: rows.map undefined', width: '36%', color: 'bg-[#F3A65E]' },
  { time: '30.0s', label: 'POST /api/export -> HTTP 504', width: '92%', color: 'bg-[#E74836]' },
  { time: '30.1s', label: 'snapdom shot (34 KB webp)', width: '48%', color: 'bg-[#8B6ECD]' },
  { time: '30.2s', label: 'identify: Acme ($2,400/mo)', width: '32%', color: 'bg-[#03AA5C]' },
] as const

const SIGNAL_BARS = [
  { id: 'saml', title: 'SAML SSO + SCIM', mrr: '$11.2k/mo', pct: 94, detail: '8 enterprise orgs · 5 duplicates merged', color: 'bg-flamingo' },
  { id: 'csv', title: 'CSV Export Timeout', mrr: '$6.8k/mo', pct: 62, detail: '14 reports · HTTP 504 trace attached', color: 'bg-[#83A4DD]' },
  { id: 'hooks', title: 'Webhook Retry Burst', mrr: '$2.9k/mo', pct: 32, detail: '6 reports · Linear rate-limit guard', color: 'bg-[#09AEA1]' },
] as const

export function LandingCapabilitiesVisual() {
  const [selectedSignal, setSelectedSignal] = React.useState<string>('saml')
  const [mcpPingIndex, setMcpPingIndex] = React.useState(0)
  const [shipped, setShipped] = React.useState(false)

  const mcpResponses = [
    `// 200 OK · 34ms\n{\n  "tool": "get_agent_fix_spec",\n  "signal": "CSV Export Timeout",\n  "mrr_usd": 6800,\n  "status": "ready"\n}`,
    `// 200 OK · 19ms\n{\n  "tool": "list_top_signals",\n  "ranked_by": "votes_x_mrr",\n  "top_item": "SAML SSO ($11.2k/mo)"\n}`,
    `// 200 OK · 27ms\n{\n  "tool": "draft_release_note",\n  "linked_reports": 14,\n  "voters_ready": true\n}`,
  ]

  const activeSignal = SIGNAL_BARS.find((item) => item.id === selectedSignal) ?? SIGNAL_BARS[0]

  return (
    <section id="capabilities" className="border-b border-white/10 bg-[#0B0B10] py-20 text-[#F8F8F2] sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-3xl">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5EEAD4]">
            [02] VISUAL CAPABILITIES
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold leading-[0.98] tracking-[-0.04em] text-white sm:text-5xl">
            Four primitives. Zero bloat.
          </h2>
        </div>

        {/* Concept 06: 3-Track Horizontal Spectral Conveyor */}
        <div className="mt-10 space-y-3 border border-white/10 bg-[#0F0F16] p-4 sm:p-6">
          {CONVEYOR_TRACKS.map((track, trackIdx) => (
            <div key={track.lane} className="relative overflow-hidden border border-white/10 bg-[#0B0B11] px-4 py-3.5">
              <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span
                  className="inline-flex w-fit items-center gap-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.12em]"
                  style={{ color: track.accent }}
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: track.accent }} />
                  {track.lane}
                </span>

                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#E4E4F0]">
                  {track.items.map((item, itemIdx) => (
                    <React.Fragment key={item}>
                      <span className="border border-white/12 bg-[#14141D] px-2.5 py-1">
                        {item}
                      </span>
                      {itemIdx < track.items.length - 1 && (
                        <span aria-hidden="true" className="text-white/30">
                          -&gt;
                        </span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <span
                aria-hidden="true"
                className="landing-conveyor-track-beam pointer-events-none absolute bottom-0 left-0 h-[1.5px] w-40 opacity-85"
                style={{
                  backgroundImage: `linear-gradient(90deg, transparent, ${track.accent}, transparent)`,
                  animationDelay: `${trackIdx * 0.85}s`,
                }}
              />
            </div>
          ))}
        </div>

        {/* 2x2 Playable Micro-Widgets */}
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {/* Widget 1: Flight Recorder Waterfall */}
          <article className="border border-white/12 bg-[#101018] p-5 transition-colors hover:border-flamingo/45 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-flamingo" />
                <h3 className="font-display text-base font-bold text-white">Flight Recorder Waterfall</h3>
              </div>
              <span className="border border-flamingo/35 bg-flamingo/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-flamingo">
                18.8 KB gzip
              </span>
            </div>
            <div className="mt-5 space-y-2.5">
              {WATERFALL_ROWS.map((row) => (
                <div key={row.label} className="space-y-1 font-mono text-[10.5px]">
                  <div className="flex items-center justify-between gap-2 text-[#C8C8D8]">
                    <span className="truncate">{row.label}</span>
                    <span className="shrink-0 text-[#86869A]">{row.time}</span>
                  </div>
                  <div className="h-1.5 w-full bg-white/[0.06]">
                    <div className={cn('h-full', row.color)} style={{ width: row.width }} />
                  </div>
                </div>
              ))}
            </div>
          </article>

          {/* Widget 2: Interactive MRR Signals Ranker */}
          <article className="border border-white/12 bg-[#101018] p-5 transition-colors hover:border-[#83A4DD]/50 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#83A4DD]" />
                <h3 className="font-display text-base font-bold text-white">MRR Signal Ranker</h3>
              </div>
              <span className="border border-[#83A4DD]/35 bg-[#83A4DD]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#83A4DD]">
                Votes x MRR
              </span>
            </div>
            <div className="mt-5 space-y-3">
              {SIGNAL_BARS.map((bar) => (
                <button
                  key={bar.id}
                  type="button"
                  onClick={() => setSelectedSignal(bar.id)}
                  className={cn(
                    'block w-full border p-2.5 text-left transition-colors',
                    selectedSignal === bar.id
                      ? 'border-white/25 bg-white/[0.05]'
                      : 'border-white/5 bg-transparent hover:border-white/15',
                  )}
                >
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-semibold text-white">{bar.title}</span>
                    <span className="text-[#C8C8D8]">{bar.mrr}</span>
                  </div>
                  <div className="mt-2 h-2 w-full bg-white/[0.06]">
                    <div className={cn('h-full transition-all duration-300', bar.color)} style={{ width: `${bar.pct}%` }} />
                  </div>
                </button>
              ))}
              <div className="border border-white/10 bg-[#0B0B11] px-3 py-2 font-mono text-[11px] text-[#9EA0B4]">
                {activeSignal.detail}
              </div>
            </div>
          </article>

          {/* Widget 3: Remote MCP Live Ping + Mini Hub SVG */}
          <article className="border border-white/12 bg-[#101018] p-5 transition-colors hover:border-[#09AEA1]/50 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#5EEAD4]" />
                <h3 className="font-display text-base font-bold text-white">Remote MCP Hub</h3>
              </div>
              <button
                type="button"
                onClick={() => setMcpPingIndex((curr) => (curr + 1) % mcpResponses.length)}
                className="border border-[#09AEA1]/60 bg-[#09AEA1]/15 px-2.5 py-1 font-mono text-[10.5px] font-bold text-[#5EEAD4] transition-colors hover:bg-[#09AEA1]/25"
              >
                Ping /api/mcp -&gt;
              </button>
            </div>
            <svg viewBox="0 0 360 66" className="mt-4 h-14 w-full" aria-label="MCP clients connected to feedbacks.dev">
              <g stroke="rgba(94,234,212,0.35)" strokeWidth="1" strokeDasharray="3 4" className="landing-flow-dash">
                <line x1="68" y1="18" x2="152" y2="33" />
                <line x1="68" y1="48" x2="152" y2="33" />
                <line x1="208" y1="33" x2="292" y2="18" />
                <line x1="208" y1="33" x2="292" y2="48" />
              </g>
              <rect x="4" y="6" width="66" height="24" fill="#14141E" stroke="rgba(255,255,255,0.16)" />
              <text x="37" y="21" textAnchor="middle" fill="#E6E6F2" fontSize="9.5" fontFamily="monospace">Cursor</text>
              <rect x="4" y="36" width="66" height="24" fill="#14141E" stroke="rgba(255,255,255,0.16)" />
              <text x="37" y="51" textAnchor="middle" fill="#E6E6F2" fontSize="9.5" fontFamily="monospace">Claude</text>
              <rect x="144" y="16" width="72" height="34" fill="#152224" stroke="#09AEA1" />
              <text x="180" y="32" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="700" fontFamily="monospace">/api/mcp</text>
              <text x="180" y="43" textAnchor="middle" fill="#5EEAD4" fontSize="8" fontFamily="monospace">28 tools</text>
              <rect x="290" y="6" width="66" height="24" fill="#14141E" stroke="rgba(255,255,255,0.16)" />
              <text x="323" y="21" textAnchor="middle" fill="#E6E6F2" fontSize="9.5" fontFamily="monospace">Codex</text>
              <rect x="290" y="36" width="66" height="24" fill="#14141E" stroke="rgba(255,255,255,0.16)" />
              <text x="323" y="51" textAnchor="middle" fill="#E6E6F2" fontSize="9.5" fontFamily="monospace">Bot Key</text>
            </svg>
            <pre className="mt-3 overflow-x-auto border border-white/10 bg-[#0B0B11] p-3 font-mono text-[10.5px] leading-relaxed text-[#C2E9E4]">
              <code>{mcpResponses[mcpPingIndex]}</code>
            </pre>
          </article>

          {/* Widget 4: Closed-Loop Auto-Changelog Toggle */}
          <article className="flex flex-col justify-between border border-white/12 bg-[#101018] p-5 transition-colors hover:border-live/50 sm:p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Rocket className="h-4 w-4 text-[#F3A65E]" />
                  <h3 className="font-display text-base font-bold text-white">Closed-Loop Changelog</h3>
                </div>
                <span className="border border-live/40 bg-live/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#8EF0BF]">
                  1 script
                </span>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3 border border-white/10 bg-[#14141E] p-4">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-white">CSV Export Timeout</p>
                  <p className="mt-0.5 font-mono text-[10.5px] text-[#9292A6]">14 linked voters · $6.8k MRR</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShipped((prev) => !prev)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] font-bold transition-colors',
                    shipped
                      ? 'border-live bg-live/20 text-[#8EF0BF]'
                      : 'border-white/20 bg-[#1C1C27] text-white hover:border-flamingo',
                  )}
                >
                  {shipped && <Check className="h-3.5 w-3.5" />}
                  {shipped ? 'Shipped' : 'Mark Shipped'}
                </button>
              </div>
            </div>

            <div
              className={cn(
                'mt-4 border p-4 font-mono text-[11px] transition-all',
                shipped
                  ? 'border-live/50 bg-live/10 text-[#CCF8E2]'
                  : 'border-dashed border-white/15 bg-[#0B0B11] text-[#7D7D92]',
              )}
            >
              {shipped ? (
                <div className="space-y-1">
                  <div className="font-bold text-[#8EF0BF]">WHAT&apos;S NEW · v2.4.1 PUBLISHED</div>
                  <div>Streaming CSV exports now ship in-app. 14 voters queued for notification.</div>
                </div>
              ) : (
                <div>Toggle &quot;Mark Shipped&quot; to preview automatic What&apos;s New drafting &amp; voter alerts.</div>
              )}
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
