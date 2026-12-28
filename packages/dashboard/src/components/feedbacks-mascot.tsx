'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'

export type MascotMood =
  | 'idle'
  | 'hello'
  | 'happy'
  | 'thinking'
  | 'loading'
  | 'loading-ring'
  | 'wow'
  | 'wink'
  | 'success'
  | 'umbrella'
  | 'host'
  | 'librarian'
  | 'mechanic'
  | 'navigator'
  | 'gift'
  | 'billing'
  | 'typing'
  | 'radar'
  | 'megaphone'

const INTERACTIVE_CYCLE: MascotMood[] = [
  'idle',
  'hello',
  'wink',
  'happy',
  'thinking',
  'typing',
  'radar',
  'megaphone',
  'umbrella',
  'loading',
  'wow',
  'success',
]

// Exact feedbacks.dev brand palette
const PINK = '#F386A1'
const PINK_LIGHT = '#FAB2C4'
const PINK_DEEP = '#D95B7A'
const BODY_DARK = '#1C1D20'
const BODY_SHADOW = '#0D0E10'
const BODY_HIGHLIGHT = '#28292E'
const LAPIS = '#346BCB'
const LAPIS_LIGHT = '#83A4DD'
const SAGE = '#03AA5C'
const TOPAZ = '#F2CA2C'
const PAPER = '#F8F8F2'

type SquashLevel = -2 | -1 | 0 | 1 | 2
type FacePose = 'logo' | 'morph1' | 'morph2' | 'face'

type ScanRow = { y: number; x: number; w: number }
type BodyGeometry = { outer: ScanRow[]; inner: ScanRow[]; topY: number; bottomY: number }

/**
 * Generates crisp integer-pixel circular / squashed-elliptical scanlines anchored
 * to the ground line (y = 31) so squash-and-stretch preserves volume and weight.
 */
function buildPixelCircle(rx: number, ry: number, bottomY = 31): BodyGeometry {
  const cx = 16
  const cy = bottomY - ry
  const outer: ScanRow[] = []
  const inner: ScanRow[] = []
  const minY = Math.floor(cy - ry)
  const maxY = Math.ceil(cy + ry)

  for (let y = minY; y < maxY; y++) {
    const dy = y + 0.5 - cy
    const ny = dy / ry
    if (ny * ny > 1) continue
    const halfOuter = Math.round(rx * Math.sqrt(Math.max(0, 1 - ny * ny)))
    if (halfOuter > 0) {
      outer.push({ y, x: cx - halfOuter, w: halfOuter * 2 })
    }

    const innerRy = Math.max(2, ry - 2)
    const innerRx = Math.max(2, rx - 2)
    const iny = dy / innerRy
    if (iny * iny <= 1) {
      const halfInner = Math.round(innerRx * Math.sqrt(Math.max(0, 1 - iny * iny)))
      if (halfInner > 0) {
        inner.push({ y, x: cx - halfInner, w: halfInner * 2 })
      }
    }
  }

  return {
    outer,
    inner,
    topY: outer[0]?.y ?? 1,
    bottomY,
  }
}

const BODY_SHAPES: Record<SquashLevel, BodyGeometry> = {
  [-2]: buildPixelCircle(13, 17, 31), // Peak jump stretch
  [-1]: buildPixelCircle(14, 16, 31), // Liftoff / rebound stretch
  [0]: buildPixelCircle(15, 15, 31),  // Exact circular logo mark
  [1]: buildPixelCircle(16, 13.5, 31), // Soft anticipation / settle
  [2]: buildPixelCircle(17, 12, 31),  // Deep squash / landing impact
}

type FrameState = {
  // Logo-to-face transition state:
  // 'logo'   = [=====] • • horizontal logo mark
  // 'morph1' / 'morph2' = bar gliding down to mouth, 2 dots gliding up to eyes
  // 'face'   = •   • eyes above, [====] bar mouth below (strictly the 3 logo shapes)
  pose?: FacePose
  // Body motion & squash-stretch
  bx?: number
  by?: number
  sq?: SquashLevel
  // Whole-face offset (eyes + bar-mouth move together for glances & follow-through)
  fx?: number
  fy?: number
  // Bar modulation (STILL strictly 1 pill bar)
  barW?: number
  barH?: number
  barDx?: number
  barDy?: number
  barTilt?: -1 | 0 | 1
  barCurve?: -1 | 0 | 1
  barColor?: string
  // Dot 1 & Dot 2 modulation (STILL strictly 2 dots)
  d1Dx?: number
  d1Dy?: number
  d1H?: 1 | 2 | 4 | 5
  d1Color?: string
  d2Dx?: number
  d2Dy?: number
  d2H?: 1 | 2 | 4 | 5
  d2Color?: string
  // Orbital loading phase (0..11): bends bar + 2 dots around circular inner track
  orbit?: number
  // Detached floating pixel hands [x, y]
  hL?: [number, number] | null
  hR?: [number, number] | null
  // Prop & FX phase index
  fxStep?: number
  // Flash accents (sparkles, shock ticks, etc.)
  burst?: 'sparkle1' | 'sparkle2' | 'sparkle3' | 'shock' | 'lock' | null
}

type KeyframeStep = readonly [ticks: number, state: FrameState]

type SceneDefinition = {
  steps: readonly KeyframeStep[]
  still: FrameState
  hasProps?: boolean
  propKind?:
    | 'thinking'
    | 'umbrella'
    | 'typing'
    | 'radar'
    | 'megaphone'
    | 'mechanic'
    | 'host'
    | 'librarian'
    | 'navigator'
    | 'gift'
    | 'billing'
    | 'none'
}

const FPS = 12

// Helper transition steps: exact logo -> bar glides down to mouth & dots rise to eyes, and back
function morphIn(extra?: Partial<FrameState>): KeyframeStep[] {
  return [
    [1, { ...extra, pose: 'morph1' }],
    [1, { ...extra, pose: 'morph2' }],
  ]
}

function morphOut(extra?: Partial<FrameState>): KeyframeStep[] {
  return [
    [1, { ...extra, pose: 'morph2' }],
    [1, { ...extra, pose: 'morph1' }],
  ]
}

