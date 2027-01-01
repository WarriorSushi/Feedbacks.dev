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
}

const FLOW_LINKS: FlowLinkDef[] = [
  { from: 0, to: 1, color: '#1E40AF', s: 0.06, e: 0.19, pow: 0.88 },
  { from: 0, to: 2, color: '#1A1A1A', s: 0.07, e: 0.22, pow: 1.0 },
  { from: 0, to: 3, color: '#065F5B', s: 0.09, e: 0.25, pow: 1.18 },
  { from: 1, to: 4, color: '#1E40AF', s: 0.28, e: 0.44, pow: 1.05 },
  { from: 2, to: 4, color: '#1A1A1A', s: 0.31, e: 0.45, pow: 0.88 },
  { from: 3, to: 4, color: '#065F5B', s: 0.34, e: 0.48, pow: 1.2 },
  { from: 4, to: 5, color: '#4C1D95', s: 0.56, e: 0.69, pow: 0.86 },
  { from: 4, to: 6, color: '#1E40AF', s: 0.58, e: 0.72, pow: 1.02 },
  { from: 4, to: 7, color: '#065F5B', s: 0.60, e: 0.75, pow: 1.22 },
  { from: 5, to: 8, color: '#046C3A', s: 0.77, e: 0.91, pow: 0.92 },
  { from: 6, to: 8, color: '#046C3A', s: 0.80, e: 0.94, pow: 1.0 },
  { from: 7, to: 8, color: '#046C3A', s: 0.83, e: 0.97, pow: 1.15 },
]

