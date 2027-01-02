'use client'

import * as React from 'react'
import Link from 'next/link'

const ROTATOR_WORDS = [
  'feedbacks',
  'bug reports',
  'feature ideas',
  'user issues',
  'customer complaints',
] as const

const TICKER_ITEMS = [
  { text: 'Checkout froze on iPhone during coupon step', meta: '$3.4k/mo revenue impact', badge: 'Resolved' },
  { text: 'Large CSV export timed out for 14 users', meta: '$6.8k/mo revenue impact', badge: 'Fix ready' },
  { text: 'Teams asked for enterprise single sign-on', meta: '$11.2k/mo revenue impact', badge: 'Priority #1' },
] as const

const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#/_-'
const CHARS = ' .·:;-=+*#%@'
const GUST_TOKENS = ['!', '?', '~', '#', '*', '+', '504', 'ERR', ';', '!']
const CALM_LANES = [
  {
    rowRatio: 0.24,
    tone: 'teal' as const,
    speed: 30,
    initialOffset: 0.62,
    items: [
      '[ +14 dupes merged · $6.8k MRR #1 ]',
      '[ +9 checkout reports · $11.2k MRR ]',
      '[ +6 Safari bugs grouped · Priority #1 ]',
      '[ +19 SSO requests · $18.4k MRR ]',
      '[ +8 CSV timeout dupes deflected ]',
    ],
    mobileItems: [
      '[ +14 dupes · $6.8k #1 ]',
      '[ +9 bugs · $11.2k MRR ]',
      '[ +6 Safari · Priority #1 ]',
      '[ +19 SSO · $18.4k MRR ]',
      '[ +8 CSV dupes merged ]',
    ],
  },
  {
    rowRatio: 0.5,
    tone: 'blue' as const,
    speed: 42,
    initialOffset: 0.80,
    items: [
      '[ Fix spec + 504 trace via /api/mcp ]',
      '[ Console stack + screenshot attached ]',
      '[ Claude Code fetched fix packet ]',
      '[ Antigravity agent linked Linear ENG-412 ]',
      '[ Network 422 trace scrubbed & ready ]',
    ],
    mobileItems: [
      '[ 504 trace -> /api/mcp ]',
      '[ Stack + shot attached ]',
      '[ Claude fetched packet ]',
      '[ Linear ENG-412 linked ]',
      '[ 422 trace scrubbed ✓ ]',
    ],
  },
  {
    rowRatio: 0.76,
    tone: 'green' as const,
    speed: 22,
    initialOffset: 0.56,
    items: [
      '[ PR #419 shipped · 14 notified ✓ ]',
      "[ What's New live · 22 voters emailed ✓ ]",
      '[ GitHub #308 closed · board updated ✓ ]',
      '[ Changelog drafted · 9 users alerted ✓ ]',
      '[ Mobile fix live · zero back-and-forth ✓ ]',
    ],
    mobileItems: [
      '[ PR #419 · 14 pinged ✓ ]',
      "[ What's New · 22 sent ✓ ]",
      '[ GH #308 closed ✓ ]',
      '[ Changelog · 9 sent ✓ ]',
      '[ Fix live · loop closed ✓ ]',
    ],
  },
] as const

const MONO_FONT = "'Space Mono', 'JetBrains Mono', ui-monospace, Menlo, monospace"
const SVG_NS = 'http://www.w3.org/2000/svg'

type FlowLinkDef = {
  from: number
  to: number
  color: string
  s: number
  e: number
  pow: number
  midRatio?: number
}

const FLOW_LINKS: FlowLinkDef[] = [
  // Stage 1 (0,1,2) -> Stage 2 (3,4,5): single center stems connecting at staggered levels
  { from: 0, to: 3, color: '#1E40AF', s: 0.04, e: 0.15, pow: 0.90, midRatio: 0.50 },
  { from: 1, to: 4, color: '#B45309', s: 0.05, e: 0.17, pow: 1.00, midRatio: 0.50 },
  { from: 0, to: 4, color: '#1A1A1A', s: 0.06, e: 0.18, pow: 0.95, midRatio: 0.36 },
  { from: 2, to: 4, color: '#065F5B', s: 0.08, e: 0.19, pow: 1.04, midRatio: 0.64 },
  { from: 2, to: 5, color: '#065F5B', s: 0.09, e: 0.21, pow: 1.12, midRatio: 0.50 },
  // Stage 2 (3,4,5) -> Stage 3 (6,7)
  { from: 3, to: 6, color: '#1E40AF', s: 0.23, e: 0.34, pow: 0.92, midRatio: 0.42 },
  { from: 4, to: 6, color: '#1A1A1A', s: 0.25, e: 0.34, pow: 1.00, midRatio: 0.58 },
  { from: 4, to: 7, color: '#B45309', s: 0.26, e: 0.37, pow: 1.05, midRatio: 0.42 },
  { from: 5, to: 7, color: '#065F5B', s: 0.28, e: 0.37, pow: 1.14, midRatio: 0.58 },
  // Stage 3 (6,7) -> Stage 4 (8: MCP Hub)
  { from: 6, to: 8, color: '#4C1D95', s: 0.39, e: 0.50, pow: 0.94, midRatio: 0.45 },
  { from: 7, to: 8, color: '#4C1D95', s: 0.41, e: 0.50, pow: 1.08, midRatio: 0.55 },
  // Stage 4 (8) -> Stage 5 (9,10,11)
  { from: 8, to: 9, color: '#4C1D95', s: 0.53, e: 0.63, pow: 0.88, midRatio: 0.40 },
  { from: 8, to: 10, color: '#1E40AF', s: 0.55, e: 0.66, pow: 1.00, midRatio: 0.52 },
  { from: 8, to: 11, color: '#065F5B', s: 0.57, e: 0.69, pow: 1.14, midRatio: 0.64 },
  // Stage 5 (9,10,11) -> Stage 6 (12,13)
  { from: 9, to: 12, color: '#1A1A1A', s: 0.70, e: 0.79, pow: 0.92, midRatio: 0.42 },
  { from: 10, to: 12, color: '#1E40AF', s: 0.72, e: 0.79, pow: 1.00, midRatio: 0.58 },
  { from: 10, to: 13, color: '#065F5B', s: 0.73, e: 0.82, pow: 1.04, midRatio: 0.42 },
  { from: 11, to: 13, color: '#065F5B', s: 0.75, e: 0.82, pow: 1.14, midRatio: 0.58 },
  // Stage 6 (12,13) -> Stage 7 (14: Shipped & Notified)
  { from: 12, to: 14, color: '#046C3A', s: 0.84, e: 0.92, pow: 0.94, midRatio: 0.45 },
  { from: 13, to: 14, color: '#046C3A', s: 0.86, e: 0.92, pow: 1.08, midRatio: 0.55 },
]

const FLOW_NODE_COLORS = [
  '#1A1A1A', // 0: Web Widget + Mobile SDKs
  '#B45309', // 1: Zero-Install Capture Links
  '#065F5B', // 2: Slack /feedbacks & Importer
  '#1E40AF', // 3: Flight Recorder + PII Blur
  '#1A1A1A', // 4: Stripe / Dodo Auto-MRR
  '#065F5B', // 5: Public Board + JWT SSO
  '#1E40AF', // 6: AI Triage Inbox & Fix Packets
  '#B45309', // 7: 365-Day Revenue Analytics
  '#7C3AED', // 8: Hosted Remote MCP Hub
  '#7C3AED', // 9: Claude Code, ChatGPT, Antigravity & Cursor
  '#1E40AF', // 10: GitHub, Linear & Jira Auto-Ship
  '#065F5B', // 11: Slack, Discord & Support Bots
  '#1A1A1A', // 12: Form Studio & Live Widget Sync
  '#065F5B', // 13: In-App What's New Drawer
  '#046C3A', // 14: Shipped & Every Voter Notified
]

const HERO_GUSTS = Array.from({ length: 26 }, (_, gi) => ({
  phase: gi / 26,
  ny: 0.14 + ((gi * 0.293) % 0.72),
  speed: 0.17 + (gi % 5) * 0.025,
  token: GUST_TOKENS[gi % GUST_TOKENS.length],
  tone: gi % 3,
}))

function centerBottom(el: HTMLElement, base: DOMRect) {
  const r = el.getBoundingClientRect()
  return { x: r.left - base.left + r.width / 2, y: r.bottom - base.top }
}

function centerTop(el: HTMLElement, base: DOMRect) {
  const r = el.getBoundingClientRect()
  return { x: r.left - base.left + r.width / 2, y: r.top - base.top }
}