const SCENES: Record<MascotMood, SceneDefinition> = {
  // Exact logo -> bar glides down to mouth & dots rise to eyes -> blink & glance -> return to logo
  idle: {
    still: { pose: 'logo' },
    steps: [
      [14, { pose: 'logo' }],
      [1, { pose: 'logo', sq: 1 }],
      ...morphIn(),
      [6, { pose: 'face' }],
      [2, { pose: 'face', d1H: 1, d2H: 1, barH: 3 }],
      [6, { pose: 'face', fx: 2 }],
      [6, { pose: 'face', fx: -2 }],
      [4, { pose: 'face', barCurve: 1 }],
      [2, { pose: 'face', d1H: 1, d2H: 1 }],
      ...morphOut(),
      [2, { pose: 'logo', sq: 1 }],
      [10, { pose: 'logo' }],
    ],
  },

  // Logo -> immediate anticipation -> hop while bar drops to smiling mouth -> 3-beat wave -> morph back to logo -> rest
  hello: {
    hasProps: true,
    still: { pose: 'face', barCurve: 1, hR: [35, 11] },
    steps: [
      [2, { pose: 'logo', hR: [35, 19] }],
      [2, { pose: 'logo', sq: 1, hR: [35, 21] }],
      [1, { pose: 'morph1', by: -2, sq: -1, hR: [36, 13] }],
      [1, { pose: 'morph2', by: -4, sq: -1, hR: [37, 9] }],
      [3, { pose: 'face', by: -4, sq: -1, barCurve: 1, hR: [37, 8] }],
      [2, { pose: 'face', by: 0, sq: 2, fy: 1, barCurve: 1, hR: [35, 13] }],
      [2, { pose: 'face', by: 0, sq: -1, barCurve: 1, hR: [36, 9] }],
      // 3 crisp wave beats with friendly blinks
      [2, { pose: 'face', barCurve: 1, fx: 1, hR: [38, 8] }],
      [2, { pose: 'face', barCurve: 1, fx: 1, hR: [34, 10] }],
      [2, { pose: 'face', barCurve: 1, fx: 1, d1H: 1, d2H: 1, hR: [38, 8] }],
      [2, { pose: 'face', barCurve: 1, fx: 1, hR: [34, 10] }],
      [2, { pose: 'face', barCurve: 1, fx: 0, hR: [37, 9] }],
      ...morphOut({ hR: [35, 16] }),
      [2, { pose: 'logo', sq: 1, hR: [35, 19] }],
      [10, { pose: 'logo', hR: [35, 19] }],
    ],
  },

  // Logo -> morph to smiling face -> joyful double-bounce with sparkles -> morph back to logo -> rest
  happy: {
    hasProps: true,
    still: { pose: 'face', by: -2, barCurve: 1, burst: 'sparkle1' },
    steps: [
      [2, { pose: 'logo' }],
      [2, { pose: 'logo', sq: 1 }],
      ...morphIn({ by: -1 }),
      [3, { pose: 'face', by: -4, sq: -1, barCurve: 1, d1Dy: -1, burst: 'sparkle1' }],
      [2, { pose: 'face', by: 0, sq: 2, fy: 1, barCurve: 1, barW: 13 }],
      [2, { pose: 'face', by: -4, sq: -2, barCurve: 1, d2Dy: -1, burst: 'sparkle2' }],
      [3, { pose: 'face', by: -5, sq: -1, barCurve: 1, d1Dy: -1, d2Dy: -1, burst: 'sparkle3' }],
      [2, { pose: 'face', by: 0, sq: 2, fy: 1, barCurve: 1 }],
      [2, { pose: 'face', by: 0, sq: -1, barCurve: 1 }],
      [2, { pose: 'face', barCurve: 1, d1H: 1, d2H: 1 }],
      ...morphOut(),
      [2, { pose: 'logo', sq: 1 }],
      [10, { pose: 'logo' }],
    ],
  },

  // Logo -> immediate morph to face -> cheeky right-dot wink + tilted smile bar -> pop open -> morph back to logo -> rest
  wink: {
    still: { pose: 'face', bx: 1, barTilt: 1, barCurve: 1, d2H: 1 },
    steps: [
      [2, { pose: 'logo' }],
      ...morphIn(),
      [3, { pose: 'face', fx: 1 }],
      [2, { pose: 'face', bx: 1, sq: 1, fx: 1 }],
      [8, { pose: 'face', bx: 1, barTilt: 1, barCurve: 1, d2H: 1, d1Color: PINK_LIGHT }],
      [2, { pose: 'face', bx: 0, sq: -1, d2H: 5, d2Color: PINK_LIGHT, barCurve: 1 }],
      [3, { pose: 'face' }],
      ...morphOut(),
      [2, { pose: 'logo', sq: 1 }],
      [10, { pose: 'logo' }],
    ],
  },

  // Logo -> morph to face -> eyes shift up-right & mouth bar tilts + pixel '?' -> morph back to logo -> rest
  thinking: {
    hasProps: true,
    propKind: 'thinking',
    still: { pose: 'face', bx: -1, fx: 2, fy: -1, barW: 9, barTilt: -1, fxStep: 2 },
    steps: [
      [2, { pose: 'logo', fxStep: 0 }],
      ...morphIn({ bx: -1, fxStep: 1 }),
      [5, { pose: 'face', bx: -1, fx: 2, fy: -1, barW: 9, barTilt: -1, fxStep: 2 }],
      [5, { pose: 'face', bx: -1, fx: 2, fy: -1, barW: 8, barTilt: -1, d1Dy: -1, fxStep: 3 }],
      [5, { pose: 'face', bx: -1, fx: 2, fy: -1, barW: 9, barTilt: -1, d2Dy: -1, fxStep: 2 }],
      [2, { pose: 'face', bx: -1, fx: 2, fy: -1, barW: 9, d1H: 1, d2H: 1, fxStep: 2 }],
      [3, { pose: 'face', bx: 0, fx: 0, barW: 11, fxStep: 1 }],
      ...morphOut({ fxStep: 0 }),
      [10, { pose: 'logo', fxStep: 0 }],
    ],
  },

  // Crisp 12-frame pixel orbital chase (bar arc + 2 chasing dots)
  loading: {
    still: { orbit: 2 },
    steps: [
      [1, { orbit: 0 }],
      [1, { orbit: 1 }],
      [1, { orbit: 2 }],
      [1, { orbit: 3, sq: 1 }],
      [1, { orbit: 4 }],
      [1, { orbit: 5 }],
      [1, { orbit: 6 }],
      [1, { orbit: 7 }],
      [1, { orbit: 8 }],
      [1, { orbit: 9, sq: -1 }],
      [1, { orbit: 10 }],
      [1, { orbit: 11 }],
    ],
  },

  'loading-ring': {
    still: { orbit: 5 },
    steps: [
      [1, { orbit: 0 }],
      [1, { orbit: 1 }],
      [1, { orbit: 2 }],
      [1, { orbit: 3 }],
      [1, { orbit: 4 }],
      [1, { orbit: 5 }],
      [1, { orbit: 6 }],
      [1, { orbit: 7 }],
      [1, { orbit: 8 }],
      [1, { orbit: 9 }],
      [1, { orbit: 10 }],
      [1, { orbit: 11 }],
    ],
  },

  // Logo -> dip -> explosive jump morphing bar into short tall O-mouth + wide dot eyes -> land -> return to logo
  wow: {
    hasProps: true,
    still: { pose: 'face', by: -4, sq: -2, barW: 6, barH: 5, d1H: 5, d2H: 5, d1Color: PINK_LIGHT, d2Color: PINK_LIGHT, burst: 'shock' },
    steps: [
      [2, { pose: 'logo' }],
      [2, { pose: 'logo', sq: 1 }],
      [1, { pose: 'morph2', by: -3, sq: -1 }],
      [3, { pose: 'face', by: -6, sq: -2, barW: 6, barH: 5, d1H: 5, d2H: 5, d1Color: PINK_LIGHT, d2Color: PINK_LIGHT, burst: 'shock' }],
      [4, { pose: 'face', by: -5, sq: -1, barW: 6, barH: 5, d1H: 5, d2H: 5, d1Color: PINK_LIGHT, d2Color: PINK_LIGHT, burst: 'shock' }],
      [2, { pose: 'face', by: 0, sq: 2, fy: 1, barW: 12, barH: 3 }],
      [2, { pose: 'face', by: 0, sq: -1 }],
      [2, { pose: 'face', d1H: 1, d2H: 1 }],
      ...morphOut(),
      [10, { pose: 'logo' }],
    ],
  },

  // Logo -> deep squash -> huge victory jump into smiling face + cheering hands + sparkles -> return to logo
  success: {
    hasProps: true,
    still: { pose: 'face', by: -5, sq: -1, barCurve: 1, d1Color: PINK_LIGHT, d2Color: PINK_LIGHT, hL: [-5, 6], hR: [36, 6], burst: 'sparkle2' },
    steps: [
      [2, { pose: 'logo', hL: [-4, 19], hR: [35, 19] }],
      [2, { pose: 'logo', sq: 2, hL: [-5, 22], hR: [36, 22] }],
      [1, { pose: 'morph1', by: -3, sq: -1, hL: [-5, 11], hR: [36, 11] }],
      [1, { pose: 'morph2', by: -5, sq: -2, hL: [-5, 7], hR: [36, 7], burst: 'sparkle1' }],
      [3, { pose: 'face', by: -7, sq: -2, barCurve: 1, d1Dy: -1, d2Dy: -1, d1Color: PINK_LIGHT, d2Color: PINK_LIGHT, hL: [-5, 4], hR: [36, 4], burst: 'sparkle2' }],
      [3, { pose: 'face', by: -6, sq: -1, barCurve: 1, d1Color: SAGE, d2Color: TOPAZ, hL: [-4, 5], hR: [35, 5], burst: 'sparkle3' }],
      [2, { pose: 'face', by: 0, sq: 2, fy: 1, barCurve: 1, barW: 13, hL: [-5, 15], hR: [36, 15] }],
      [2, { pose: 'face', by: -3, sq: -1, barCurve: 1, hL: [-5, 9], hR: [36, 9], burst: 'sparkle1' }],
      [2, { pose: 'face', by: 0, sq: 1, barCurve: 1, hL: [-4, 16], hR: [35, 16] }],
      [2, { pose: 'face', barCurve: 1, d1H: 1, d2H: 1, hL: [-4, 18], hR: [35, 18] }],
      ...morphOut({ hL: [-4, 19], hR: [35, 19] }),
      [10, { pose: 'logo', hL: [-4, 19], hR: [35, 19] }],
    ],
  },

  // Continuous 12 FPS diagonal rain + canopy splashes; mascot wakes into cozy face, peeks up, returns to logo
  umbrella: {
    hasProps: true,
    propKind: 'umbrella',
    still: { pose: 'face', fy: -1, barCurve: 1, fxStep: 1 },
    steps: [
      [2, { pose: 'logo', fxStep: 0 }],
      ...morphIn({ fxStep: 1 }),
      [3, { pose: 'face', fy: -1, fx: 1, barCurve: 1, fxStep: 2 }],
      [3, { pose: 'face', fy: -1, fx: 1, sq: 1, barCurve: 1, fxStep: 3 }],
      [2, { pose: 'face', fy: -1, fx: 0, d1H: 1, d2H: 1, fxStep: 0 }],
      [3, { pose: 'face', fy: -1, fx: -1, barCurve: 1, fxStep: 1 }],
      [3, { pose: 'face', fy: -1, fx: 0, barCurve: 1, fxStep: 2 }],
      ...morphOut({ fxStep: 3 }),
      [4, { pose: 'logo', fxStep: 0 }],
      [4, { pose: 'logo', fxStep: 1 }],
    ],
  },

  // Logo -> morph to focused face -> hands tap glowing pixel keyboard -> Enter pop -> return to logo
  typing: {
    hasProps: true,
    propKind: 'typing',
    still: { pose: 'face', sq: 1, barW: 10, fxStep: 1 },
    steps: [
      [2, { pose: 'logo', fxStep: 2 }],
      ...morphIn({ fxStep: 0 }),
      [2, { pose: 'face', sq: 1, fx: -2, barW: 10, fxStep: 0 }],
      [2, { pose: 'face', sq: 1, fx: -1, barW: 9, fxStep: 1 }],
      [2, { pose: 'face', sq: 1, fx: 0, barW: 10, fxStep: 2 }],
      [2, { pose: 'face', sq: 1, fx: 1, barW: 9, fxStep: 3 }],
      [2, { pose: 'face', sq: 1, fx: 2, barW: 10, fxStep: 0 }],
      [2, { pose: 'face', sq: 1, fx: 2, d1H: 1, d2H: 1, fxStep: 1 }],
      [2, { pose: 'face', sq: 2, fy: 1, fx: 0, barW: 11, fxStep: 4 }],
      [3, { pose: 'face', by: -2, sq: -1, barCurve: 1, d1Color: SAGE, d2Color: SAGE, fxStep: 5, burst: 'lock' }],
      ...morphOut({ fxStep: 2 }),
      [8, { pose: 'logo', fxStep: 2 }],
    ],
  },

  // Logo -> morph to scanning face -> radar pulses sweep & lock green -> return to logo
  radar: {
    hasProps: true,
    propKind: 'radar',
    still: { pose: 'face', fx: 1, fxStep: 2 },
    steps: [
      [2, { pose: 'logo', fxStep: 0 }],
      ...morphIn({ fxStep: 1 }),
      [3, { pose: 'face', fx: -1, fxStep: 1 }],
      [3, { pose: 'face', fx: 0, fxStep: 2 }],
      [3, { pose: 'face', fx: 2, fxStep: 3 }],
      [2, { pose: 'face', fx: 2, d1H: 1, d2H: 1, fxStep: 0 }],
      [3, { pose: 'face', by: -2, sq: -1, fx: 2, barCurve: 1, d1Color: SAGE, d2Color: SAGE, fxStep: 4, burst: 'lock' }],
      [3, { pose: 'face', sq: 1, fx: 1, barCurve: 1, d1Color: SAGE, d2Color: SAGE, fxStep: 2 }],
      ...morphOut({ fxStep: 0 }),
      [8, { pose: 'logo', fxStep: 0 }],
    ],
  },

  // Logo -> morph to face -> lean back & thrust shout with megaphone + 3 sound waves -> return to logo
  megaphone: {
    hasProps: true,
    propKind: 'megaphone',
    still: { pose: 'face', bx: 1, barW: 13, barH: 5, fxStep: 2 },
    steps: [
      [2, { pose: 'logo', fxStep: 0 }],
      ...morphIn({ fxStep: 0 }),
      [2, { pose: 'face', bx: -1, sq: 1, barW: 8, fxStep: 0 }],
      [2, { pose: 'face', bx: 2, by: -1, sq: -1, barW: 13, barH: 5, fxStep: 1 }],
      [2, { pose: 'face', bx: 2, by: -1, sq: -1, barW: 14, barH: 5, d1Color: PINK_LIGHT, fxStep: 2 }],
      [3, { pose: 'face', bx: 2, by: 0, sq: 0, barW: 13, barH: 5, d2Color: PINK_LIGHT, fxStep: 3 }],
      [2, { pose: 'face', bx: 1, sq: 1, barCurve: 1, fxStep: 2 }],
      [2, { pose: 'face', bx: 0, d1H: 1, d2H: 1, fxStep: 0 }],
      ...morphOut({ fxStep: 0 }),
      [8, { pose: 'logo', fxStep: 0 }],
    ],
  },

  // Logo -> morph to focused face -> ratcheting pixel wrench + gold spark -> satisfied smile -> return to logo
  mechanic: {
    hasProps: true,
    propKind: 'mechanic',
    still: { pose: 'face', fx: 1, fxStep: 1 },
    steps: [
      [2, { pose: 'logo', fxStep: 0 }],
      ...morphIn({ fxStep: 0 }),
      [2, { pose: 'face', sq: 1, fx: 1, fxStep: 1 }],
      [3, { pose: 'face', fx: 2, barTilt: 1, fxStep: 2, burst: 'sparkle1' }],
      [2, { pose: 'face', fx: 2, fxStep: 1 }],
      [3, { pose: 'face', sq: 1, fx: 1, barTilt: 1, fxStep: 2, burst: 'sparkle2' }],
      [2, { pose: 'face', by: -2, sq: -1, barCurve: 1, fxStep: 0 }],
      [2, { pose: 'face', sq: 1, barCurve: 1, d1H: 1, d2H: 1, fxStep: 0 }],
      ...morphOut({ fxStep: 0 }),
      [8, { pose: 'logo', fxStep: 0 }],
    ],
  },

  // Logo -> morph to smiling face -> VIP badge glint sweep + wink -> return to logo
  host: {
    hasProps: true,
    propKind: 'host',
    still: { pose: 'face', barCurve: 1, fxStep: 1 },
    steps: [
      [2, { pose: 'logo', fxStep: 0 }],
      ...morphIn({ fxStep: 0 }),
      [2, { pose: 'face', by: -2, sq: -1, barCurve: 1, fxStep: 1 }],
      [2, { pose: 'face', by: 0, sq: 1, barCurve: 1, fxStep: 2 }],
      [2, { pose: 'face', barCurve: 1, fxStep: 3 }],
      [5, { pose: 'face', barCurve: 1, d2H: 1, barTilt: 1, fxStep: 0 }],
      [2, { pose: 'face', barCurve: 1, fxStep: 0 }],
      ...morphOut({ fxStep: 0 }),
      [8, { pose: 'logo', fxStep: 0 }],
    ],
  },

  // Logo -> morph to reading face -> eyes scan across open pixel book + page flip -> return to logo
  librarian: {
    hasProps: true,
    propKind: 'librarian',
    still: { pose: 'face', fx: 1, fy: 1, fxStep: 0 },
    steps: [
      [2, { pose: 'logo', fxStep: 0 }],
      ...morphIn({ fxStep: 0 }),
      [4, { pose: 'face', fx: -1, fy: 1, fxStep: 0 }],
      [4, { pose: 'face', fx: 1, fy: 1, fxStep: 0 }],
      [4, { pose: 'face', fx: 2, fy: 1, fxStep: 0 }],
      [2, { pose: 'face', fx: 2, fy: 1, d1H: 1, d2H: 1, fxStep: 1 }],
      [2, { pose: 'face', sq: 1, fx: 0, fy: 1, fxStep: 2 }],
      [3, { pose: 'face', fx: -1, fy: 1, fxStep: 3 }],
      ...morphOut({ fxStep: 0 }),
      [8, { pose: 'logo', fxStep: 0 }],
    ],
  },

  // Logo -> morph to face -> compass needle swings & locks North + happy hop -> return to logo
  navigator: {
    hasProps: true,
    propKind: 'navigator',
    still: { pose: 'face', fx: 1, fxStep: 3 },
    steps: [
      [2, { pose: 'logo', fxStep: 0 }],
      ...morphIn({ fxStep: 0 }),
      [3, { pose: 'face', fx: -1, fxStep: 0 }],
      [3, { pose: 'face', fx: 0, fxStep: 1 }],
      [3, { pose: 'face', fx: 2, fxStep: 2 }],
      [3, { pose: 'face', by: -2, sq: -1, fx: 1, barCurve: 1, d1Color: PINK_LIGHT, d2Color: PINK_LIGHT, fxStep: 3, burst: 'lock' }],
      [3, { pose: 'face', by: 0, sq: 1, fx: 1, barCurve: 1, fxStep: 3 }],
      ...morphOut({ fxStep: 3 }),
      [8, { pose: 'logo', fxStep: 3 }],
    ],
  },

  // Logo -> morph to excited face -> gift lid pops with sparkles -> return to logo
  gift: {
    hasProps: true,
    propKind: 'gift',
    still: { pose: 'face', barCurve: 1, fxStep: 2, burst: 'sparkle1' },
    steps: [
      [2, { pose: 'logo', fxStep: 0 }],
      ...morphIn({ fxStep: 0 }),
      [2, { pose: 'face', sq: 1, fxStep: 1 }],
      [3, { pose: 'face', by: -3, sq: -1, barCurve: 1, d1Dy: -1, d2Dy: -1, fxStep: 2, burst: 'sparkle2' }],
      [3, { pose: 'face', by: -2, sq: 0, barCurve: 1, fxStep: 3, burst: 'sparkle3' }],
      [2, { pose: 'face', by: 0, sq: 2, barCurve: 1, fxStep: 1 }],
      [2, { pose: 'face', d1H: 1, d2H: 1, fxStep: 0 }],
      ...morphOut({ fxStep: 0 }),
      [8, { pose: 'logo', fxStep: 0 }],
    ],
  },

  // Logo -> morph to face -> Pro card glint sweep + confident wink -> return to logo
  billing: {
    hasProps: true,
    propKind: 'billing',
    still: { pose: 'face', barCurve: 1, fxStep: 1 },
    steps: [
      [2, { pose: 'logo', fxStep: 0 }],
      ...morphIn({ fxStep: 0 }),
      [2, { pose: 'face', fx: 1, fxStep: 1 }],
      [2, { pose: 'face', fx: 1, fxStep: 2 }],
      [2, { pose: 'face', fx: 1, barCurve: 1, d2H: 1, fxStep: 3 }],
      [4, { pose: 'face', fx: 1, barCurve: 1, d2H: 1, fxStep: 0 }],
      [2, { pose: 'face', sq: 1, fxStep: 0 }],
      ...morphOut({ fxStep: 0 }),
      [8, { pose: 'logo', fxStep: 0 }],
    ],
  },
}