const FLOW_NODE_COLORS = [
  '#1A1A1A',
  '#1E40AF',
  '#1A1A1A',
  '#065F5B',
  '#7C3AED',
  '#7C3AED',
  '#1E40AF',
  '#065F5B',
  '#046C3A',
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

function orthoPath(a: { x: number; y: number }, b: { x: number; y: number }): string {
  const midY = Math.round((a.y + b.y) / 2)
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
      const cellW = w < 460 ? 10 : 11
      const cellH = 14
      const cols = Math.max(20, Math.floor((w - 14) / cellW))
      const rows = Math.max(12, Math.floor((h - 52) / cellH))
      const beamCol = Math.max(4, Math.min(cols - 6, Math.round(cols * 0.37)))
      const beamLeftCol = beamCol - 2
      const beamRightCol = beamCol + 1
      const beamRightPx = 12 + beamRightCol * cellW + Math.ceil(cellW * 0.55)
      const beamLeftPx = 12 + beamLeftCol * cellW - Math.ceil(cellW * 0.55)

      ctx.textBaseline = 'middle'
      ctx.textAlign = 'left'
      setHeroFont(ctx, `700 ${w < 420 ? 9.5 : 10.5}px ${MONO_FONT}`)
      ctx.fillStyle = pal.pink
      ctx.fillText('TURBULENT FEEDBACKS ->', 8, 16)
      ctx.textAlign = 'right'
      ctx.fillStyle = pal.green
      ctx.fillText(w < 440 ? 'CALM SIGNAL' : 'CALM SIGNAL (AGENT RESOLVED)', w - 8, 16)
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

      const callFontPx = w < 460 ? 8.8 : 10.6
      ctx.font = `700 ${callFontPx}px ${MONO_FONT}`
      const laneW = Math.max(120, w - beamRightPx - 6)
      const maxChipW = Math.max(130, laneW - 16)

      type MovingChip = {
        chipX: number
        boxW: number
        txt: string
        tw: number
        isAct: boolean
      }
      const laneChips: MovingChip[][] = CALM_LANES.map((lane, laneIdx) => {
        const slotGap = Math.max(laneW + 44, 330)
        const scrollDist = (t - 2.0) * lane.speed + lane.initialOffset * slotGap
        const minSlot = Math.floor((scrollDist - (laneW + 40)) / slotGap)
        const maxSlot = Math.ceil((scrollDist + 320) / slotGap)
        const isAct = laneIdx === activeIdx
        const visible: MovingChip[] = []

        for (let slot = minSlot; slot <= maxSlot; slot++) {
          const itemIdx = ((slot % lane.items.length) + lane.items.length) % lane.items.length
          const rawTxt = lane.items[itemIdx]
          const txt = (isAct ? '▸ ' : '') + rawTxt
          const tw = Math.min(maxChipW, ctx.measureText(txt).width)
          const boxW = tw + 8
          const chipX = beamRightPx + (scrollDist - slot * slotGap) - boxW
          if (chipX + boxW >= beamRightPx - 20 && chipX <= w + 20) {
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
      ctx.rect(beamRightPx, 24, Math.max(0, w - beamRightPx - 8), h - 46)
      ctx.clip()
      ctx.textAlign = 'left'
      setHeroFont(ctx, `700 ${callFontPx}px ${MONO_FONT}`)
      CALM_LANES.forEach((lane, laneIdx) => {
        const cy = 34 + laneRows[laneIdx] * cellH
        const col = pal[lane.tone]
        for (const chip of laneChips[laneIdx]) {
          const rightEdge = chip.chipX + chip.boxW
          const fadeIn = Math.max(0, Math.min(1, (chip.chipX - beamRightPx + 14) / 24))
          const fadeOut = Math.max(0, Math.min(1, (w - 16 - rightEdge) / 48))
          const alpha = Math.min(fadeIn, fadeOut)
          if (alpha <= 0.02 || rightEdge > w - 8) continue
          ctx.globalAlpha = alpha
          ctx.fillStyle = pal.bg
          ctx.fillRect(chip.chipX - 2, cy - 11, chip.boxW + 4, 22)
          if (chip.isAct) {
            ctx.strokeStyle = col
            ctx.lineWidth = 1.2
            ctx.strokeRect(chip.chipX - 2, cy - 11, chip.boxW + 4, 22)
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

      // Hide tiny hero-to-ticker bridge arrows when stacked on compact viewports so they never cross artwork
      if (sR.width < 960) return

      const redColor = isDark ? '#F87171' : '#DC2626'
      const greenColor = isDark ? '#34D399' : '#047857'
      const ctasBottom = ctasEl.getBoundingClientRect().bottom - sR.top
      const minStartY = ctasBottom + 8

      const items = [
        {
          tx: metaEl.getBoundingClientRect().left - sR.left + metaEl.getBoundingClientRect().width / 2,
          ty: metaEl.getBoundingClientRect().top - sR.top - 6,
          wobbleX: -5,
          span: 48,
          color: redColor,
        },
        {
          tx: badgeEl.getBoundingClientRect().left - sR.left + badgeEl.getBoundingClientRect().width / 2,
          ty: badgeEl.getBoundingClientRect().top - sR.top - 6,
          wobbleX: 6,
          span: 54,
          color: greenColor,
        },
      ]

      for (const it of items) {
        const sy = Math.max(minStartY, it.ty - it.span)
        if (it.ty - sy < 14) continue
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
    const flowNodeLitState = flowNodes.map((_, idx) => idx === 0)
    const flowNodeHitCoords: Record<number, { x: number; y: number }> = {}
    let flowPathMeta: Array<{
      fg: SVGPathElement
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
        const nowLit = idx === 0 ? true : progress >= th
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
      flowTargetProgress = reducedMotion
        ? 1
        : Math.max(0, Math.min(1, (vh * 0.52 - rect.top) / Math.max(1, rect.height - vh * 0.02)))
      if (reducedMotion) {
        flowCurrentProgress = 1
        renderFlowProgress(1)
      }
    }

    const buildFlowSvg = () => {
      if (!flowWrap || !flowSvg || flowNodes.length < 9) return
      const base = flowWrap.getBoundingClientRect()
      if (base.width <= 0 || base.height <= 0) return
      flowSvg.setAttribute('viewBox', `0 0 ${base.width} ${base.height}`)
      flowSvg.innerHTML = ''
      flowPathMeta = []

      flowNodes.forEach((n, idx) => {
        flowNodeHitCoords[idx] = centerTop(n, base)
      })

      for (const lk of FLOW_LINKS) {
        const d = orthoPath(centerBottom(flowNodes[lk.from], base), centerTop(flowNodes[lk.to], base))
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

        const dot = document.createElementNS(SVG_NS, 'circle')
        dot.setAttribute('r', '4.8')
        dot.setAttribute('class', 'lp-flow-frontier-dot')
        dot.style.opacity = '0'
        flowSvg.appendChild(dot)

        flowPathMeta.push({ fg, dot, len, s: lk.s, e: lk.e, pow: lk.pow })
      }

      if (base.width > 980) {
        const rootR = flowNodes[0].getBoundingClientRect()
        const b3R = flowNodes[3].getBoundingClientRect()
        const endR = flowNodes[8].getBoundingClientRect()
        const marginX = Math.min(base.width - 10, Math.max(endR.right, b3R.right) - base.left + 20)
        const loopD = `M ${(endR.right - base.left).toFixed(1)} ${(endR.top - base.top + endR.height / 2).toFixed(1)} L ${marginX.toFixed(1)} ${(endR.top - base.top + endR.height / 2).toFixed(1)} L ${marginX.toFixed(1)} ${(rootR.top - base.top + rootR.height / 2).toFixed(1)} L ${(rootR.right - base.left).toFixed(1)} ${(rootR.top - base.top + rootR.height / 2).toFixed(1)}`
        const loopPath = document.createElementNS(SVG_NS, 'path')
        loopPath.setAttribute('d', loopD)
        loopPath.setAttribute('class', 'lp-flow-bg-path lp-flow-dash')
        loopPath.setAttribute('stroke', '#046C3A')
        flowSvg.appendChild(loopPath)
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

    const shouldRunLoop = () => !reducedMotion && pageVisible && (heroInView || flowInView)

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
        const maxStep = (diff > 0 ? 0.16 : 0.38) * dt
        const easeStep = diff * Math.min(1, dt * 3.2)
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

        <section className="lp-hero-textured px-4 pb-11 pt-10 sm:px-8 sm:pb-16 sm:pt-16">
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

              <p className="mt-4 max-w-[500px] text-[15px] leading-relaxed text-muted-foreground sm:text-[17px]">
                A ~20 KB gzip Flight-Recorder widget feeds MRR-weighted Signals straight into your coding agent via 36 Remote MCP tools. $0 Free or $19/mo flat ($15/mo annual).
              </p>

              <div ref={heroCtasRef} className="mt-7 flex flex-wrap items-center gap-4">
                <Link href={authHref} className="lp-btn-3d lp-btn-primary">
                  Start Free &rarr;
                </Link>
                <Link href="#install" className="lp-btn-3d">
                  Connect MCP
                </Link>
              </div>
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
        <section id="termTicker" className="lp-term-ticker relative z-[2] px-4 py-4 sm:px-8 sm:py-5">
          <button
            type="button"
            title="Click to view next outcome"
            onClick={advanceTicker}
            className="mx-auto flex w-full max-w-[1180px] cursor-pointer flex-wrap items-baseline justify-start gap-x-3 gap-y-2 text-left font-mono text-[12.5px] leading-snug text-foreground sm:text-[13px]"
          >
            <span className="inline-flex min-w-0 max-w-full items-start gap-2">
              <span
                className="lp-term-live-dot mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#047843]"
                aria-hidden="true"
              />
              <span className="shrink-0 font-bold text-[#9E2449] dark:text-[#F79BB2]">$</span>
              <span className="inline-grid min-w-0 items-baseline justify-items-start">
                <span className="pointer-events-none invisible col-start-1 row-start-1 font-semibold" aria-hidden="true">
                  {activeTicker.text}
                </span>
                <span
                  ref={termMsgRef}
                  data-target-text={activeTicker.text}
                  className="col-start-1 row-start-1 font-semibold tracking-[-0.01em] text-foreground"
                >
                  {activeTicker.text}
                </span>
              </span>
              <span
                className="lp-term-cursor mt-[3px] inline-block h-[13px] w-[7px] shrink-0 bg-[#9E2449] dark:bg-[#F79BB2]"
                aria-hidden="true"
              />
            </span>
            <span className="shrink-0 font-bold text-muted-foreground" aria-hidden="true">
              &rarr;
            </span>
            <span
              ref={termMetaRef}
              id="termMeta"
              className="whitespace-nowrap font-sans text-[14px] font-bold tracking-[-0.015em] text-[#B91C1C] dark:text-[#F87171]"
            >
              {activeTicker.meta}
            </span>
            <span className="shrink-0 font-bold text-muted-foreground" aria-hidden="true">
              &rarr;
            </span>
            <span
              ref={termBadgeRef}
              id="termBadge"
              className="whitespace-nowrap font-sans text-[14px] font-bold tracking-[-0.015em] text-[#046C3A] dark:text-[#34D399]"
            >
              {activeTicker.badge}
            </span>
            <span className="select-none text-[11px] text-muted-foreground md:ml-auto" aria-hidden="true">
              [{tickerIdx + 1}/{TICKER_ITEMS.length}]
            </span>
          </button>
        </section>
      </div>

      {/* SIGNATURE FLAMINGO PINK VELOCITY-CLAMPED SCROLL FLOWCHART */}
      <section id="scroll-flowchart" className="v3-flamingo-desktop lp-flow-sec">
        <div ref={flowWrapRef} id="flowCanvasWrap" className="relative mx-auto max-w-[1060px]">
          <div className="lp-flow-mobile-spine" aria-hidden="true">
            <div ref={flowMobileFillRef} className="lp-flow-mobile-spine-fill" />
          </div>

          <svg
            ref={flowSvgRef}
            id="flowSvg"
            aria-hidden="true"
            className="lp-flow-svg pointer-events-none absolute inset-0 z-[1] h-full w-full overflow-visible"
          />

          {/* Stage 1: Root Trigger (Normal / Lit by Default) */}
          <div className="lp-flow-stage-row lp-flow-row-center">
            <div className="lp-flow-sketch-note pos-left is-visible" data-for-threshold="0" aria-hidden="true">
              <span>
                ~20 KB gzipped
                <br />
                2 lines, zero bloat
              </span>
              <svg width="58" height="28" viewBox="0 0 46 22" fill="none">
                <path d="M2 14 C14 7, 29 10, 42 12" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M36 7 L43 12 L36 16" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            <article className="lp-fnode accent-pink is-lit" data-threshold="0" data-exit="0.06">
              <div className="relative z-[1] mb-2.5 flex items-center justify-between gap-2">
                <span className="text-[14.5px] font-bold tracking-[-0.02em]">User clicks widget or Capture Link</span>
                <span className="lp-fnode-dot" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`┌─ app.yoursite.com/billing ────────┐
│  Export failed again...           │
│  [ ? Report ]  or  /report/link   │
└───────────────────────────────────┘`}</pre>
            </article>

            <div className="lp-flow-sketch-note pos-right is-visible" data-for-threshold="0" aria-hidden="true">
              <svg width="58" height="28" viewBox="0 0 46 22" fill="none">
                <path d="M44 13 C31 7, 17 11, 4 12" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M10 7 L3 12 L10 16" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>
                no SDK bloat,
                <br />
                zero 45-min setup calls
              </span>
            </div>
          </div>

          {/* Stage 2: 3-Way Branch Out */}
          <div className="lp-flow-stage-row lp-flow-row-3">
            <div className="lp-flow-sketch-note pos-top-left" data-for-threshold="0.19" aria-hidden="true">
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

            <article className="lp-fnode accent-blue" data-threshold="0.19" data-exit="0.28">
              <div className="relative z-[1] mb-2.5 flex items-center justify-between gap-2">
                <span className="text-[14.5px] font-bold tracking-[-0.02em]">Flight Recorder + PII Blur</span>
                <span className="lp-fnode-dot" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`├─ console.err  rows.map
├─ POST /export -> 504
└─ screenshot   PII blurred`}</pre>
            </article>

            <article className="lp-fnode accent-pink" data-threshold="0.22" data-exit="0.31">
              <div className="relative z-[1] mb-2.5 flex items-center justify-between gap-2">
                <span className="text-[14.5px] font-bold tracking-[-0.02em]">Revenue Signals + Auto-MRR</span>
                <span className="lp-fnode-dot" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`#1 SSO Login    [██████] $11.2k
#2 CSV Timeout  [████░░]  $6.8k
#3 Hook Retry   [██░░░░]  $2.9k`}</pre>
            </article>

            <article className="lp-fnode accent-teal" data-threshold="0.25" data-exit="0.34">
              <div className="relative z-[1] mb-2.5 flex items-center justify-between gap-2">
                <span className="text-[14.5px] font-bold tracking-[-0.02em]">Public Board + JWT SSO</span>
                <span className="lp-fnode-dot" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`┌─ Similar + JWT SSO ───┐
│ +1 Me too (14 votes)  │
│ 1-click Canny import  │
└───────────────────────┘`}</pre>
            </article>

            <div className="lp-flow-sketch-note pos-top-right" data-for-threshold="0.25" aria-hidden="true">
              <span>
                unlimited voters free
                <br />
                flat pricing, zero per-voter fees
              </span>
              <svg width="44" height="34" viewBox="0 0 34 28" fill="none">
                <path d="M28 2 C26 12, 18 18, 8 24" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M14 24 L7 25 L10 18" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>

          {/* Stage 3: Central MCP Hub */}
          <div className="lp-flow-stage-row lp-flow-row-center">
            <div className="lp-flow-sketch-note pos-left" data-for-threshold="0.44" aria-hidden="true">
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

            <article className="lp-fnode lp-fnode-hub accent-purple" data-threshold="0.44" data-exit="0.56">
              <div className="relative z-[1] mb-2.5 flex items-center justify-between gap-2">
                <span className="text-[14.5px] font-bold tracking-[-0.02em] text-white">Remote MCP Hub (OAuth 2.1)</span>
                <span className="lp-fnode-dot" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`POST https://app.feedbacks.dev/api/mcp
OAuth 2.1 · scoped keys · 36 tools · fix specs`}</pre>
            </article>

            <div className="lp-flow-sketch-note pos-right" data-for-threshold="0.44" aria-hidden="true">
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

          {/* Stage 4: Re-Branch to Workflows */}
          <div className="lp-flow-stage-row lp-flow-row-3">
            <article className="lp-fnode accent-purple" data-threshold="0.69" data-exit="0.77">
              <div className="relative z-[1] mb-2.5 flex items-center justify-between gap-2">
                <span className="text-[14.5px] font-bold tracking-[-0.02em]">Claude Code, ChatGPT, Antigravity &amp; Cursor</span>
                <span className="lp-fnode-dot" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`- return rows.join("\\n")
+ return streamChunks(500)
// fix spec applied`}</pre>
            </article>

            <article className="lp-fnode accent-blue" data-threshold="0.72" data-exit="0.80">
              <div className="relative z-[1] mb-2.5 flex items-center justify-between gap-2">
                <span className="text-[14.5px] font-bold tracking-[-0.02em]">GitHub, Linear &amp; Jira Sync</span>
                <span className="lp-fnode-dot" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`[ENG-419] Export Timeout
status:   In Progress
sync:     auto-ship webhook`}</pre>
            </article>

            <article className="lp-fnode accent-teal" data-threshold="0.75" data-exit="0.83">
              <div className="relative z-[1] mb-2.5 flex items-center justify-between gap-2">
                <span className="text-[14.5px] font-bold tracking-[-0.02em]">Slack /feedbacks &amp; Support Bots</span>
                <span className="lp-fnode-dot" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`/feedbacks · #triage alert
Acme ($2.4k/mo) hit 504
link: /feedback/fb_91a`}</pre>
            </article>
          </div>

          {/* Stage 5: Final Convergence Closed Loop */}
          <div className="lp-flow-stage-row lp-flow-row-center">
            <div className="lp-flow-sketch-note pos-left" data-for-threshold="0.91" aria-hidden="true">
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

            <article className="lp-fnode accent-green" data-threshold="0.91" data-exit="1.01">
              <div className="relative z-[1] mb-2.5 flex items-center justify-between gap-2">
                <span className="text-[14.5px] font-bold tracking-[-0.02em]">Shipped &amp; Notified</span>
                <span className="lp-fnode-dot" />
              </div>
              <pre className="lp-fnode-ascii relative z-[1]">{`┌─ WHAT'S NEW · v2.4.1 PUBLISHED ───┐
│ Large CSV exports fixed.          │
│ 14 affected users notified live.  │
└───────────────────────────────────┘`}</pre>
            </article>

            <div className="lp-flow-sketch-note pos-right" data-for-threshold="0.91" aria-hidden="true">
              <svg width="58" height="28" viewBox="0 0 46 22" fill="none">
                <path d="M44 13 C30 8, 17 13, 4 12" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M10 7 L3 12 L10 16" stroke="#1A1A1A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>
                $19/mo flat forever
                <br />
                no per-voter tax
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ADDITIVE INTERACTIVE 10-SECOND FLIGHT-RECORDER SANDBOX */}
      <section id="demo" className="border-b-[1.5px] border-border bg-background px-4 py-14 sm:px-8 sm:py-20">
        <div className="mx-auto grid max-w-[1080px] grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-10">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#9E2449] dark:text-[#F79BB2]">
              Interactive Walkthrough
            </p>
            <h2 className="mt-2 font-display text-[clamp(1.85rem,3.6vw,2.75rem)] font-bold leading-[1.03] tracking-[-0.04em] text-foreground">
              Click through the loop in 10 seconds.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              Trigger a mock HTTP 504 export failure, inspect what our Flight-Recorder attaches automatically, and copy the exact Remote MCP Fix Packet your coding agent reads.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href={authHref} className="lp-btn-3d lp-btn-sm lp-btn-primary">
                Try on your app &rarr;
              </Link>
              <Link href="/boards" className="lp-btn-3d lp-btn-sm">
                See live boards
              </Link>
            </div>
          </div>

          <div className="min-w-0 border-[1.5px] border-border bg-card shadow-[0_18px_46px_-18px_rgba(26,26,26,0.22)] dark:shadow-[0_22px_52px_-16px_rgba(0,0,0,0.72)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-border bg-[#F2F2EC] px-3.5 py-2.5 dark:bg-surface-soft">
              <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-foreground">
                Live 10-Second Sandbox
              </span>
              <div className="flex items-center gap-1.5 font-mono text-[10px]">
                <button
                  type="button"
                  onClick={() => setSandboxStep(0)}
                  className={`border px-2 py-0.5 font-bold transition-colors ${sandboxStep === 0 ? 'border-border bg-foreground text-background' : 'border-border/50 text-muted-foreground hover:text-foreground'}`}
                >
                  1. Trigger Bug
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxStep(1)}
                  className={`border px-2 py-0.5 font-bold transition-colors ${sandboxStep === 1 ? 'border-[#9E2449] bg-[#9E2449] text-white' : 'border-border/50 text-muted-foreground hover:text-foreground'}`}
                >
                  2. Capture
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxStep(2)}
                  className={`border px-2 py-0.5 font-bold transition-colors ${sandboxStep === 2 ? 'border-[#047843] bg-[#047843] text-white' : 'border-border/50 text-muted-foreground hover:text-foreground'}`}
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
                      <div>
                        <p className="font-mono text-[10px] uppercase text-muted-foreground">app.acme.io/billing/reports</p>
                        <p className="text-sm font-bold text-foreground">Q4 Revenue Export</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSandboxStep(1)}
                        className="border-[1.5px] border-[#DC2626] bg-[#DC2626] px-3 py-1.5 font-mono text-[11px] font-bold text-white transition-opacity hover:opacity-90"
                      >
                        Simulate 504 Bug &rarr;
                      </button>
                    </div>
                    <div className="mt-3 space-y-1.5 font-mono text-[11px] text-muted-foreground">
                      <div className="flex justify-between"><span>Enterprise Accounts</span><span>142 rows</span></div>
                      <div className="flex justify-between"><span>Current Customer</span><span className="font-semibold text-foreground">Acme Corp ($2,400/mo)</span></div>
                    </div>
                  </div>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Click &ldquo;Simulate 504 Bug&rdquo; to watch the Flight-Recorder capture the error, network trace, and MRR automatically.
                  </p>
                </div>
              )}

              {sandboxStep === 1 && (
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3 border border-[#DC2626]/40 bg-[#DC2626]/8 px-3 py-2 font-mono text-[11px] text-[#991B1B] dark:text-[#FCA5A5]">
                    <span>POST /api/export failed with HTTP 504 (30.1s)</span>
                    <span className="shrink-0 font-bold">AUTO-CAPTURED</span>
                  </div>

                  <div className="border border-border bg-background p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-foreground">Feedbacks Widget · Flight-Recorder Tray</p>
                      <span className="border border-[#047843]/40 bg-[#03A658]/10 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#046C3A] dark:text-emerald-300">
                        JWT VERIFIED
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      &ldquo;Export CSV froze again and never downloaded the report.&rdquo;
                    </p>
                    <div className="mt-3 grid gap-1.5 border-t border-border/60 pt-2.5 font-mono text-[10.5px]">
                      <div className="flex justify-between gap-2">
                        <span className="text-[#B45309] dark:text-amber-300">console.error</span>
                        <span className="truncate text-foreground">TypeError: rows.map is not a function</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#DC2626] dark:text-rose-400">network.504</span>
                        <span className="truncate text-foreground">POST /api/export · 30.1s</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-lapis">breadcrumbs</span>
                        <span className="truncate text-foreground">/billing &rarr; click: Export CSV (3)</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#047843] dark:text-emerald-400">customer.mrr</span>
                        <span className="truncate font-bold text-foreground">Acme Corp · $2,400/mo</span>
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
                        <span className="border border-border px-2 py-0.5">14 Voters Queued</span>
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