function orthoPath(a: { x: number; y: number }, b: { x: number; y: number }, midRatio = 0.5): string {
  const midY = Math.round(a.y + (b.y - a.y) * midRatio)
  return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${a.x.toFixed(1)} ${midY} L ${b.x.toFixed(1)} ${midY} L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`
}

const SAMPLE_PACKET = `{
  "tool": "get_agent_fix_packet",
  "signal": "Large CSV export timed out",
  "priority": "critical",
  "mrr_impact_usd": 6800,
  "merged_reports": 14,
  "telemetry": {
    "console_error": "TypeError: rows.map is not a function",
    "failed_request": "POST /api/export -> HTTP 504 (30.1s)",
    "breadcrumbs": ["/billing", "click: Export CSV"],
    "screenshot": "annotated_blur_pii.webp"
  },
  "customer": { "company": "Acme Corp", "mrr": "$2,400/mo", "verified": "jwt" }
}`

export function LandingYcHero({ authHref }: { authHref: string }) {
  const [tickerIdx, setTickerIdx] = React.useState(0)
  const [sandboxStep, setSandboxStep] = React.useState<0 | 1 | 2>(1)
  const [sandboxOutputTab, setSandboxOutputTab] = React.useState<'signal' | 'mcp'>('signal')
  const [sandboxCopied, setSandboxCopied] = React.useState(false)

  const handleCopyPrompt = async () => {
    const prompt = `Use feedbacks-dev MCP tool get_agent_fix_packet to fix "Large CSV export timed out" ($6,800/mo MRR impact).\n\n${SAMPLE_PACKET}`
    try {
      await navigator.clipboard.writeText(prompt)
    } catch {
      // Clipboard unavailable
    }
    setSandboxCopied(true)
    window.setTimeout(() => setSandboxCopied(false), 1600)
  }

  const heroShellRef = React.useRef<HTMLDivElement>(null)
  const heroBridgeSvgRef = React.useRef<SVGSVGElement>(null)
  const heroCanvasRef = React.useRef<HTMLCanvasElement>(null)
  const heroCtasRef = React.useRef<HTMLDivElement>(null)
  const rotatorWordRef = React.useRef<HTMLSpanElement>(null)
  const termMsgRef = React.useRef<HTMLSpanElement>(null)
  const termMetaRef = React.useRef<HTMLSpanElement>(null)
  const termBadgeRef = React.useRef<HTMLSpanElement>(null)
  const flowWrapRef = React.useRef<HTMLDivElement>(null)
  const flowSvgRef = React.useRef<SVGSVGElement>(null)
  const flowMobileFillRef = React.useRef<HTMLDivElement>(null)

  const activeTicker = TICKER_ITEMS[tickerIdx]

  React.useEffect(() => {
    const motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = motionMedia.matches
    let pageVisible = document.visibilityState === 'visible'
    let heroInView = true
    let flowInView = false
    let isDark = document.documentElement.classList.contains('dark')
    let elapsed = 2.0
    let lastTs = 0
    let rafId = 0
    let tickerRaf = 0
    let wordIdx = 0
    let wordTimeout = 0
    let flowTargetProgress = reducedMotion ? 1 : 0
    let flowCurrentProgress = reducedMotion ? 1 : 0
    let scrollQueued = false

    const heroMouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, active: false, strength: 0 }

    const heroCanvas = heroCanvasRef.current
    const onMouseMove = (e: MouseEvent) => {
      if (!heroCanvas) return
      const r = heroCanvas.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) return
      heroMouse.tx = (e.clientX - r.left) / r.width
      heroMouse.ty = (e.clientY - r.top) / r.height
      heroMouse.active = true
    }
    const onMouseLeave = () => {
      heroMouse.active = false
    }
    if (heroCanvas && !reducedMotion) {
      heroCanvas.addEventListener('mousemove', onMouseMove, { passive: true })
      heroCanvas.addEventListener('mouseleave', onMouseLeave, { passive: true })
    }

    const heroPalette = () =>
      isDark
        ? {
            bg: '#0F0F12',
            ink: '#F4F4F0',
            dim: '#8E8E98',
            faint: 'rgba(255,255,255,0.10)',
            pink: '#F78DA7',
            blue: '#93C5FD',
            teal: '#2DD4BF',
            green: '#34D399',
          }
        : {
            bg: '#FAFAF7',
            ink: '#1A1A1A',
            dim: '#8A8A82',
            faint: 'rgba(26,26,26,0.10)',
            pink: '#B82552',
            blue: '#2554C7',
            teal: '#067A70',
            green: '#047857',
          }

    let cachedHeroW = 0
    let cachedHeroH = 0
    let lastHeroFont = ''
    const setHeroFont = (ctx: CanvasRenderingContext2D, font: string) => {
      if (lastHeroFont !== font) {
        ctx.font = font
        lastHeroFont = font
      }
    }

    const drawHero = () => {
      const cvs = heroCanvasRef.current
      if (!cvs) return
      if (cachedHeroW <= 0 || cachedHeroH <= 0) {
        const rect = cvs.getBoundingClientRect()
        cachedHeroW = Math.round(rect.width)
        cachedHeroH = Math.round(rect.height)
      }
      const w = cachedHeroW
      const h = cachedHeroH
      if (w <= 0 || h <= 0) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      if (cvs.width !== Math.round(w * dpr) || cvs.height !== Math.round(h * dpr)) {
        cvs.width = Math.round(w * dpr)
        cvs.height = Math.round(h * dpr)
      }
      const ctx = cvs.getContext('2d')
      if (!ctx) return
      lastHeroFont = ''
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      const pal = heroPalette()
      const t = elapsed
      const mx = heroMouse.x * w
      const my = heroMouse.y * h
      const ms = heroMouse.strength
      const isNarrow = w < 520
      const cellW = isNarrow ? 9 : 11
      const cellH = 14
      const cols = Math.max(20, Math.floor((w - 14) / cellW))
      const rows = Math.max(12, Math.floor((h - 52) / cellH))
      const beamCol = Math.max(4, Math.min(cols - 6, Math.round(cols * (isNarrow ? 0.29 : 0.37))))
      const beamLeftCol = beamCol - 2
      const beamRightCol = beamCol + 1
      const beamRightPx = 12 + beamRightCol * cellW + Math.ceil(cellW * 0.55)
      const beamLeftPx = 12 + beamLeftCol * cellW - Math.ceil(cellW * 0.55)

      ctx.textBaseline = 'middle'
      ctx.textAlign = 'left'
      setHeroFont(ctx, `700 ${isNarrow ? 9 : 10.5}px ${MONO_FONT}`)
      ctx.fillStyle = pal.pink
      ctx.fillText(isNarrow ? 'TURBULENT ->' : 'TURBULENT FEEDBACKS ->', 8, 16)
      ctx.textAlign = 'right'
      ctx.fillStyle = pal.green
      ctx.fillText(isNarrow ? 'CALM SIGNAL (RESOLVED)' : 'CALM SIGNAL (AGENT RESOLVED)', w - 8, 16)
      ctx.textAlign = 'center'

      const laneRows = CALM_LANES.map((lane) => Math.round(lane.rowRatio * Math.max(1, rows - 1)))
      let activeIdx = Math.floor(t / 3.0) % CALM_LANES.length
      if (heroMouse.active && mx > beamRightPx) {
        let nearest = 0
        let bestDist = Infinity
        laneRows.forEach((rowIdx, idx) => {
          const cy = 34 + rowIdx * cellH
          const d = Math.abs(my - cy)
          if (d < bestDist) {
            bestDist = d
            nearest = idx
          }
        })
        activeIdx = nearest
      }

      const callFontPx = isNarrow ? 8.8 : 10.6
      ctx.font = `700 ${callFontPx}px ${MONO_FONT}`
      const laneW = Math.max(120, w - beamRightPx - 6)
      const maxChipW = Math.max(120, laneW - 10)

      type MovingChip = {
        chipX: number
        boxW: number
        txt: string
        tw: number
        isAct: boolean
      }
      const laneChips: MovingChip[][] = CALM_LANES.map((lane, laneIdx) => {
        const slotGap = isNarrow ? Math.max(laneW + 18, 200) : Math.max(laneW + 44, 330)
        const speed = isNarrow ? lane.speed * 0.78 : lane.speed
        const scrollDist = (t - 2.0) * speed + lane.initialOffset * slotGap
        const minSlot = Math.floor((scrollDist - (laneW + 40)) / slotGap)
        const maxSlot = Math.ceil((scrollDist + 320) / slotGap)
        const isAct = laneIdx === activeIdx
        const sourceItems = isNarrow ? lane.mobileItems : lane.items
        const visible: MovingChip[] = []

        for (let slot = minSlot; slot <= maxSlot; slot++) {
          const itemIdx = ((slot % sourceItems.length) + sourceItems.length) % sourceItems.length
          const rawTxt = sourceItems[itemIdx]
          const txt = (isAct ? '▸ ' : '') + rawTxt
          const tw = Math.min(maxChipW, ctx.measureText(txt).width)
          const boxW = tw + 8
          const chipX = beamRightPx + (scrollDist - slot * slotGap) - boxW
          if (chipX + boxW >= beamRightPx - 16 && chipX <= w + 16) {
            visible.push({ chipX, boxW, txt, tw, isAct })
          }
        }
        return visible
      })

      for (let r = 0; r < rows; r++) {
        const ny = r / Math.max(1, rows - 1)
        const py = 34 + r * cellH
        const laneIdx = laneRows.indexOf(r)
        for (let c = 0; c < cols; c++) {
          const nx = c / Math.max(1, cols - 1)
          const px = 12 + c * cellW

          if (c === beamCol - 1 || c === beamCol) {
            setHeroFont(ctx, `700 13px ${MONO_FONT}`)
            ctx.fillStyle = pal.pink
            ctx.fillText('▓', px, py)
            continue
          }
          if (c === beamLeftCol || c === beamRightCol) {
            setHeroFont(ctx, `700 12px ${MONO_FONT}`)
            ctx.fillStyle = pal.blue
            ctx.fillText('░', px, py)
            continue
          }

          if (c > beamRightCol) {
            if (laneIdx === -1) continue
            const inWake = laneChips[laneIdx].some(
              (chip) => px >= chip.chipX - 24 && px <= chip.chipX + chip.boxW + 34,
            )
            setHeroFont(ctx, `700 11.5px ${MONO_FONT}`)
            ctx.fillStyle = pal[CALM_LANES[laneIdx].tone]
            ctx.globalAlpha = inWake ? 0.85 : laneIdx === activeIdx ? 0.45 : 0.28
            ctx.fillText(inWake ? '═' : '─', px, py)
            ctx.globalAlpha = 1
            continue
          }

          const noisy =
            (Math.sin(nx * 14 - t * 2.5 + Math.cos(ny * 8 - t * 1.4) * 1.5) +
              Math.cos(ny * 15 - t * 1.5 + Math.sin(nx * 11 - t * 1.9))) *
            0.5
          let v = (noisy + 1) * 0.5

          if (ms > 0.01) {
            const md = Math.hypot(px - mx, py - my)
            if (md < 90) {
              const fall = 1 - md / 90
              v += Math.sin(md * 0.14 - t * 5.2) * 0.36 * fall * ms
            }
          }
          v = Math.max(0, Math.min(1, v))

          const ci = Math.min(CHARS.length - 1, Math.floor(v * CHARS.length))
          const ch = CHARS[ci]
          if (ch === ' ') continue
          setHeroFont(ctx, `700 11px ${MONO_FONT}`)
          ctx.fillStyle = v > 0.78 ? pal.pink : v > 0.56 ? pal.blue : v > 0.34 ? pal.ink : pal.dim
          ctx.globalAlpha = 0.42 + v * 0.58
          ctx.fillText(ch, px, py)
          ctx.globalAlpha = 1
        }
      }

      ctx.textAlign = 'left'
      ctx.font = `700 10.5px ${MONO_FONT}`
      for (const g of HERO_GUSTS) {
        const u = (g.phase + t * g.speed) % 1
        const gx = 6 + u * Math.max(40, beamLeftPx - 14)
        const gy = g.ny * (h - 68) + 34 + Math.sin(t * 4 + g.phase * 22) * 5
        const edgeOut = u > 0.84 ? (1 - u) / 0.16 : 1
        ctx.globalAlpha = Math.max(0, Math.min(1, edgeOut * 0.92))
        ctx.fillStyle = g.tone === 0 ? pal.pink : g.tone === 1 ? pal.blue : pal.ink
        ctx.fillText(g.token, gx, gy)
      }
      ctx.globalAlpha = 1

      ctx.save()
      ctx.beginPath()
      ctx.rect(beamRightPx, 24, Math.max(0, w - beamRightPx - 4), h - 46)
      ctx.clip()
      ctx.textAlign = 'left'
      setHeroFont(ctx, `700 ${callFontPx}px ${MONO_FONT}`)
      CALM_LANES.forEach((lane, laneIdx) => {
        const cy = 34 + laneRows[laneIdx] * cellH
        const col = pal[lane.tone]
        for (const chip of laneChips[laneIdx]) {
          const rightEdge = chip.chipX + chip.boxW
          const fadeIn = isNarrow
            ? Math.max(0, Math.min(1, (rightEdge - beamRightPx) / 28))
            : Math.max(0, Math.min(1, (chip.chipX - beamRightPx + 14) / 24))
          const fadeOut = isNarrow
            ? Math.max(0, Math.min(1, (w - 2 - chip.chipX) / 42))
            : Math.max(0, Math.min(1, (w - 16 - rightEdge) / 48))
          const alpha = Math.min(fadeIn, fadeOut)
          if (alpha <= 0.02 || (!isNarrow && rightEdge > w - 8)) continue
          ctx.globalAlpha = alpha
          const boxH = isNarrow ? 19 : 22
          ctx.fillStyle = pal.bg
          ctx.fillRect(chip.chipX - 2, cy - boxH / 2, chip.boxW + 4, boxH)
          if (chip.isAct) {
            ctx.strokeStyle = col
            ctx.lineWidth = 1.2
            ctx.strokeRect(chip.chipX - 2, cy - boxH / 2, chip.boxW + 4, boxH)
          }
          ctx.fillStyle = col
          ctx.fillText(chip.txt, chip.chipX + 2, cy, maxChipW)
        }
      })
      ctx.restore()
      ctx.globalAlpha = 1

      ctx.fillStyle = pal.dim
      setHeroFont(ctx, `700 ${w < 440 ? 9 : 10}px ${MONO_FONT}`)
      const bottomLegend =
        w < 440
          ? 'raw feedbacks -> agent -> 3 calm signal lines'
          : 'raw feedbacks -> AI agent scan beam -> 3 calm signal lines'
      ctx.fillText(bottomLegend, 8, h - 14, w - 16)
    }

    const buildHeroBridgeArrows = () => {
      const shell = heroShellRef.current
      const svg = heroBridgeSvgRef.current
      const ctasEl = heroCtasRef.current
      const metaEl = termMetaRef.current
      const badgeEl = termBadgeRef.current
      if (!shell || !svg || !ctasEl || !metaEl || !badgeEl) return

      const sR = shell.getBoundingClientRect()
      if (sR.width <= 0 || sR.height <= 0) return

      svg.setAttribute('viewBox', `0 0 ${sR.width.toFixed(1)} ${sR.height.toFixed(1)}`)
      svg.innerHTML = ''

      const isCompact = sR.width < 960
      const redColor = isDark ? '#F87171' : '#DC2626'
      const greenColor = isDark ? '#34D399' : '#047857'
      const canvasBottom = heroCanvasRef.current
        ? heroCanvasRef.current.getBoundingClientRect().bottom - sR.top
        : 0
      const ctasBottom = ctasEl.getBoundingClientRect().bottom - sR.top
      const minStartY = isCompact ? canvasBottom + 4 : ctasBottom + 8

      const items = [
        {
          tx: metaEl.getBoundingClientRect().left - sR.left + metaEl.getBoundingClientRect().width / 2,
          ty: metaEl.getBoundingClientRect().top - sR.top - (isCompact ? 4 : 6),
          wobbleX: isCompact ? -4 : -5,
          span: isCompact ? 34 : 48,
          color: redColor,
        },
        {
          tx: badgeEl.getBoundingClientRect().left - sR.left + badgeEl.getBoundingClientRect().width / 2,
          ty: badgeEl.getBoundingClientRect().top - sR.top - (isCompact ? 4 : 6),
          wobbleX: isCompact ? 4 : 6,
          span: isCompact ? 38 : 54,
          color: greenColor,
        },
      ]

      for (const it of items) {
        const sy = Math.max(minStartY, it.ty - it.span)
        if (it.ty - sy < 10) continue
        const sx = it.tx + it.wobbleX
        const c1x = sx + (it.wobbleX > 0 ? 4 : -4)
        const c1y = sy + (it.ty - sy) * 0.38
        const c2x = it.tx - (it.wobbleX > 0 ? 3 : -3)
        const c2y = sy + (it.ty - sy) * 0.72

        const stem = document.createElementNS(SVG_NS, 'path')
        stem.setAttribute(
          'd',
          `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${it.tx.toFixed(1)} ${it.ty.toFixed(1)}`,
        )
        stem.setAttribute('class', 'lp-hero-sketch-arrow')
        stem.setAttribute('stroke', it.color)
        svg.appendChild(stem)

        const tip = document.createElementNS(SVG_NS, 'path')
        tip.setAttribute(
          'd',
          `M ${(it.tx - 3.2).toFixed(1)} ${(it.ty - 4.4).toFixed(1)} L ${it.tx.toFixed(1)} ${it.ty.toFixed(1)} L ${(it.tx + 3.2).toFixed(1)} ${(it.ty - 4.6).toFixed(1)}`,
        )
        tip.setAttribute('class', 'lp-hero-sketch-arrow')
        tip.setAttribute('stroke', it.color)
        svg.appendChild(tip)
      }
    }

    // Flowchart wiring
    const flowWrap = flowWrapRef.current
    const flowSvg = flowSvgRef.current
    const flowMobileFill = flowMobileFillRef.current
    const flowNodes = flowWrap ? Array.from(flowWrap.querySelectorAll<HTMLElement>('.lp-fnode')) : []
    const flowNotes = flowWrap ? Array.from(flowWrap.querySelectorAll<HTMLElement>('.lp-flow-sketch-note')) : []
    const flowNodeLitState = flowNodes.map((_, idx) => idx <= 2)
    const flowNodeHitCoords: Record<number, { x: number; y: number }> = {}
    let flowPathMeta: Array<{
      fg: SVGPathElement
      tip: SVGPathElement
      dot: SVGCircleElement
      len: number
      s: number
      e: number
      pow: number
    }> = []

    const spawnImpactRing = (pt: { x: number; y: number } | undefined, color: string) => {
      if (!pt || reducedMotion || !flowSvg) return
      const ring = document.createElementNS(SVG_NS, 'circle')
      ring.setAttribute('cx', pt.x.toFixed(1))
      ring.setAttribute('cy', pt.y.toFixed(1))
      ring.setAttribute('r', '4')
      ring.setAttribute('stroke', color)
      ring.setAttribute('class', 'lp-flow-hit-ring')
      flowSvg.appendChild(ring)
      window.setTimeout(() => {
        if (ring.parentNode) ring.parentNode.removeChild(ring)
      }, 620)
    }

    const renderFlowProgress = (progress: number) => {
      if (flowMobileFill) flowMobileFill.style.height = `${(progress * 100).toFixed(1)}%`

      for (const m of flowPathMeta) {
        const rawLocal = Math.max(0, Math.min(1, (progress - m.s) / Math.max(0.01, m.e - m.s)))
        const local = Math.pow(rawLocal, m.pow)
        m.fg.style.strokeDashoffset = (m.len * (1 - local)).toFixed(1)
        m.tip.style.opacity = local >= 0.96 ? '1' : '0'
        if (local > 0.02 && local < 0.99) {
          const pt = m.fg.getPointAtLength(m.len * local)
          m.dot.setAttribute('cx', pt.x.toFixed(1))
          m.dot.setAttribute('cy', pt.y.toFixed(1))
          m.dot.style.opacity = '1'
        } else {
          m.dot.style.opacity = '0'
        }
      }

      flowNodes.forEach((node, idx) => {
        const th = Number.parseFloat(node.getAttribute('data-threshold') || '0')
        const ex = Number.parseFloat(node.getAttribute('data-exit') || '1.01')
        const nowLit = idx <= 2 ? true : progress >= th
        const wasLit = flowNodeLitState[idx]

        if (nowLit && !wasLit) {
          node.classList.remove('is-just-hit')
          void node.offsetWidth
          node.classList.add('is-just-hit')
          spawnImpactRing(flowNodeHitCoords[idx], FLOW_NODE_COLORS[idx] || '#1A1A1A')
          window.setTimeout(() => node.classList.remove('is-just-hit'), 520)
        }

        flowNodeLitState[idx] = nowLit
        node.classList.toggle('is-lit', nowLit)
        node.classList.toggle('is-dwelling', nowLit && progress < ex)
      })

      for (const note of flowNotes) {
        const th = Number.parseFloat(note.getAttribute('data-for-threshold') || '0')
        note.classList.toggle('is-visible', progress >= th)
      }
    }

    const updateFlowScroll = () => {
      if (!flowWrap) return
      const rect = flowWrap.getBoundingClientRect()
      const vh = window.innerHeight || 800
      const isCompact = window.innerWidth <= 900
      const anchorY = isCompact ? vh * 0.68 : vh * 0.52
      const span = Math.max(1, rect.height - (isCompact ? vh * 0.28 : vh * 0.02))
      flowTargetProgress = reducedMotion
        ? 1
        : Math.max(0, Math.min(1, (anchorY - rect.top) / span))
      if (reducedMotion) {
        flowCurrentProgress = 1
        renderFlowProgress(1)
      } else if (Math.abs(flowTargetProgress - flowCurrentProgress) > 0.001) {
        syncTick()
      }
    }

    const buildFlowSvg = () => {
      if (!flowWrap || !flowSvg || flowNodes.length < 15) return
      const base = flowWrap.getBoundingClientRect()
      if (base.width <= 0 || base.height <= 0) return
      const isCompact = base.width < 720
      const tipHalf = isCompact ? 3.2 : 5
      const tipDepth = isCompact ? 5.2 : 8
      const tipStroke = isCompact ? '1.8' : '2.6'
      const dotRadius = isCompact ? '3.3' : '4.8'

      flowSvg.setAttribute('viewBox', `0 0 ${base.width} ${base.height}`)
      flowSvg.innerHTML = ''
      flowPathMeta = []

      flowNodes.forEach((n, idx) => {
        flowNodeHitCoords[idx] = centerTop(n, base)
      })

      for (const lk of FLOW_LINKS) {
        const startPt = centerBottom(flowNodes[lk.from], base)
        const endPt = centerTop(flowNodes[lk.to], base)
        const d = orthoPath(startPt, endPt, lk.midRatio ?? 0.5)
        const bg = document.createElementNS(SVG_NS, 'path')
        bg.setAttribute('d', d)
        bg.setAttribute('class', 'lp-flow-bg-path')
        flowSvg.appendChild(bg)

        const fg = document.createElementNS(SVG_NS, 'path')
        fg.setAttribute('d', d)
        fg.setAttribute('class', 'lp-flow-draw-path')
        fg.setAttribute('stroke', lk.color)
        flowSvg.appendChild(fg)

        const len = fg.getTotalLength()
        fg.style.strokeDasharray = `${len} ${len}`
        fg.style.strokeDashoffset = String(len)

        const tip = document.createElementNS(SVG_NS, 'path')
        tip.setAttribute(
          'd',
          `M ${(endPt.x - tipHalf).toFixed(1)} ${(endPt.y - tipDepth).toFixed(1)} L ${endPt.x.toFixed(1)} ${(endPt.y - 1).toFixed(1)} L ${(endPt.x + tipHalf).toFixed(1)} ${(endPt.y - tipDepth).toFixed(1)}`,
        )
        tip.setAttribute('fill', 'none')
        tip.setAttribute('stroke', lk.color)
        tip.setAttribute('stroke-width', tipStroke)
        tip.setAttribute('stroke-linecap', 'square')
        tip.setAttribute('stroke-linejoin', 'miter')
        tip.style.opacity = '0'
        tip.style.transition = 'opacity 180ms ease'
        flowSvg.appendChild(tip)

        const dot = document.createElementNS(SVG_NS, 'circle')
        dot.setAttribute('r', dotRadius)
        dot.setAttribute('class', 'lp-flow-frontier-dot')
        dot.style.opacity = '0'
        flowSvg.appendChild(dot)

        flowPathMeta.push({ fg, tip, dot, len, s: lk.s, e: lk.e, pow: lk.pow })
      }

      if (base.width > 340) {
        const entryR = flowNodes[2].getBoundingClientRect()
        const endR = flowNodes[14].getBoundingClientRect()
        const rightEdge = Math.max(entryR.right, endR.right) - base.left
        const marginX = isCompact
          ? Math.min(base.width - 2, rightEdge + 7)
          : Math.min(base.width - 8, rightEdge + 22)
        const endY = endR.top - base.top + endR.height / 2
        const entryY = entryR.top - base.top + entryR.height / 2
        const entryX = entryR.right - base.left
        const loopD = `M ${(endR.right - base.left).toFixed(1)} ${endY.toFixed(1)} L ${marginX.toFixed(1)} ${endY.toFixed(1)} L ${marginX.toFixed(1)} ${entryY.toFixed(1)} L ${entryX.toFixed(1)} ${entryY.toFixed(1)}`
        const loopPath = document.createElementNS(SVG_NS, 'path')
        loopPath.setAttribute('d', loopD)
        loopPath.setAttribute('class', 'lp-flow-bg-path lp-flow-dash')
        loopPath.setAttribute('stroke', '#046C3A')
        flowSvg.appendChild(loopPath)

        const loopTipSize = isCompact ? 4.2 : 7
        const loopTipHalf = isCompact ? 3.2 : 5
        const loopTip = document.createElementNS(SVG_NS, 'path')
        loopTip.setAttribute(
          'd',
          `M ${(entryX + loopTipSize).toFixed(1)} ${(entryY - loopTipHalf).toFixed(1)} L ${(entryX + 1).toFixed(1)} ${entryY.toFixed(1)} L ${(entryX + loopTipSize).toFixed(1)} ${(entryY + loopTipHalf).toFixed(1)}`,
        )
        loopTip.setAttribute('fill', 'none')
        loopTip.setAttribute('stroke', '#046C3A')
        loopTip.setAttribute('stroke-width', tipStroke)
        loopTip.setAttribute('stroke-linecap', 'square')
        flowSvg.appendChild(loopTip)
      }

      updateFlowScroll()
      renderFlowProgress(reducedMotion ? 1 : flowCurrentProgress)
    }

    const onScroll = () => {
      if (scrollQueued) return
      scrollQueued = true
      window.requestAnimationFrame(() => {
        scrollQueued = false
        updateFlowScroll()
      })
    }

    const onResize = () => {
      cachedHeroW = 0
      cachedHeroH = 0
      drawHero()
      buildHeroBridgeArrows()
      buildFlowSvg()
    }

    // Watch document.documentElement class for light/dark theme switches
    const themeObserver = new MutationObserver(() => {
      const nextDark = document.documentElement.classList.contains('dark')
      if (nextDark !== isDark) {
        isDark = nextDark
        drawHero()
        buildHeroBridgeArrows()
      }
    })
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    // Rotator word interval
    const rotatorInterval = window.setInterval(() => {
      if (reducedMotion || document.visibilityState !== 'visible' || !rotatorWordRef.current) return
      const el = rotatorWordRef.current
      el.classList.add('is-out')
      wordTimeout = window.setTimeout(() => {
        wordIdx = (wordIdx + 1) % ROTATOR_WORDS.length
        el.textContent = ROTATOR_WORDS[wordIdx]
        el.classList.remove('is-out')
        el.classList.add('is-in-start')
        void el.offsetWidth
        el.classList.remove('is-in-start')
      }, 260)
    }, 2400)

    // Auto-cycle live ticker every 3.8s
    const tickerInterval = window.setInterval(() => {
      if (reducedMotion || !pageVisible || !heroInView) return
      setTickerIdx((prev) => (prev + 1) % TICKER_ITEMS.length)
    }, 3800)

    const shouldRunLoop = () =>
      !reducedMotion &&
      pageVisible &&
      (heroInView || flowInView || Math.abs(flowTargetProgress - flowCurrentProgress) > 0.001)

    const stopTick = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
      lastTs = 0
    }

    const tick = (ts: number) => {
      if (!shouldRunLoop()) {
        stopTick()
        return
      }
      if (!lastTs) lastTs = ts
      const dt = Math.min(0.05, (ts - lastTs) / 1000)
      lastTs = ts
      if (heroInView) {
        const lerpM = Math.min(1, dt * 8)
        heroMouse.x += (heroMouse.tx - heroMouse.x) * lerpM
        heroMouse.y += (heroMouse.ty - heroMouse.y) * lerpM
        const targetS = heroMouse.active ? 1 : 0
        heroMouse.strength += (targetS - heroMouse.strength) * Math.min(1, dt * 6)
        elapsed += dt
        drawHero()
      }

      const diff = flowTargetProgress - flowCurrentProgress
      if (Math.abs(diff) > 0.0005) {
        const isCompact = window.innerWidth <= 900
        const maxStep = (diff > 0 ? (isCompact ? 0.85 : 0.36) : (isCompact ? 1.1 : 0.58)) * dt
        const easeStep = diff * Math.min(1, dt * (isCompact ? 7.5 : 4.2))
        const step = diff > 0 ? Math.min(easeStep, maxStep) : Math.max(easeStep, -maxStep)
        flowCurrentProgress += step
        if (Math.abs(flowTargetProgress - flowCurrentProgress) <= 0.0005) {
          flowCurrentProgress = flowTargetProgress
        }
        renderFlowProgress(flowCurrentProgress)
      }
      rafId = window.requestAnimationFrame(tick)
    }

    const syncTick = () => {
      if (shouldRunLoop()) {
        if (!rafId) {
          lastTs = 0
          rafId = window.requestAnimationFrame(tick)
        }
      } else {
        stopTick()
        drawHero()
        if (reducedMotion) {
          flowCurrentProgress = 1
          flowTargetProgress = 1
          renderFlowProgress(1)
        }
      }
    }

    const onVisibilityChange = () => {
      pageVisible = document.visibilityState === 'visible'
      syncTick()
    }

    const onMotionChange = () => {
      reducedMotion = motionMedia.matches
      syncTick()
    }

    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.target === heroShellRef.current) heroInView = entry.isIntersecting
              if (entry.target === flowWrapRef.current) flowInView = entry.isIntersecting
            }
            syncTick()
          },
          { threshold: 0.01 },
        )
      : null
    if (io && heroShellRef.current) io.observe(heroShellRef.current)
    if (io && flowWrapRef.current) io.observe(flowWrapRef.current)
    document.addEventListener('visibilitychange', onVisibilityChange)
    motionMedia.addEventListener('change', onMotionChange)

    const ro = typeof ResizeObserver !== 'undefined' && flowWrap
      ? new ResizeObserver(() => {
          buildFlowSvg()
        })
      : null
    if (ro && flowWrap) ro.observe(flowWrap)

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    drawHero()
    buildFlowSvg()
    buildHeroBridgeArrows()
    const settleTimer = window.setTimeout(() => {
      buildFlowSvg()
      buildHeroBridgeArrows()
    }, 150)

    // Store bridge rebuild hook on window ref via custom event when ticker changes
    const onTickerSync = () => {
      buildHeroBridgeArrows()
      const msgEl = termMsgRef.current
      if (!msgEl) return
      const target = msgEl.getAttribute('data-target-text') || ''
      if (reducedMotion || !target) {
        msgEl.textContent = target
        return
      }
      if (tickerRaf) window.cancelAnimationFrame(tickerRaf)
      const duration = 360
      let startTs = 0
      const step = (ts: number) => {
        if (!startTs) startTs = ts
        const p = Math.min(1, (ts - startTs) / duration)
        const revealed = Math.floor(p * target.length)
        let out = ''
        for (let i = 0; i < target.length; i++) {
          const ch = target[i]
          if (i < revealed || ch === ' ') {
            out += ch
          } else if (i < revealed + 4) {
            out += SCRAMBLE_CHARS[(i * 7 + Math.floor(ts / 24)) % SCRAMBLE_CHARS.length]
          } else {
            break
          }
        }
        msgEl.textContent = out
        if (p < 1) {
          tickerRaf = window.requestAnimationFrame(step)
        } else {
          msgEl.textContent = target
          tickerRaf = 0
        }
      }
      tickerRaf = window.requestAnimationFrame(step)
    }
    window.addEventListener('lp-ticker-sync', onTickerSync)
    syncTick()

    return () => {
      stopTick()
      if (tickerRaf) window.cancelAnimationFrame(tickerRaf)
      window.clearTimeout(wordTimeout)
      window.clearTimeout(settleTimer)
      window.clearInterval(rotatorInterval)
      window.clearInterval(tickerInterval)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('lp-ticker-sync', onTickerSync)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      motionMedia.removeEventListener('change', onMotionChange)
      io?.disconnect()
      ro?.disconnect()
      themeObserver.disconnect()
      if (heroCanvas) {
        heroCanvas.removeEventListener('mousemove', onMouseMove)
        heroCanvas.removeEventListener('mouseleave', onMouseLeave)
      }
    }
  }, [])

  React.useEffect(() => {
    window.dispatchEvent(new Event('lp-ticker-sync'))
  }, [tickerIdx])

  const advanceTicker = () => setTickerIdx((prev) => (prev + 1) % TICKER_ITEMS.length)

  return (
    <>
      {/* HERO + TINY SKETCH ARROWS + OFF-WHITE LIVE OUTCOME TICKER */}
      <div ref={heroShellRef} id="heroStageShell" className="relative isolate">
        <svg
          ref={heroBridgeSvgRef}
          id="heroBridgeSvg"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[6] h-full w-full overflow-visible"
        />

        <section className="lp-hero-textured px-4 pb-12 pt-10 sm:px-8 sm:pb-16 sm:pt-16">
          <div className="relative z-[2] mx-auto grid max-w-[1180px] grid-cols-1 items-center gap-8 text-left lg:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)] lg:gap-7">
            <div className="min-w-0">
              <div className="mb-4 inline-flex max-w-full items-center gap-1.5 border-[1.5px] border-[#9E2449] bg-[#F386A1]/15 px-2.5 py-1 font-mono text-[9.5px] font-bold uppercase tracking-[0.025em] text-[#9E2449] dark:border-[#F79BB2] dark:text-[#F79BB2] sm:gap-2 sm:text-[10.5px] sm:tracking-[0.05em]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
                <span className="sm:whitespace-nowrap">~20 KB Flight-Recorder · MRR Signals · 36-Tool Remote MCP</span>
              </div>

              <h1 className="lp-hero-h1 font-display text-foreground">
                <span className="flex flex-wrap items-baseline gap-[0.24em] xl:flex-nowrap xl:whitespace-nowrap">
                  <span>Turn</span>
                  <span className="lp-rotator-wrap">
                    <span className="lp-rotator-sizer" aria-hidden="true">
                      customer complaints
                    </span>
                    <span ref={rotatorWordRef} className="lp-rotator-word">
                      feedbacks
                    </span>
                  </span>
                </span>
                <span className="mt-[0.04em] block">into what you ship next.</span>
              </h1>

              <p className="mt-4 max-w-[520px] text-[15px] leading-relaxed text-muted-foreground sm:text-[17px]">
                One ~20 KB widget replaces separate bug reporters and voting boards: captures console errors, HTTP traces, and customer MRR, then feeds fix packets straight to Claude Code or Cursor via 36 Remote MCP tools.
              </p>

              <div ref={heroCtasRef} className="mt-7 flex flex-wrap items-center gap-4">
                <Link href={authHref} className="lp-btn-3d lp-btn-primary min-h-11">
                  Start Free &rarr;
                </Link>
                <Link href="#install" className="lp-btn-3d min-h-11">
                  Connect MCP
                </Link>
              </div>
              <p className="mt-3.5 font-mono text-[11px] text-muted-foreground">
                $0 Free forever (2 projects) · $19/mo Pro flat · 1-click Canny &amp; Featurebase import
              </p>
            </div>

            <div className="relative z-[2] flex h-[290px] w-full items-center justify-center sm:h-[370px]">
              <canvas
                ref={heroCanvasRef}
                id="heroCanvas"
                className="block h-[290px] w-full sm:h-[370px]"
                aria-label="Interactive ASCII visualization transforming turbulent feedbacks left to right into calm resolved agent signals"
              />
            </div>
          </div>
        </section>

        {/* OFF-WHITE LIVE OUTCOME TICKER */}
        <section id="termTicker" className="lp-term-ticker relative z-[2] px-2.5 py-3 sm:px-8 sm:py-5">
          <button
            type="button"
            title="Click to view next outcome"
            onClick={advanceTicker}
            className="mx-auto flex w-full max-w-[1180px] cursor-pointer flex-nowrap items-center justify-start gap-x-1.5 overflow-hidden text-left font-mono text-[9.5px] leading-snug text-foreground sm:flex-wrap sm:items-baseline sm:gap-x-3 sm:gap-y-2 sm:overflow-visible sm:text-[13px]"
          >
            <span className="inline-flex min-w-0 flex-1 items-center gap-1 sm:max-w-full sm:flex-none sm:items-start sm:gap-2">
              <span
                className="lp-term-live-dot h-1.5 w-1.5 shrink-0 rounded-full bg-[#047843] sm:mt-1.5 sm:h-2 sm:w-2"
                aria-hidden="true"
              />
              <span className="shrink-0 font-bold text-[#9E2449] dark:text-[#F79BB2]">$</span>
              <span className="inline-grid min-w-0 flex-1 items-baseline justify-items-start sm:flex-none">
                <span className="pointer-events-none invisible col-start-1 row-start-1 max-w-full truncate font-semibold sm:overflow-visible sm:whitespace-normal" aria-hidden="true">
                  {activeTicker.text}
                </span>
                <span
                  ref={termMsgRef}
                  data-target-text={activeTicker.text}
                  className="col-start-1 row-start-1 max-w-full truncate font-semibold tracking-[-0.01em] text-foreground sm:overflow-visible sm:whitespace-normal"
                >
                  {activeTicker.text}
                </span>
              </span>
              <span
                className="lp-term-cursor inline-block h-[10px] w-[5px] shrink-0 bg-[#9E2449] dark:bg-[#F79BB2] sm:mt-[3px] sm:h-[13px] sm:w-[7px]"
                aria-hidden="true"
              />
            </span>
            <span className="shrink-0 font-bold text-muted-foreground" aria-hidden="true">
              &rarr;
            </span>
            <span
              ref={termMetaRef}
              id="termMeta"
              className="shrink-0 whitespace-nowrap font-sans text-[9.5px] font-bold tracking-[-0.015em] text-[#B91C1C] dark:text-[#F87171] sm:text-[14px]"
            >
              {activeTicker.meta}
            </span>
            <span className="shrink-0 font-bold text-muted-foreground" aria-hidden="true">
              &rarr;
            </span>
            <span
              ref={termBadgeRef}
              id="termBadge"
              className="shrink-0 whitespace-nowrap font-sans text-[9.5px] font-bold tracking-[-0.015em] text-[#046C3A] dark:text-[#34D399] sm:text-[14px]"
            >
              {activeTicker.badge}
            </span>
            <span className="shrink-0 select-none text-[8.5px] text-muted-foreground sm:text-[11px] md:ml-auto" aria-hidden="true">
              [{tickerIdx + 1}/{TICKER_ITEMS.length}]
            </span>
          </button>
        </section>
      </div>

      {/* SIGNATURE FLAMINGO PINK 7-STAGE, 15-CARD SIGNAL ARCHITECTURE FLOWCHART */}
      <section id="scroll-flowchart" className="v3-flamingo-desktop lp-flow-sec">
        <div className="mx-auto mb-8 max-w-[720px] text-center sm:mb-14">
          <h2 className="font-display text-[clamp(1.75rem,4vw,3rem)] font-bold leading-[1.02] tracking-[-0.045em] text-[#1A1A1A]">
            Chaos in. Shipped fixes out.
          </h2>
          <p className="mx-auto mt-2 max-w-[440px] text-[14px] leading-snug text-[#1A1A1A]/80 sm:text-[15.5px]">
            Scroll to trace every report from click to changelog.
          </p>
        </div>

        <div ref={flowWrapRef} id="flowCanvasWrap" className="relative mx-auto max-w-[1060px] px-2 md:px-0">
          <div className="lp-flow-mobile-spine" aria-hidden="true">
            <div ref={flowMobileFillRef} className="lp-flow-mobile-spine-fill" />
          </div>

          <svg
            ref={flowSvgRef}
            id="flowSvg"
            aria-hidden="true"
            className="lp-flow-svg pointer-events-none absolute inset-0 z-[1] h-full w-full overflow-visible"
          />

          {/* Stage 1: Multi-Channel Capture (Nodes 0, 1, 2 - all lit by default) */}
          <div className="lp-flow-stage-row lp-flow-row-3">
            <div className="lp-flow-sketch-note pos-top-left is-visible" data-for-threshold="0" aria-hidden="true">
              <span>
                ~20 KB gzipped
                <br />
                2 lines, zero bloat
              </span>
              <svg width="44" height="34" viewBox="0 0 34 28" fill="none">
                <path d="M6 2 C8 12, 16 18, 26 24" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M20 24 L27 25 L24 18" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            <article className="lp-fnode accent-pink is-lit" data-threshold="0" data-exit="0.06">
              <div className="relative z-[1] mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="lp-fnode-title block text-[14px] font-bold leading-tight tracking-[-0.02em]">Web Widget + Mobile SDKs</span>
                  <span className="lp-fnode-tag mt-1">~20 KB · Web/RN/Flutter</span>
                </div>
                <span className="lp-fnode-dot mt-1" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`┌─ app.yoursite.com/billing ──┐
│ Export failed again...      │
│ [ ? Report ]  RN · Flutter  │
└─────────────────────────────┘`}</pre>
            </article>

            <article className="lp-fnode accent-amber is-lit" data-threshold="0" data-exit="0.07">
              <div className="relative z-[1] mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="lp-fnode-title block text-[14px] font-bold leading-tight tracking-[-0.02em]">Zero-Install Capture Links</span>
                  <span className="lp-fnode-tag mt-1">/report/&lt;token&gt;</span>
                </div>
                <span className="lp-fnode-dot mt-1" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`┌─ Support Email / Discord ───┐
│ app.feedbacks.dev/report/k9 │
│ Screen clip + bug in 1 link │
└─────────────────────────────┘`}</pre>
            </article>

            <article className="lp-fnode accent-teal is-lit" data-threshold="0" data-exit="0.08">
              <div className="relative z-[1] mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="lp-fnode-title block text-[14px] font-bold leading-tight tracking-[-0.02em]">Slack /feedbacks &amp; Importer</span>
                  <span className="lp-fnode-tag mt-1">Canny · GitHub · CSV</span>
                </div>
                <span className="lp-fnode-dot mt-1" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`┌─ #customer-bugs + Import ───┐
│ /feedbacks export timed out │
│ 1-click Canny / GitHub sync │
└─────────────────────────────┘`}</pre>
            </article>

            <div className="lp-flow-sketch-note pos-top-right is-visible" data-for-threshold="0" aria-hidden="true">
              <span>
                capture in-app, via link,
                <br />
                or straight from Slack
              </span>
              <svg width="44" height="34" viewBox="0 0 34 28" fill="none">
                <path d="M28 2 C26 12, 18 18, 8 24" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M14 24 L7 25 L10 18" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>

          {/* Stage 2: Auto-Enrich & Cluster (Nodes 3, 4, 5) */}
          <div className="lp-flow-stage-row lp-flow-row-3">
            <div className="lp-flow-sketch-note pos-top-left" data-for-threshold="0.15" aria-hidden="true">
              <span>
                no more &quot;can you
                <br />
                repro this?&quot; emails
              </span>
              <svg width="44" height="34" viewBox="0 0 34 28" fill="none">
                <path d="M6 2 C8 12, 16 18, 26 24" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M20 24 L27 25 L24 18" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            <article className="lp-fnode accent-blue" data-threshold="0.15" data-exit="0.24">
              <div className="relative z-[1] mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="lp-fnode-title block text-[14px] font-bold leading-tight tracking-[-0.02em]">Flight Recorder + PII Blur</span>
                  <span className="lp-fnode-tag mt-1">Lazy capture.mjs</span>
                </div>
                <span className="lp-fnode-dot mt-1" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`├─ console.err  rows.map()
├─ POST /export -> HTTP 504
├─ breadcrumbs  3 user steps
└─ screenshot   box + PII blur`}</pre>
            </article>

            <article className="lp-fnode accent-pink" data-threshold="0.18" data-exit="0.27">
              <div className="relative z-[1] mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="lp-fnode-title block text-[14px] font-bold leading-tight tracking-[-0.02em]">Stripe / Dodo Auto-MRR</span>
                  <span className="lp-fnode-tag mt-1">Verified Revenue</span>
                </div>
                <span className="lp-fnode-dot mt-1" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`#1 SSO Login    [██████] $11.2k
#2 CSV Timeout  [████░░]  $6.8k
#3 Hook Retry   [██░░░░]  $2.9k
14 duplicate reports -> 1 Signal`}</pre>
            </article>

            <article className="lp-fnode accent-teal" data-threshold="0.21" data-exit="0.30">
              <div className="relative z-[1] mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="lp-fnode-title block text-[14px] font-bold leading-tight tracking-[-0.02em]">Public Board + JWT SSO</span>
                  <span className="lp-fnode-tag mt-1">Public · Private</span>
                </div>
                <span className="lp-fnode-dot mt-1" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`┌─ Similar + JWT SSO ─────────┐
│ +1 Me too (14 voters free)  │
│ Public · Password · JWT     │
└─────────────────────────────┘`}</pre>
            </article>

            <div className="lp-flow-sketch-note pos-top-right" data-for-threshold="0.21" aria-hidden="true">
              <span>
                unlimited voters free
                <br />
                zero per-voter tax
              </span>
              <svg width="44" height="34" viewBox="0 0 34 28" fill="none">
                <path d="M28 2 C26 12, 18 18, 8 24" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M14 24 L7 25 L10 18" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>

          {/* Stage 3: Triage & Revenue Intelligence (Nodes 6, 7) */}
          <div className="lp-flow-stage-row lp-flow-row-2">
            <div className="lp-flow-sketch-note pos-top-left" data-for-threshold="0.34" aria-hidden="true">
              <span>
                JWTs &amp; tokens scrubbed
                <br />
                before leaving browser
              </span>
              <svg width="44" height="34" viewBox="0 0 34 28" fill="none">
                <path d="M6 2 C8 12, 16 18, 26 24" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M20 24 L27 25 L24 18" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            <article className="lp-fnode accent-blue" data-threshold="0.34" data-exit="0.43">
              <div className="relative z-[1] mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="lp-fnode-title block text-[14px] font-bold leading-tight tracking-[-0.02em]">AI Triage Inbox &amp; Fix Packets</span>
                  <span className="lp-fnode-tag mt-1">1-Click Prompt</span>
                </div>
                <span className="lp-fnode-dot mt-1" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`[CRITICAL · $6.8k MRR · Acme]
├─ stack + 504 trace scrubbed
├─ JWT-verified customer MRR
└─ Copy Claude / Cursor Prompt`}</pre>
            </article>

            <article className="lp-fnode accent-amber" data-threshold="0.37" data-exit="0.46">
              <div className="relative z-[1] mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="lp-fnode-title block text-[14px] font-bold leading-tight tracking-[-0.02em]">365-Day Revenue Analytics</span>
                  <span className="lp-fnode-tag mt-1">Heatmaps · CTR</span>
                </div>
                <span className="lp-fnode-dot mt-1" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`/billing/export  ████████ 42%
/checkout/coupon ████░░░░ 21%
avg triage: 4.2h   CTR: 18.4%`}</pre>
            </article>

            <div className="lp-flow-sketch-note pos-top-right" data-for-threshold="0.37" aria-hidden="true">
              <span>
                see exact URLs
                <br />
                costing you MRR
              </span>
              <svg width="44" height="34" viewBox="0 0 34 28" fill="none">
                <path d="M28 2 C26 12, 18 18, 8 24" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M14 24 L7 25 L10 18" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>

          {/* Stage 4: Central Command Hub (Node 8) */}
          <div className="lp-flow-stage-row lp-flow-row-center">
            <div className="lp-flow-sketch-note pos-left" data-for-threshold="0.50" aria-hidden="true">
              <span>
                1 hosted URL, 36 tools
                <br />
                zero local npm glue
              </span>
              <svg width="58" height="28" viewBox="0 0 46 22" fill="none">
                <path d="M2 13 C15 8, 29 12, 42 11" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M36 6 L43 11 L36 16" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            <article className="lp-fnode lp-fnode-hub accent-purple" data-threshold="0.50" data-exit="0.60">
              <div className="relative z-[1] mb-2 flex items-start justify-between gap-2 text-left">
                <div className="min-w-0">
                  <span className="lp-fnode-title block text-[14.5px] font-bold leading-tight tracking-[-0.02em] text-paper">Hosted Remote MCP Hub</span>
                  <span className="lp-fnode-tag mt-1">OAuth 2.1 · 36 Tools</span>
                </div>
                <span className="lp-fnode-dot mt-1" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`POST https://app.feedbacks.dev/api/mcp
OAuth 2.1 1-click · SHA-256 fb_live_ keys
triage · forms · boards · analytics · ship`}</pre>
            </article>

            <div className="lp-flow-sketch-note pos-right" data-for-threshold="0.50" aria-hidden="true">
              <svg width="58" height="28" viewBox="0 0 46 22" fill="none">
                <path d="M44 12 C31 8, 17 12, 4 11" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M10 6 L3 11 L10 16" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>
                other tools lock this
                <br />
                behind &quot;Talk to Sales&quot;
              </span>
            </div>
          </div>

          {/* Stage 5: Execute Across Your Stack (Nodes 9, 10, 11) */}
          <div className="lp-flow-stage-row lp-flow-row-3">
            <article className="lp-fnode accent-purple" data-threshold="0.63" data-exit="0.72">
              <div className="relative z-[1] mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="lp-fnode-title block text-[14px] font-bold leading-tight tracking-[-0.02em]">Claude Code, ChatGPT, Antigravity &amp; Cursor</span>
                  <span className="lp-fnode-tag mt-1">Direct MCP Fix</span>
                </div>
                <span className="lp-fnode-dot mt-1" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`> get_agent_fix_packet(sig_42)
- return rows.join("\\n")
+ return streamChunks(500)
// PR #419 opened in 38s`}</pre>
            </article>

            <article className="lp-fnode accent-blue" data-threshold="0.66" data-exit="0.75">
              <div className="relative z-[1] mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="lp-fnode-title block text-[14px] font-bold leading-tight tracking-[-0.02em]">GitHub, Linear &amp; Jira Auto-Ship</span>
                  <span className="lp-fnode-tag mt-1">Two-Way Sync</span>
                </div>
                <span className="lp-fnode-dot mt-1" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`[ENG-419] Export Timeout
sync:   GitHub · Linear · Jira
merged: PR #419 -> auto-ship!`}</pre>
            </article>

            <article className="lp-fnode accent-teal" data-threshold="0.69" data-exit="0.78">
              <div className="relative z-[1] mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="lp-fnode-title block text-[14px] font-bold leading-tight tracking-[-0.02em]">Slack, Discord &amp; Support Bots</span>
                  <span className="lp-fnode-tag mt-1">Alerts + Digests</span>
                </div>
                <span className="lp-fnode-dot mt-1" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`#triage · Acme ($2.4k/mo)
HTTP 504 on /api/export
link: /feedback/fb_91a`}</pre>
            </article>
          </div>

          {/* Stage 6: Remote Control & In-App Updates (Nodes 12, 13) */}
          <div className="lp-flow-stage-row lp-flow-row-2">
            <div className="lp-flow-sketch-note pos-top-left" data-for-threshold="0.79" aria-hidden="true">
              <span>
                restyle forms remotely
                <br />
                zero app redeploy
              </span>
              <svg width="44" height="34" viewBox="0 0 34 28" fill="none">
                <path d="M6 2 C8 12, 16 18, 26 24" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M20 24 L27 25 L24 18" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            <article className="lp-fnode accent-pink" data-threshold="0.79" data-exit="0.88">
              <div className="relative z-[1] mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="lp-fnode-title block text-[14px] font-bold leading-tight tracking-[-0.02em]">Form Studio &amp; Live Widget Sync</span>
                  <span className="lp-fnode-tag mt-1">8 Styles · 12 Tmpl</span>
                </div>
                <span className="lp-fnode-dot mt-1" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`presets: Minimal · Bug · Ideas
styles:  8 surfaces · 12 tmpl
sync:    updated live via CDN`}</pre>
            </article>

            <article className="lp-fnode accent-teal" data-threshold="0.82" data-exit="0.90">
              <div className="relative z-[1] mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="lp-fnode-title block text-[14px] font-bold leading-tight tracking-[-0.02em]">In-App What&apos;s New Drawer</span>
                  <span className="lp-fnode-tag mt-1">Changelog Widget</span>
                </div>
                <span className="lp-fnode-dot mt-1" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`┌─ What's New · v2.4.1 ───────┐
│ [NEW] Fast streaming CSV    │
│ Zero extra script install   │
└─────────────────────────────┘`}</pre>
            </article>

            <div className="lp-flow-sketch-note pos-top-right" data-for-threshold="0.82" aria-hidden="true">
              <span>
                in-app What&apos;s New
                <br />
                on the same 1 script
              </span>
              <svg width="44" height="34" viewBox="0 0 34 28" fill="none">
                <path d="M28 2 C26 12, 18 18, 8 24" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M14 24 L7 25 L10 18" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>

          {/* Stage 7: Final Convergence Closed Loop (Node 14) */}
          <div className="lp-flow-stage-row lp-flow-row-center">
            <div className="lp-flow-sketch-note pos-left" data-for-threshold="0.92" aria-hidden="true">
              <span>
                voters notified auto
                <br />
                zero manual copy-paste
              </span>
              <svg width="58" height="28" viewBox="0 0 46 22" fill="none">
                <path d="M2 13 C16 8, 29 13, 42 12" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M36 7 L43 12 L36 16" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            <article className="lp-fnode accent-green" data-threshold="0.92" data-exit="1.01">
              <div className="relative z-[1] mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="lp-fnode-title block text-[14.5px] font-bold leading-tight tracking-[-0.02em]">Shipped &amp; Every Voter Notified</span>
                  <span className="lp-fnode-tag mt-1">Closed Loop</span>
                </div>
                <span className="lp-fnode-dot mt-1" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`┌─ WHAT'S NEW · v2.4.1 PUBLISHED ───┐
│ Large CSV exports fixed.          │
│ 14 voters emailed automatically.  │
│ Public board moved -> Shipped.    │
└───────────────────────────────────┘`}</pre>
            </article>

            <div className="lp-flow-sketch-note pos-right" data-for-threshold="0.92" aria-hidden="true">
              <svg width="58" height="28" viewBox="0 0 46 22" fill="none">
                <path d="M44 13 C30 8, 17 13, 4 12" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M10 7 L3 12 L10 16" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>
                $19/mo flat ($15 annual)
                <br />
                zero per-voter tax
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ADDITIVE INTERACTIVE 10-SECOND FLIGHT-RECORDER SANDBOX */}
      <section id="demo" className="border-b-[1.5px] border-border bg-background px-4 py-14 sm:px-8 sm:py-20">
        <div className="mx-auto grid max-w-[1080px] grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-10">
          <div className="min-w-0">
            <h2 className="font-display text-[clamp(1.85rem,3.6vw,2.75rem)] font-bold leading-[1.03] tracking-[-0.04em] text-foreground">
              See what happens when a user hits a bug.
            </h2>
            <p className="mt-2.5 text-[14.5px] leading-relaxed text-muted-foreground">
              Click any step below to try it yourself. Zero technical jargon required from your users.
            </p>

            {/* Interactive 3-Step Plain-English Guide synced with Sandbox */}
            <div className="mt-5 grid gap-2">
              {(
                [
                  [0, '1', 'A button breaks in your app', 'User clicks Export CSV and gets stuck.'],
                  [1, '2', 'Proof attaches itself silently', 'Error logs, failed request, screenshot & customer value ride along.'],
                  [2, '3', 'Your AI gets the exact fix spec', '14 duplicate reports become 1 ranked issue ready for Claude or Cursor.'],
                ] as const
              ).map(([idx, num, title, desc]) => {
                const active = sandboxStep === idx
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setSandboxStep(idx)}
                    className={`flex w-full cursor-pointer items-start gap-3 border p-3 text-left transition-colors ${
                      active
                        ? 'border-foreground bg-card shadow-[3px_3px_0_#1A1A1A] dark:border-[#F386A1] dark:shadow-[3px_3px_0_#F386A1]'
                        : 'border-border/70 bg-surface-soft/50 hover:border-foreground/50 hover:bg-card'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border font-mono text-[11px] font-bold ${
                        active
                          ? 'border-[#1A1A1A] bg-[#F386A1] text-[#1A1A1A]'
                          : 'border-border bg-background text-muted-foreground'
                      }`}
                    >
                      {num}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-bold text-foreground">{title}</span>
                      <span className="mt-0.5 block text-[12px] leading-snug text-muted-foreground">{desc}</span>
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link href={authHref} className="lp-btn-3d lp-btn-sm lp-btn-primary min-h-10">
                Try on your app &rarr;
              </Link>
              <Link href="#install" className="lp-btn-3d lp-btn-sm min-h-10">
                Copy snippet &amp; MCP
              </Link>
            </div>
          </div>

          <div className="min-w-0 border-[1.5px] border-border bg-card shadow-[0_18px_46px_-18px_rgba(26,26,26,0.22)] dark:shadow-[0_22px_52px_-16px_rgba(0,0,0,0.72)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-border bg-[#F2F2EC] px-3.5 py-2.5 dark:bg-surface-soft">
              <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-foreground">
                Live 10-Second Sandbox
              </span>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                <button
                  type="button"
                  onClick={() => setSandboxStep(0)}
                  className={`min-h-8 border px-2.5 py-1 font-bold transition-colors ${sandboxStep === 0 ? 'border-border bg-foreground text-background' : 'border-border/50 text-muted-foreground hover:text-foreground'}`}
                >
                  1. Trigger Bug
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxStep(1)}
                  className={`min-h-8 border px-2.5 py-1 font-bold transition-colors ${sandboxStep === 1 ? 'border-[#9E2449] bg-[#9E2449] text-paper' : 'border-border/50 text-muted-foreground hover:text-foreground'}`}
                >
                  2. Capture
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxStep(2)}
                  className={`min-h-8 border px-2.5 py-1 font-bold transition-colors ${sandboxStep === 2 ? 'border-[#047843] bg-[#047843] text-paper' : 'border-border/50 text-muted-foreground hover:text-foreground'}`}
                >
                  3. Agent Output
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5">
              {sandboxStep === 0 && (
                <div className="space-y-4">
                  <div className="border border-border bg-background p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                      <div className="min-w-0">
                        <p className="truncate font-mono text-[10px] uppercase text-muted-foreground">app.acme.io/billing/reports</p>
                        <p className="text-sm font-bold text-foreground">Q4 Revenue Export</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSandboxStep(1)}
                        className="min-h-9 shrink-0 border-[1.5px] border-[#DC2626] bg-[#DC2626] px-3 py-1.5 font-mono text-[11px] font-bold text-paper transition-opacity hover:opacity-90"
                      >
                        Simulate 504 Bug &rarr;
                      </button>
                    </div>
                    <div className="mt-3 space-y-1.5 font-mono text-[11px] text-muted-foreground">
                      <div className="flex justify-between gap-2"><span>Enterprise Accounts</span><span className="shrink-0">142 rows</span></div>
                      <div className="flex justify-between gap-2"><span>Current Customer</span><span className="shrink-0 font-semibold text-foreground">Acme Corp ($2,400/mo)</span></div>
                    </div>
                  </div>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Click &ldquo;Simulate 504 Bug&rdquo; to watch the Flight-Recorder capture the error, network trace, and MRR automatically.
                  </p>
                </div>
              )}

              {sandboxStep === 1 && (
                <div className="min-w-0 space-y-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2 border border-[#DC2626]/40 bg-[#DC2626]/8 px-3 py-2 font-mono text-[11px] text-[#991B1B] dark:text-[#FCA5A5]">
                    <span className="min-w-0 break-words">POST /api/export failed with HTTP 504 (30.1s)</span>
                    <span className="shrink-0 font-bold">AUTO-CAPTURED</span>
                  </div>

                  <div className="min-w-0 overflow-hidden border border-border bg-background p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="min-w-0 text-xs font-bold text-foreground">Feedbacks Widget · Flight-Recorder Tray</p>
                      <span className="shrink-0 border border-[#047843]/40 bg-[#03A658]/10 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#046C3A] dark:text-emerald-300">
                        JWT VERIFIED
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      &ldquo;Export CSV froze again and never downloaded the report.&rdquo;
                    </p>
                    <div className="mt-3 grid min-w-0 gap-2 border-t border-border/60 pt-2.5 font-mono text-[10.5px]">
                      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                        <span className="shrink-0 text-[#B45309] dark:text-amber-300">console.error</span>
                        <span className="min-w-0 max-w-full truncate text-right text-foreground">TypeError: rows.map is not a function</span>
                      </div>
                      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                        <span className="shrink-0 text-[#DC2626] dark:text-rose-400">network.504</span>
                        <span className="min-w-0 max-w-full truncate text-right text-foreground">POST /api/export · 30.1s</span>
                      </div>
                      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                        <span className="shrink-0 text-lapis">breadcrumbs</span>
                        <span className="min-w-0 max-w-full truncate text-right text-foreground">/billing &rarr; click: Export CSV (3)</span>
                      </div>
                      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                        <span className="shrink-0 text-[#047843] dark:text-emerald-400">customer.mrr</span>
                        <span className="min-w-0 max-w-full truncate text-right font-bold text-foreground">Acme Corp · $2,400/mo</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-muted-foreground">
                      + Screenshot annotated (PII blurred) · JWT scrubbed
                    </span>
                    <button
                      type="button"
                      onClick={() => setSandboxStep(2)}
                      className="lp-btn-3d lp-btn-sm lp-btn-primary"
                    >
                      Capture &amp; Send Feedbacks &rarr;
                    </button>
                  </div>
                </div>
              )}

              {sandboxStep === 2 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex border border-border bg-surface-raised p-0.5 font-mono text-[10.5px]">
                      <button
                        type="button"
                        onClick={() => setSandboxOutputTab('signal')}
                        className={`px-2.5 py-1 font-bold ${sandboxOutputTab === 'signal' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
                      >
                        MRR Signal (#1 · $6.8k/mo)
                      </button>
                      <button
                        type="button"
                        onClick={() => setSandboxOutputTab('mcp')}
                        className={`px-2.5 py-1 font-bold ${sandboxOutputTab === 'mcp' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
                      >
                        MCP Fix Packet (JSON)
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyPrompt()}
                      className="border border-border bg-background px-2.5 py-1 font-mono text-[10.5px] font-bold text-foreground hover:border-foreground"
                    >
                      {sandboxCopied ? 'Copied!' : 'Copy for Claude Code'}
                    </button>
                  </div>

                  {sandboxOutputTab === 'signal' ? (
                    <div className="space-y-2.5 border border-border bg-background p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-bold text-foreground">Large CSV export timed out</span>
                        <span className="border border-[#047843]/40 bg-[#03A658]/10 px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#046C3A] dark:text-emerald-300">
                          $6,800/mo MRR
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Auto-merged <strong>14 duplicate feedbacks</strong> from 8 paying teams. Ranked #1 critical bug with console error, HTTP 504 trace, and verified Stripe/JWT revenue attached.
                      </p>
                      <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                        <span className="border border-border px-2 py-0.5">GitHub / Linear / Jira Sync</span>
                        <span className="border border-border px-2 py-0.5">Auto What&apos;s New Draft</span>
                        <span className="border border-border px-2 py-0.5">14 Customers Queued</span>
                      </div>
                    </div>
                  ) : (
                    <pre className="overflow-x-auto border border-border bg-[#0F0F12] p-3 font-mono text-[10.5px] leading-relaxed text-[#E4E4E7]">
                      {SAMPLE_PACKET}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