function expandScene(steps: readonly KeyframeStep[]): FrameState[] {
  const frames: FrameState[] = []
  for (const [ticks, state] of steps) {
    for (let i = 0; i < ticks; i++) {
      frames.push(state)
    }
  }
  return frames.length > 0 ? frames : [{ pose: 'logo' }]
}

const EXPANDED_SCENES: Record<MascotMood, FrameState[]> = Object.fromEntries(
  Object.entries(SCENES).map(([key, def]) => [key, expandScene(def.steps)]),
) as Record<MascotMood, FrameState[]>

function FloatingHand({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g>
      <rect x={cx - 1} y={cy - 2} width={3} height={5} fill={PINK} />
      <rect x={cx - 2} y={cy - 1} width={5} height={3} fill={PINK} />
      <rect x={cx - 1} y={cy - 1} width={2} height={2} fill={BODY_DARK} />
      <rect x={cx - 1} y={cy - 1} width={1} height={1} fill={PINK_LIGHT} />
    </g>
  )
}

/**
 * Pure dot renderer (ONLY the 2 dots from the logo):
 * Supports h = 1 (blink/wink dash), h = 2 (squint), h = 4 (exact logo dot), h = 5 (surprised pop)
 */
function PixelLogoDot({
  x,
  y,
  h = 4,
  fill = PINK,
}: {
  x: number
  y: number
  h?: 1 | 2 | 4 | 5
  fill?: string
}) {
  if (h === 1) {
    return (
      <g>
        <rect x={x} y={y + 2} width={4} height={1} fill={BODY_SHADOW} />
        <rect x={x} y={y + 1} width={4} height={1} fill={fill} />
      </g>
    )
  }
  if (h === 2) {
    return (
      <g>
        <rect x={x} y={y + 2} width={4} height={2} fill={BODY_SHADOW} />
        <rect x={x} y={y + 1} width={4} height={2} fill={fill} />
      </g>
    )
  }
  if (h === 5) {
    return (
      <g>
        <rect x={x} y={y} width={5} height={5} fill={BODY_SHADOW} />
        <rect x={x + 1} y={y - 1} width={3} height={5} fill={fill} />
        <rect x={x} y={y} width={5} height={3} fill={fill} />
        <rect x={x + 1} y={y - 1} width={2} height={1} fill={PINK_LIGHT} opacity={0.65} />
      </g>
    )
  }
  // Exact 4x4 rounded pixel dot matching new_logo_feedbacks.dev.svg
  return (
    <g>
      <rect x={x + 1} y={y + 1} width={2} height={4} fill={BODY_SHADOW} />
      <rect x={x} y={y + 2} width={4} height={2} fill={BODY_SHADOW} />
      <rect x={x + 1} y={y} width={2} height={4} fill={fill} />
      <rect x={x} y={y + 1} width={4} height={2} fill={fill} />
      <rect x={x + 1} y={y} width={2} height={1} fill={PINK_LIGHT} opacity={0.55} />
    </g>
  )
}

/**
 * Pure pill bar renderer (ONLY the 1 pill bar from the logo):
 * Moves horizontally at rest in the logo, and drops down to become the mouth when animating.
 */
function PixelLogoBar({
  x,
  y,
  w = 13,
  h = 4,
  tilt = 0,
  curve = 0,
  fill = PINK,
}: {
  x: number
  y: number
  w?: number
  h?: number
  tilt?: -1 | 0 | 1
  curve?: -1 | 0 | 1
  fill?: string
}) {
  const safeW = Math.max(6, Math.min(15, w))
  const safeH = Math.max(2, Math.min(5, h))

  if (curve === 1 && safeH >= 3) {
    // Smiling pill bar arc: ends lift 1px higher than middle (still 1 continuous bar!)
    const midX = x + 2
    const midW = Math.max(2, safeW - 4)
    return (
      <g>
        <rect x={x} y={y + 1} width={3} height={safeH - 1} fill={BODY_SHADOW} />
        <rect x={midX} y={y + 2} width={midW} height={safeH - 1} fill={BODY_SHADOW} />
        <rect x={x + safeW - 3} y={y + 1} width={3} height={safeH - 1} fill={BODY_SHADOW} />
        <rect x={x} y={y} width={3} height={safeH - 1} fill={fill} />
        <rect x={x + 1} y={y - 1} width={2} height={1} fill={fill} />
        <rect x={midX} y={y + 1} width={midW} height={safeH - 1} fill={fill} />
        <rect x={x + safeW - 3} y={y} width={3} height={safeH - 1} fill={fill} />
        <rect x={x + safeW - 3} y={y - 1} width={2} height={1} fill={fill} />
        <rect x={midX + 1} y={y + 1} width={Math.max(1, midW - 2)} height={1} fill={PINK_LIGHT} opacity={0.5} />
      </g>
    )
  }

  if (tilt !== 0 && safeH >= 3) {
    const half = Math.floor(safeW / 2)
    const leftY = tilt === 1 ? y : y + 1
    const rightY = tilt === 1 ? y + 1 : y
    return (
      <g>
        <rect x={x} y={leftY + 1} width={half + 1} height={safeH - 1} fill={BODY_SHADOW} />
        <rect x={x + half} y={rightY + 1} width={safeW - half} height={safeH - 1} fill={BODY_SHADOW} />
        <rect x={x + 1} y={leftY} width={half} height={safeH - 1} fill={fill} />
        <rect x={x} y={leftY + 1} width={half + 1} height={Math.max(1, safeH - 2)} fill={fill} />
        <rect x={x + half} y={rightY} width={safeW - half - 1} height={safeH - 1} fill={fill} />
        <rect x={x + half} y={rightY + 1} width={safeW - half} height={Math.max(1, safeH - 2)} fill={fill} />
      </g>
    )
  }

  // Exact pill bar with rounded 1px pixel ends matching new_logo_feedbacks.dev.svg
  return (
    <g>
      <rect x={x + 1} y={y + 1} width={safeW - 2} height={safeH} fill={BODY_SHADOW} />
      <rect x={x} y={y + 2} width={safeW} height={Math.max(1, safeH - 2)} fill={BODY_SHADOW} />
      <rect x={x + 1} y={y} width={safeW - 2} height={safeH} fill={fill} />
      <rect x={x} y={y + 1} width={safeW} height={Math.max(1, safeH - 2)} fill={fill} />
      <rect x={x + 2} y={y} width={Math.max(2, safeW - 4)} height={1} fill={PINK_LIGHT} opacity={0.55} />
    </g>
  )
}

/**
 * 12-step integer-pixel orbital morph of the exact 1 bar + 2 dots inside the circular badge.
 */
function OrbitalLogoFace({ step }: { step: number }) {
  const angle = (step % 12) * ((Math.PI * 2) / 12)
  const radius = 8.2
  const barPoints = [0, 1, 2, 3, 4].map((i) => {
    const a = angle + i * 0.28
    return {
      x: Math.round(16 + Math.cos(a) * radius) - 1,
      y: Math.round(16 + Math.sin(a) * radius) - 1,
    }
  })
  const d1Angle = angle + 2.15
  const d2Angle = angle + 2.85
  const d1 = {
    x: Math.round(16 + Math.cos(d1Angle) * radius) - 2,
    y: Math.round(16 + Math.sin(d1Angle) * radius) - 2,
  }
  const d2 = {
    x: Math.round(16 + Math.cos(d2Angle) * radius) - 2,
    y: Math.round(16 + Math.sin(d2Angle) * radius) - 2,
  }

  return (
    <g>
      {barPoints.map((pt, idx) => (
        <rect
          key={idx}
          x={pt.x}
          y={pt.y}
          width={3}
          height={3}
          fill={idx === 4 ? PINK_LIGHT : idx === 0 ? PINK_DEEP : PINK}
        />
      ))}
      <PixelLogoDot x={d1.x} y={d1.y} h={4} fill={PINK} />
      <PixelLogoDot x={d2.x} y={d2.y} h={4} fill={PINK_LIGHT} />
    </g>
  )
}

function BurstFx({ burst }: { burst: FrameState['burst'] }) {
  if (!burst) return null

  if (burst === 'shock') {
    return (
      <g>
        <rect x={15} y={-8} width={2} height={4} fill={TOPAZ} />
        <rect x={8} y={-6} width={2} height={3} fill={PINK_LIGHT} />
        <rect x={22} y={-6} width={2} height={3} fill={PINK_LIGHT} />
      </g>
    )
  }

  if (burst === 'lock') {
    return (
      <g>
        <rect x={15} y={-6} width={2} height={2} fill={SAGE} />
        <rect x={12} y={-4} width={2} height={1} fill={SAGE} />
        <rect x={18} y={-4} width={2} height={1} fill={SAGE} />
      </g>
    )
  }

  if (burst === 'sparkle1') {
    return (
      <g>
        <rect x={-4} y={0} width={2} height={2} fill={TOPAZ} />
        <rect x={34} y={-2} width={2} height={2} fill={PINK_LIGHT} />
      </g>
    )
  }

  if (burst === 'sparkle2') {
    return (
      <g>
        <rect x={-5} y={-3} width={1} height={5} fill={TOPAZ} />
        <rect x={-7} y={-1} width={5} height={1} fill={TOPAZ} />
        <rect x={36} y={-5} width={1} height={5} fill={SAGE} />
        <rect x={34} y={-3} width={5} height={1} fill={SAGE} />
        <rect x={15} y={-9} width={2} height={2} fill={PINK_LIGHT} />
      </g>
    )
  }

  return (
    <g>
      <rect x={-3} y={-6} width={2} height={2} fill={PINK_LIGHT} />
      <rect x={16} y={-10} width={1} height={5} fill={TOPAZ} />
      <rect x={14} y={-8} width={5} height={1} fill={TOPAZ} />
      <rect x={35} y={1} width={2} height={2} fill={SAGE} />
    </g>
  )
}

function SceneProps({
  propKind,
  fxStep = 0,
  by = 0,
}: {
  propKind?: SceneDefinition['propKind']
  fxStep?: number
  by?: number
}) {
  switch (propKind) {
    case 'thinking': {
      const qy = fxStep === 0 ? 1 : fxStep === 1 ? -1 : fxStep === 3 ? -4 : -3
      const scaleSmall = fxStep === 0
      return (
        <g>
          {scaleSmall ? (
            <rect x={33} y={qy + 2} width={2} height={2} fill={PINK} />
          ) : (
            <g>
              <rect x={32} y={qy} width={4} height={1} fill={PINK} />
              <rect x={31} y={qy + 1} width={2} height={1} fill={PINK} />
              <rect x={35} y={qy + 1} width={2} height={2} fill={PINK} />
              <rect x={33} y={qy + 3} width={2} height={2} fill={PINK} />
              <rect x={33} y={qy + 6} width={2} height={2} fill={PINK_LIGHT} />
            </g>
          )}
        </g>
      )
    }

    case 'umbrella': {
      const r = fxStep % 4
      const canopyY = -10 + (r === 1 || r === 3 ? 1 : 0)
      return (
        <g>
          <rect x={-6 + r} y={-8 + r * 5} width={1} height={3} fill={LAPIS_LIGHT} />
          <rect x={37 - r} y={-6 + ((r + 2) % 4) * 5} width={1} height={3} fill={LAPIS_LIGHT} />
          <rect x={-8 + ((r + 1) % 4)} y={6 + r * 4} width={1} height={3} fill={LAPIS} />
          <rect x={39 - ((r + 2) % 4)} y={4 + ((r + 1) % 4) * 4} width={1} height={3} fill={LAPIS} />
          {r === 1 && (
            <>
              <rect x={9} y={canopyY - 2} width={1} height={1} fill={LAPIS_LIGHT} />
              <rect x={11} y={canopyY - 2} width={1} height={1} fill={LAPIS_LIGHT} />
            </>
          )}
          {r === 3 && (
            <>
              <rect x={21} y={canopyY - 2} width={1} height={1} fill={LAPIS_LIGHT} />
              <rect x={23} y={canopyY - 2} width={1} height={1} fill={LAPIS_LIGHT} />
            </>
          )}
          <rect x={8} y={canopyY} width={18} height={2} fill={LAPIS} />
          <rect x={5} y={canopyY + 2} width={24} height={2} fill={LAPIS} />
          <rect x={3} y={canopyY + 4} width={28} height={2} fill={LAPIS_LIGHT} />
          <rect x={11} y={canopyY} width={4} height={6} fill={PINK} />
          <rect x={19} y={canopyY} width={4} height={6} fill={PINK} />
          <rect x={16} y={canopyY - 2} width={2} height={2} fill={BODY_DARK} />
          <rect x={33} y={canopyY + 6} width={1} height={22} fill={BODY_DARK} />
          <rect x={31} y={canopyY + 28} width={3} height={1} fill={BODY_DARK} />
          <rect x={31} y={canopyY + 27} width={1} height={1} fill={BODY_DARK} />
          <FloatingHand cx={33} cy={canopyY + 23} />
          <FloatingHand cx={-4} cy={20 + (r % 2)} />
        </g>
      )
    }

    case 'typing': {
      const leftTap = fxStep === 0 || fxStep === 2 || fxStep === 4
      const rightTap = fxStep === 1 || fxStep === 3 || fxStep === 4
      const enterHit = fxStep === 4 || fxStep === 5
      return (
        <g>
          <rect x={3} y={29} width={26} height={5} fill={BODY_DARK} />
          <rect x={4} y={30} width={24} height={3} fill="#2A2B32" />
          <rect x={5} y={31} width={3} height={1} fill={fxStep === 0 ? PINK_LIGHT : '#4A4B54'} />
          <rect x={9} y={31} width={3} height={1} fill={fxStep === 1 ? LAPIS_LIGHT : '#4A4B54'} />
          <rect x={13} y={31} width={5} height={1} fill={fxStep === 2 ? PINK : '#4A4B54'} />
          <rect x={19} y={31} width={3} height={1} fill={fxStep === 3 ? LAPIS_LIGHT : '#4A4B54'} />
          <rect x={23} y={31} width={4} height={1} fill={enterHit ? SAGE : '#4A4B54'} />
          <FloatingHand cx={7} cy={leftTap ? 28 : 25} />
          <FloatingHand cx={25} cy={rightTap ? 28 : 25} />
        </g>
      )
    }

    case 'radar': {
      const locked = fxStep === 4
      return (
        <g>
          <FloatingHand cx={-4} cy={19 + by} />
          <rect x={33} y={13} width={2} height={7} fill={BODY_DARK} />
          <rect x={31} y={8} width={6} height={5} fill={LAPIS} />
          <rect x={32} y={9} width={4} height={3} fill={PAPER} />
          <rect x={33} y={10} width={2} height={1} fill={locked ? SAGE : PINK} />
          {fxStep >= 1 && <rect x={37} y={5} width={2} height={2} fill={SAGE} />}
          {fxStep >= 2 && (
            <>
              <rect x={39} y={3} width={2} height={2} fill={SAGE} />
              <rect x={39} y={7} width={2} height={2} fill={LAPIS_LIGHT} />
            </>
          )}
          {fxStep >= 3 && (
            <>
              <rect x={41} y={1} width={1} height={3} fill={LAPIS_LIGHT} />
              <rect x={42} y={5} width={1} height={3} fill={SAGE} />
            </>
          )}
          <FloatingHand cx={34} cy={21} />
        </g>
      )
    }

    case 'megaphone': {
      const thrustX = fxStep >= 1 ? 1 : 0
      return (
        <g>
          <FloatingHand cx={-4} cy={fxStep >= 1 ? 12 : 16} />
          <rect x={31 + thrustX} y={12} width={3} height={4} fill={BODY_DARK} />
          <rect x={34 + thrustX} y={10} width={3} height={8} fill={PINK} />
          <rect x={37 + thrustX} y={8} width={3} height={12} fill={PINK_LIGHT} />
          <rect x={32 + thrustX} y={16} width={2} height={4} fill={BODY_DARK} />
          {fxStep >= 1 && <rect x={41} y={13} width={2} height={2} fill={TOPAZ} />}
          {fxStep >= 2 && (
            <>
              <rect x={41} y={9} width={2} height={2} fill={LAPIS_LIGHT} />
              <rect x={41} y={17} width={2} height={2} fill={LAPIS_LIGHT} />
            </>
          )}
          {fxStep >= 3 && (
            <>
              <rect x={43} y={7} width={1} height={3} fill={SAGE} />
              <rect x={43} y={18} width={1} height={3} fill={SAGE} />
            </>
          )}
          <FloatingHand cx={33 + thrustX} cy={21} />
        </g>
      )
    }

    case 'mechanic': {
      const tilt = fxStep === 1 ? -1 : fxStep === 2 ? 1 : 0
      return (
        <g>
          <FloatingHand cx={-4} cy={19} />
          <rect x={34 + tilt} y={9} width={2} height={11} fill={LAPIS_LIGHT} />
          <rect x={32 + tilt} y={5} width={6} height={4} fill={LAPIS} />
          <rect x={34 + tilt} y={5} width={2} height={2} fill={PAPER} />
          <FloatingHand cx={35 + tilt} cy={20} />
        </g>
      )
    }

    case 'host': {
      return (
        <g>
          <FloatingHand cx={-4} cy={18 + by} />
          <rect x={31} y={6 + by} width={10} height={12} fill={BODY_DARK} />
          <rect x={32} y={7 + by} width={8} height={10} fill={TOPAZ} />
          <rect x={34} y={9 + by} width={4} height={4} fill={BODY_DARK} />
          <rect x={35} y={10 + by} width={2} height={2} fill={PINK} />
          <rect x={33} y={14 + by} width={6} height={1} fill={BODY_DARK} />
          {fxStep === 1 && <rect x={32} y={7 + by} width={2} height={2} fill="#FFFFFF" />}
          {fxStep === 2 && <rect x={35} y={10 + by} width={2} height={2} fill="#FFFFFF" />}
          {fxStep === 3 && <rect x={38} y={14 + by} width={2} height={2} fill="#FFFFFF" />}
          <FloatingHand cx={35} cy={19 + by} />
        </g>
      )
    }

    case 'librarian': {
      const flip = fxStep === 1 || fxStep === 2
      return (
        <g>
          <rect x={28} y={12} width={13} height={10} fill={BODY_DARK} />
          <rect x={29} y={13} width={5} height={8} fill={PAPER} />
          <rect x={35} y={13} width={5} height={8} fill={PAPER} />
          <rect x={30} y={15} width={3} height={1} fill={LAPIS} />
          <rect x={30} y={17} width={3} height={1} fill={PINK} />
          <rect x={36} y={15} width={3} height={1} fill={BODY_DARK} />
          <rect x={36} y={17} width={2} height={1} fill={SAGE} />
          {flip && <rect x={34} y={10} width={2} height={11} fill="#FFFFFF" />}
          <FloatingHand cx={29} cy={23} />
          <FloatingHand cx={39} cy={23} />
        </g>
      )
    }

    case 'navigator': {
      const nx = fxStep === 0 ? 34 : fxStep === 2 ? 36 : 35
      return (
        <g>
          <FloatingHand cx={-4} cy={17 + by} />
          <rect x={31} y={6} width={9} height={9} fill={BODY_DARK} />
          <rect x={32} y={7} width={7} height={7} fill={PAPER} />
          <rect x={nx} y={8} width={2} height={3} fill={fxStep === 3 ? SAGE : PINK} />
          <rect x={35} y={11} width={2} height={2} fill={LAPIS} />
          <FloatingHand cx={35} cy={18} />
        </g>
      )
    }

    case 'gift': {
      const lidLift = fxStep === 2 ? -3 : fxStep === 3 ? -2 : fxStep === 1 ? -1 : 0
      return (
        <g>
          <rect x={30} y={11} width={11} height={9} fill={PINK} />
          <rect x={34} y={11} width={3} height={9} fill={LAPIS} />
          <rect x={29} y={9 + lidLift} width={13} height={3} fill={PINK_LIGHT} />
          <rect x={34} y={9 + lidLift} width={3} height={3} fill={LAPIS} />
          <rect x={32} y={7 + lidLift} width={3} height={2} fill={LAPIS_LIGHT} />
          <rect x={36} y={7 + lidLift} width={3} height={2} fill={LAPIS_LIGHT} />
          <FloatingHand cx={31} cy={21} />
          <FloatingHand cx={40} cy={21} />
        </g>
      )
    }

    case 'billing': {
      return (
        <g>
          <FloatingHand cx={-4} cy={19} />
          <rect x={30} y={10} width={12} height={8} fill={BODY_DARK} />
          <rect x={30} y={12} width={12} height={2} fill={LAPIS} />
          <rect x={32} y={15} width={4} height={1} fill={PINK} />
          <rect x={38} y={15} width={2} height={1} fill={SAGE} />
          {fxStep === 1 && <rect x={31} y={10} width={2} height={8} fill="#FFFFFF" opacity={0.35} />}
          {fxStep === 2 && <rect x={35} y={10} width={2} height={8} fill="#FFFFFF" opacity={0.35} />}
          {fxStep === 3 && <rect x={39} y={10} width={2} height={8} fill="#FFFFFF" opacity={0.35} />}
          <FloatingHand cx={35} cy={20} />
        </g>
      )
    }

    default:
      return null
  }
}

/**
 * Computes exact pixel coordinates for the 1 pill bar + 2 dots across the
 * logo -> morph1 -> morph2 -> face (dots=eyes, bar=mouth) -> logo cycle.
 */
function resolveBarAndDotsLayout(pose: FacePose, sq: SquashLevel, frame: FrameState) {
  const squashOffsetY = sq === 2 ? 2 : sq === 1 ? 1 : sq === -2 ? -1 : 0
  const fx = frame.fx ?? 0
  const fy = frame.fy ?? 0

  if (pose === 'logo') {
    const baseY = 14 + squashOffsetY + fy
    return {
      barX: 4 + fx + (frame.barDx ?? 0),
      barY: baseY + (frame.barDy ?? 0),
      barW: frame.barW ?? 13,
      barH: frame.barH ?? 4,
      d1X: 19 + fx + (frame.d1Dx ?? 0),
      d1Y: baseY + (frame.d1Dy ?? 0),
      d2X: 24 + fx + (frame.d2Dx ?? 0),
      d2Y: baseY + (frame.d2Dy ?? 0),
    }
  }

  if (pose === 'morph1') {
    return {
      barX: 6 + fx,
      barY: 16 + squashOffsetY + fy,
      barW: 12,
      barH: 4,
      d1X: 15 + fx,
      d1Y: 12 + squashOffsetY + fy,
      d2X: 22 + fx,
      d2Y: 12 + squashOffsetY + fy,
    }
  }

  if (pose === 'morph2') {
    return {
      barX: 9 + fx,
      barY: 19 + squashOffsetY + fy,
      barW: 12,
      barH: 4,
      d1X: 11 + fx,
      d1Y: 10 + squashOffsetY + fy,
      d2X: 20 + fx,
      d2Y: 10 + squashOffsetY + fy,
    }
  }

  // 'face': two logo dots sit symmetrically as eyes above; pill bar drops down to center as mouth!
  const barW = frame.barW ?? 12
  const barH = frame.barH ?? 3
  const centeredBarX = Math.round(16 - barW / 2)
  return {
    barX: centeredBarX + fx + (frame.barDx ?? 0),
    barY: 20 + squashOffsetY + fy + (frame.barDy ?? 0),
    barW,
    barH,
    d1X: 9 + fx + (frame.d1Dx ?? 0),
    d1Y: 10 + squashOffsetY + fy + (frame.d1Dy ?? 0),
    d2X: 19 + fx + (frame.d2Dx ?? 0),
    d2Y: 10 + squashOffsetY + fy + (frame.d2Dy ?? 0),
  }
}

export interface FeedbacksMascotProps {
  mood?: MascotMood
  hoverMood?: MascotMood
  interactive?: boolean
  showHands?: boolean
  size?: number
  className?: string
  label?: string
  pro?: boolean
}

export function FeedbacksMascot({
  mood = 'idle',
  hoverMood,
  interactive = false,
  showHands,
  size = 48,
  className,
  label,
  pro = false,
}: FeedbacksMascotProps) {
  const containerRef = React.useRef<HTMLSpanElement | null>(null)
  const [hovered, setHovered] = React.useState(false)
  const [cycleIndex, setCycleIndex] = React.useState<number | null>(null)
  const [inView, setInView] = React.useState(true)
  const [reducedMotion, setReducedMotion] = React.useState(false)
  const [tick, setTick] = React.useState(0)

  const activeMood: MascotMood = cycleIndex !== null
    ? INTERACTIVE_CYCLE[cycleIndex % INTERACTIVE_CYCLE.length]
    : hovered && hoverMood
      ? hoverMood
      : mood

  const sceneDef = SCENES[activeMood] || SCENES.idle
  const timeline = EXPANDED_SCENES[activeMood] || EXPANDED_SCENES.idle

  React.useEffect(() => {
    setTick(0)
  }, [activeMood])

  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReducedMotion(mq.matches)
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  React.useEffect(() => {
    const el = containerRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((entry) => entry.isIntersecting))
      },
      { rootMargin: '64px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  React.useEffect(() => {
    if (reducedMotion || !inView) return
    let hidden = typeof document !== 'undefined' && document.hidden
    const onVis = () => {
      hidden = document.hidden
    }
    document.addEventListener('visibilitychange', onVis)
    const id = window.setInterval(() => {
      if (hidden) return
      setTick((current) => (current + 1) % timeline.length)
    }, Math.round(1000 / FPS))

    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [inView, reducedMotion, timeline.length])

  const frame: FrameState = reducedMotion ? sceneDef.still : timeline[tick % timeline.length]
  const allowRoom = showHands !== false && Boolean(sceneDef.hasProps)
  const viewBox = allowRoom ? '-10 -12 56 49' : '-2 -4 36 40'

  const sq: SquashLevel = frame.sq ?? 0
  const bx = frame.bx ?? 0
  const by = frame.by ?? 0
  const pose: FacePose = frame.pose ?? 'logo'
  const body = BODY_SHAPES[sq]
  const rimFill = pro ? TOPAZ : PINK

  const shadowShrink = Math.min(5, Math.ceil(Math.max(0, -by) / 1.4))
  const shadowExtra = sq === 2 ? 2 : sq === 1 ? 1 : 0
  const shadowW = Math.max(6, 18 + shadowExtra * 2 - shadowShrink * 2)
  const shadowX = 16 + bx - Math.floor(shadowW / 2)
  const shadowOpacity = Math.max(0.08, 0.22 - Math.max(0, -by) * 0.02)

  const layout = resolveBarAndDotsLayout(pose, sq, frame)

  const handleClick = interactive
    ? () => {
        setCycleIndex((current) => {
          if (current === null) {
            const startIdx = INTERACTIVE_CYCLE.indexOf(mood)
            return ((startIdx >= 0 ? startIdx : 0) + 1) % INTERACTIVE_CYCLE.length
          }
          return (current + 1) % INTERACTIVE_CYCLE.length
        })
      }
    : undefined

  return (
    <span
      ref={containerRef}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      onMouseEnter={hoverMood || interactive ? () => setHovered(true) : undefined}
      onMouseLeave={hoverMood || interactive ? () => setHovered(false) : undefined}
      onClick={handleClick}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center',
        interactive && 'cursor-pointer transition-transform duration-150 hover:scale-105 active:scale-95',
        className,
      )}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox={viewBox}
        width={size}
        height={size}
        className={cn('px h-full w-full overflow-visible', size < 32 && 'px--aa')}
      >
        {size >= 28 ? (
          <rect
            x={shadowX}
            y={33}
            width={shadowW}
            height={1}
            fill="#000000"
            opacity={shadowOpacity}
          />
        ) : null}

        <g transform={bx || by ? `translate(${bx} ${by})` : undefined}>
          {body.outer.map((row) => (
            <rect
              key={`o-${row.y}`}
              x={row.x}
              y={row.y}
              width={row.w}
              height={1}
              fill={rimFill}
            />
          ))}
          {body.inner.map((row) => (
            <rect
              key={`i-${row.y}`}
              x={row.x}
              y={row.y}
              width={row.w}
              height={1}
              fill={BODY_DARK}
            />
          ))}
          {body.inner[0] ? (
            <rect
              x={body.inner[0].x}
              y={body.inner[0].y}
              width={body.inner[0].w}
              height={1}
              fill={BODY_HIGHLIGHT}
            />
          ) : null}

          {/* Strictly the logo's 1 pill bar + 2 dots: horizontal at rest, bar drops down to mouth & dots rise to eyes while animating */}
          {typeof frame.orbit === 'number' ? (
            <OrbitalLogoFace step={frame.orbit} />
          ) : (
            <g>
              <PixelLogoBar
                x={layout.barX}
                y={layout.barY}
                w={layout.barW}
                h={layout.barH}
                tilt={frame.barTilt ?? 0}
                curve={frame.barCurve ?? 0}
                fill={frame.barColor ?? PINK}
              />
              <PixelLogoDot
                x={layout.d1X}
                y={layout.d1Y}
                h={frame.d1H ?? 4}
                fill={frame.d1Color ?? PINK}
              />
              <PixelLogoDot
                x={layout.d2X}
                y={layout.d2Y}
                h={frame.d2H ?? 4}
                fill={frame.d2Color ?? PINK}
              />
            </g>
          )}
        </g>

        {allowRoom ? (
          <g>
            {frame.hL ? <FloatingHand cx={frame.hL[0]} cy={frame.hL[1]} /> : null}
            {frame.hR ? <FloatingHand cx={frame.hR[0]} cy={frame.hR[1]} /> : null}
            {sceneDef.propKind ? (
              <SceneProps propKind={sceneDef.propKind} fxStep={frame.fxStep ?? 0} by={by} />
            ) : null}
            <BurstFx burst={frame.burst} />
          </g>
        ) : null}
      </svg>
    </span>
  )
}

const SHOWCASE_MOODS: ReadonlyArray<{ mood: MascotMood; label: string; caption: string }> = [
  { mood: 'idle', label: 'IDLE', caption: 'Wake & return' },
  { mood: 'hello', label: 'HELLO!', caption: 'Hop & wave' },
  { mood: 'happy', label: 'HAPPY', caption: 'Double bounce' },
  { mood: 'thinking', label: 'THINKING', caption: 'Tilt & wonder' },
  { mood: 'typing', label: 'MCP CODE', caption: 'Keyboard tap' },
  { mood: 'radar', label: 'RADAR', caption: 'Signal sweep' },
  { mood: 'megaphone', label: 'CHANGELOG', caption: 'Wave shout' },
  { mood: 'loading', label: 'LOADING', caption: '12fps orbit' },
  { mood: 'umbrella', label: 'RAINY DAY', caption: 'Rain & splash' },
  { mood: 'wink', label: 'WINK', caption: 'Cheeky dash' },
  { mood: 'wow', label: 'WOW', caption: 'Squash & pop' },
  { mood: 'success', label: 'SHIPPED!', caption: 'Victory jump' },
]

export function MascotPlaygroundStrip({ className }: { className?: string }) {
  const [selected, setSelected] = React.useState<MascotMood>('hello')
  const [autoPlay, setAutoPlay] = React.useState(true)

  React.useEffect(() => {
    if (!autoPlay) return
    const timer = window.setInterval(() => {
      setSelected((current) => {
        const idx = SHOWCASE_MOODS.findIndex((item) => item.mood === current)
        return SHOWCASE_MOODS[(idx + 1) % SHOWCASE_MOODS.length].mood
      })
    }, 3400)
    return () => window.clearInterval(timer)
  }, [autoPlay])

  const active = SHOWCASE_MOODS.find((item) => item.mood === selected) || SHOWCASE_MOODS[0]

  return (
    <div className={cn('border border-border bg-card shadow-[var(--shadow-card)]', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-raised px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
          <span className="h-2 w-2 bg-flamingo" />
          <span>LIVING LOGO MASCOT · 12 FPS PIXEL ENGINE</span>
        </div>
        <span className="font-mono text-[11px] text-lapis">
          {active.label} · {active.caption}
        </span>
      </div>
      <div className="grid items-center gap-5 p-5 sm:grid-cols-[128px_minmax(0,1fr)]">
        <div className="flex flex-col items-center justify-center border border-border bg-surface-soft p-4">
          <FeedbacksMascot
            mood={selected}
            size={88}
            interactive
            label={`feedbacks.dev mascot ${active.label}`}
          />
          <span className="mt-2 font-pixel text-[10px] tracking-[0.06em] text-foreground">
            {active.label}
          </span>
        </div>
        <div className="space-y-3">
          <p className="text-sm leading-6 text-muted-foreground">
            At rest, it is our exact logo mark (one pill bar and two dots). When it wakes up, the bar drops down to become its mouth, the two dots rise into eyes, and after animating at 12 FPS it folds right back into the logo.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SHOWCASE_MOODS.map((item) => {
              const isSelected = item.mood === selected
              return (
                <button
                  key={item.mood}
                  type="button"
                  onClick={() => {
                    setAutoPlay(false)
                    setSelected(item.mood)
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[11px] transition-colors',
                    isSelected
                      ? 'border-foreground bg-foreground text-background'
                      : 'border-border bg-background text-muted-foreground hover:border-lapis/50 hover:text-foreground',
                  )}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
