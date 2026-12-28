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

// Pixel-art circular border mask on a 32x32 grid (center 15.5, 15.5, r=14.5)
// Drawn with crisp integer pixel rects so it matches the retro pixel-art identity 1:1.
const CIRCLE_ROWS: ReadonlyArray<{ y: number; x: number; w: number }> = [
  { y: 1, x: 11, w: 10 },
  { y: 2, x: 8, w: 16 },
  { y: 3, x: 6, w: 20 },
  { y: 4, x: 5, w: 22 },
  { y: 5, x: 4, w: 24 },
  { y: 6, x: 3, w: 26 },
  { y: 7, x: 3, w: 26 },
  { y: 8, x: 2, w: 28 },
  { y: 9, x: 2, w: 28 },
  { y: 10, x: 2, w: 28 },
  { y: 11, x: 1, w: 30 },
  { y: 12, x: 1, w: 30 },
  { y: 13, x: 1, w: 30 },
  { y: 14, x: 1, w: 30 },
  { y: 15, x: 1, w: 30 },
  { y: 16, x: 1, w: 30 },
  { y: 17, x: 1, w: 30 },
  { y: 18, x: 1, w: 30 },
  { y: 19, x: 1, w: 30 },
  { y: 20, x: 1, w: 30 },
  { y: 21, x: 2, w: 28 },
  { y: 22, x: 2, w: 28 },
  { y: 23, x: 2, w: 28 },
  { y: 24, x: 3, w: 26 },
  { y: 25, x: 3, w: 26 },
  { y: 26, x: 4, w: 24 },
  { y: 27, x: 5, w: 22 },
  { y: 28, x: 6, w: 20 },
  { y: 29, x: 8, w: 16 },
  { y: 30, x: 11, w: 10 },
]

const INNER_ROWS: ReadonlyArray<{ y: number; x: number; w: number }> = [
  { y: 3, x: 11, w: 10 },
  { y: 4, x: 8, w: 16 },
  { y: 5, x: 7, w: 18 },
  { y: 6, x: 5, w: 22 },
  { y: 7, x: 5, w: 22 },
  { y: 8, x: 4, w: 24 },
  { y: 9, x: 4, w: 24 },
  { y: 10, x: 4, w: 24 },
  { y: 11, x: 3, w: 26 },
  { y: 12, x: 3, w: 26 },
  { y: 13, x: 3, w: 26 },
  { y: 14, x: 3, w: 26 },
  { y: 15, x: 3, w: 26 },
  { y: 16, x: 3, w: 26 },
  { y: 17, x: 3, w: 26 },
  { y: 18, x: 3, w: 26 },
  { y: 19, x: 3, w: 26 },
  { y: 20, x: 3, w: 26 },
  { y: 21, x: 4, w: 24 },
  { y: 22, x: 4, w: 24 },
  { y: 23, x: 4, w: 24 },
  { y: 24, x: 5, w: 22 },
  { y: 25, x: 5, w: 22 },
  { y: 26, x: 7, w: 18 },
  { y: 27, x: 8, w: 16 },
  { y: 28, x: 11, w: 10 },
]

const PINK = '#F386A1'
const PINK_LIGHT = '#FAB2C4'
const PINK_DEEP = '#C95A78'
const BLUSH = '#7F3F54'
const BODY_DARK = '#1C1D20'
const LAPIS = '#346BCB'
const LAPIS_LIGHT = '#83A4DD'
const SAGE = '#03AA5C'
const TOPAZ = '#F2CA2C'
const PAPER = '#F8F8F2'

function PixelDot({ x, y, size = 3, fill = PINK }: { x: number; y: number; size?: number; fill?: string }) {
  if (size <= 2) {
    return <rect x={x} y={y} width={size} height={size} fill={fill} />
  }
  return (
    <g>
      <rect x={x + 1} y={y} width={size - 2} height={size} fill={fill} />
      <rect x={x} y={y + 1} width={size} height={size - 2} fill={fill} />
    </g>
  )
}

function FloatingHand({
  cx,
  cy,
  className,
}: {
  cx: number
  cy: number
  className?: string
}) {
  return (
    <g className={className}>
      <rect x={cx - 1} y={cy - 2} width={3} height={5} fill={PINK} />
      <rect x={cx - 2} y={cy - 1} width={5} height={3} fill={PINK} />
      <rect x={cx - 1} y={cy - 1} width={2} height={2} fill={BODY_DARK} />
      <rect x={cx - 1} y={cy - 1} width={1} height={1} fill={PINK_LIGHT} />
    </g>
  )
}

function MascotFace({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'idle':
      return (
        <g className="mascot-face-idle">
          {/* Iconic pill bar + two dots */}
          <rect x={6} y={14} width={10} height={4} fill={PINK} />
          <rect x={5} y={15} width={12} height={2} fill={PINK} />
          <rect x={6} y={14} width={9} height={1} fill={PINK_LIGHT} opacity={0.65} />
          <PixelDot x={19} y={14} size={4} fill={PINK} />
          <PixelDot x={24} y={14} size={4} fill={PINK} />
        </g>
      )

    case 'hello':
    case 'billing':
    case 'navigator':
      return (
        <g className="mascot-face-hello">
          {/* Two dot eyes with sparkle highlight */}
          <rect x={10} y={11} width={3} height={4} fill={PINK} />
          <rect x={11} y={12} width={1} height={1} fill="#FFFFFF" />
          <rect x={19} y={11} width={3} height={4} fill={PINK} />
          <rect x={20} y={12} width={1} height={1} fill="#FFFFFF" />
          {/* Curved pill smile */}
          <rect x={10} y={18} width={2} height={2} fill={PINK} />
          <rect x={12} y={19} width={8} height={2} fill={PINK} />
          <rect x={20} y={18} width={2} height={2} fill={PINK} />
          <rect x={13} y={20} width={6} height={1} fill={PINK_DEEP} opacity={0.45} />
        </g>
      )

    case 'happy':
    case 'umbrella':
      return (
        <g className="mascot-face-happy">
          {/* Happy curved eyes */}
          <rect x={9} y={13} width={2} height={1} fill={PINK} />
          <rect x={10} y={12} width={3} height={1} fill={PINK} />
          <rect x={12} y={13} width={2} height={1} fill={PINK} />

          <rect x={18} y={13} width={2} height={1} fill={PINK} />
          <rect x={19} y={12} width={3} height={1} fill={PINK} />
          <rect x={21} y={13} width={2} height={1} fill={PINK} />

          {/* Rosy pixel cheeks */}
          <rect x={7} y={16} width={3} height={2} fill={BLUSH} />
          <rect x={22} y={16} width={3} height={2} fill={BLUSH} />

          {/* Wide happy smile */}
          <rect x={11} y={18} width={2} height={2} fill={PINK} />
          <rect x={13} y={19} width={6} height={2} fill={PINK} />
          <rect x={19} y={18} width={2} height={2} fill={PINK} />
        </g>
      )

    case 'thinking':
    case 'librarian':
      return (
        <g className="mascot-face-thinking">
          {/* Tilted brows */}
          <rect x={9} y={10} width={3} height={1} fill={PINK_DEEP} />
          <rect x={19} y={9} width={3} height={1} fill={PINK_DEEP} />
          {/* Eyes looking up-right */}
          <rect x={10} y={12} width={3} height={3} fill={PINK} />
          <rect x={12} y={12} width={1} height={1} fill="#FFFFFF" />
          <rect x={19} y={11} width={3} height={3} fill={PINK} />
          <rect x={21} y={11} width={1} height={1} fill="#FFFFFF" />
          {/* Tilted straight pill mouth */}
          <rect x={12} y={20} width={4} height={2} fill={PINK} />
          <rect x={16} y={19} width={4} height={2} fill={PINK} />
        </g>
      )

    case 'mechanic':
    case 'typing':
      return (
        <g className="mascot-face-mechanic">
          {/* Determined brows */}
          <rect x={9} y={10} width={4} height={1} fill={PINK} />
          <rect x={19} y={10} width={4} height={1} fill={PINK} />
          {/* Crisp focused eyes */}
          <rect x={10} y={12} width={3} height={3} fill={PINK} />
          <rect x={11} y={12} width={1} height={1} fill="#FFFFFF" />
          <rect x={19} y={12} width={3} height={3} fill={PINK} />
          <rect x={20} y={12} width={1} height={1} fill="#FFFFFF" />
          {/* Focused smirk */}
          <rect x={12} y={19} width={7} height={2} fill={PINK} />
          <rect x={19} y={18} width={2} height={2} fill={PINK} />
        </g>
      )

    case 'radar':
      return (
        <g className="mascot-face-radar">
          {/* Alert scanning eyes */}
          <rect x={9} y={11} width={4} height={4} fill={PINK} />
          <rect x={11} y={12} width={1} height={2} fill="#FFFFFF" />
          <rect x={19} y={11} width={4} height={4} fill={PINK} />
          <rect x={21} y={12} width={1} height={2} fill="#FFFFFF" />
          {/* Steady radar mouth */}
          <rect x={12} y={19} width={8} height={2} fill={PINK} />
          <rect x={14} y={19} width={4} height={1} fill={PINK_LIGHT} />
        </g>
      )

    case 'megaphone':
      return (
        <g className="mascot-face-megaphone">
          {/* Excited eyes */}
          <rect x={10} y={11} width={3} height={4} fill={PINK} />
          <rect x={11} y={12} width={1} height={1} fill="#FFFFFF" />
          <rect x={18} y={13} width={2} height={1} fill={PINK} />
          <rect x={19} y={12} width={3} height={1} fill={PINK} />
          <rect x={21} y={13} width={2} height={1} fill={PINK} />
          {/* Cheeks + cheering open mouth */}
          <rect x={7} y={16} width={2} height={2} fill={BLUSH} />
          <rect x={23} y={16} width={2} height={2} fill={BLUSH} />
          <rect x={12} y={18} width={8} height={4} fill={PINK_DEEP} />
          <rect x={13} y={20} width={6} height={2} fill={PINK_LIGHT} />
        </g>
      )

    case 'loading':
      return (
        <g className="mascot-spin-orbital" style={{ transformOrigin: '16px 16px' }}>
          {/* Bent pill arc on bottom-left + trailing orbital dots */}
          <rect x={9} y={15} width={2} height={4} fill={PINK} />
          <rect x={10} y={18} width={2} height={3} fill={PINK} />
          <rect x={11} y={20} width={4} height={2} fill={PINK} />
          <rect x={14} y={21} width={4} height={2} fill={PINK} />
          <PixelDot x={15} y={8} size={3} fill={PINK} />
          <PixelDot x={20} y={10} size={3} fill={PINK} />
          <PixelDot x={22} y={15} size={3} fill={PINK} />
          <PixelDot x={20} y={20} size={3} fill={PINK_LIGHT} />
        </g>
      )

    case 'loading-ring':
      return (
        <g className="mascot-spin-orbital" style={{ transformOrigin: '16px 16px' }}>
          <PixelDot x={15} y={8} size={3} fill={PINK} />
          <rect x={19} y={10} width={2} height={2} fill={PINK_DEEP} />
          <PixelDot x={21} y={14} size={3} fill={PINK} />
          <rect x={19} y={19} width={2} height={2} fill={PINK_DEEP} />
          <PixelDot x={15} y={21} size={3} fill={PINK} />
          <rect x={11} y={19} width={2} height={2} fill={PINK_DEEP} />
          <PixelDot x={8} y={14} size={3} fill={BLUSH} />
          <rect x={11} y={10} width={2} height={2} fill={PINK_DEEP} />
        </g>
      )

    case 'wow':
      return (
        <g className="mascot-face-wow">
          {/* Raised brows */}
          <rect x={9} y={8} width={3} height={1} fill={PINK_DEEP} />
          <rect x={20} y={8} width={3} height={1} fill={PINK_DEEP} />
          {/* Wide pixel O eyes */}
          <rect x={8} y={11} width={5} height={5} fill={PINK} />
          <rect x={10} y={12} width={2} height={3} fill={BODY_DARK} />
          <rect x={10} y={12} width={1} height={1} fill="#FFFFFF" />

          <rect x={19} y={11} width={5} height={5} fill={PINK} />
          <rect x={21} y={12} width={2} height={3} fill={BODY_DARK} />
          <rect x={21} y={12} width={1} height={1} fill="#FFFFFF" />

          {/* Surprised O mouth */}
          <rect x={14} y={18} width={4} height={6} fill={PINK_DEEP} />
          <rect x={13} y={19} width={6} height={4} fill={PINK_DEEP} />
          <rect x={15} y={21} width={2} height={2} fill={PINK_LIGHT} />
        </g>
      )

    case 'wink':
    case 'host':
      return (
        <g className="mascot-face-wink">
          {/* Open left eye */}
          <rect x={10} y={12} width={3} height={4} fill={PINK} />
          <rect x={11} y={13} width={1} height={1} fill="#FFFFFF" />
          {/* Winking right eye */}
          <rect x={18} y={14} width={2} height={1} fill={PINK} />
          <rect x={19} y={13} width={3} height={1} fill={PINK} />
          <rect x={21} y={14} width={2} height={1} fill={PINK} />
          {/* Playful asymmetric smile */}
          <rect x={12} y={19} width={6} height={2} fill={PINK} />
          <rect x={18} y={18} width={2} height={2} fill={PINK} />
          <rect x={20} y={17} width={1} height={2} fill={PINK} />
        </g>
      )

    case 'success':
    case 'gift':
      return (
        <g className="mascot-face-success">
          {/* Starry 4-point sparkle eyes */}
          <g className="mascot-sparkle">
            <rect x={11} y={9} width={1} height={7} fill={PINK_LIGHT} />
            <rect x={8} y={12} width={7} height={1} fill={PINK_LIGHT} />
            <rect x={10} y={11} width={3} height={3} fill={PINK} />
            <rect x={11} y={12} width={1} height={1} fill="#FFFFFF" />

            <rect x={20} y={9} width={1} height={7} fill={PINK_LIGHT} />
            <rect x={17} y={12} width={7} height={1} fill={PINK_LIGHT} />
            <rect x={19} y={11} width={3} height={3} fill={PINK} />
            <rect x={20} y={12} width={1} height={1} fill="#FFFFFF" />
          </g>
          {/* Cheeks */}
          <rect x={6} y={16} width={3} height={2} fill={BLUSH} />
          <rect x={23} y={16} width={3} height={2} fill={BLUSH} />
          {/* Big open grin */}
          <rect x={11} y={18} width={10} height={4} fill={PINK_DEEP} />
          <rect x={12} y={22} width={8} height={2} fill={PINK_DEEP} />
          <rect x={13} y={21} width={6} height={2} fill={PINK_LIGHT} />
        </g>
      )
  }
}

function MascotPropsAndHands({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'thinking':
      return (
        <g className="mascot-qmark">
          {/* Pixel ? badge top right */}
          <rect x={32} y={-2} width={4} height={1} fill={PINK} />
          <rect x={31} y={-1} width={2} height={1} fill={PINK} />
          <rect x={35} y={-1} width={2} height={2} fill={PINK} />
          <rect x={33} y={1} width={2} height={2} fill={PINK} />
          <rect x={33} y={4} width={2} height={2} fill={PINK} />
        </g>
      )

    case 'umbrella':
      return (
        <g>
          {/* Raindrops */}
          <g className="mascot-rain">
            <rect x={-5} y={-4} width={1} height={3} fill={LAPIS_LIGHT} />
            <rect x={36} y={-2} width={1} height={3} fill={LAPIS_LIGHT} />
            <rect x={-7} y={14} width={1} height={3} fill={LAPIS} />
            <rect x={39} y={12} width={1} height={3} fill={LAPIS} />
          </g>
          {/* Pixel Umbrella held up by floating circle hand */}
          <g className="mascot-umbrella-bob">
            {/* Canopy */}
            <rect x={8} y={-10} width={18} height={2} fill={LAPIS} />
            <rect x={5} y={-8} width={24} height={2} fill={LAPIS} />
            <rect x={3} y={-6} width={28} height={2} fill={LAPIS_LIGHT} />
            <rect x={11} y={-10} width={4} height={6} fill={PINK} />
            <rect x={19} y={-10} width={4} height={6} fill={PINK} />
            {/* Tip */}
            <rect x={16} y={-12} width={2} height={2} fill={BODY_DARK} />
            {/* Handle going down right side to floating hand */}
            <rect x={33} y={-4} width={1} height={22} fill={BODY_DARK} />
            <rect x={31} y={18} width={3} height={1} fill={BODY_DARK} />
            <rect x={31} y={17} width={1} height={1} fill={BODY_DARK} />
            {/* Floating circle hand gripping umbrella handle */}
            <FloatingHand cx={33} cy={14} />
          </g>
          <FloatingHand cx={-4} cy={20} className="mascot-hand-idle" />
        </g>
      )

    case 'hello':
      return (
        <g>
          {/* One playful waving floating circle hand */}
          <FloatingHand cx={36} cy={10} className="mascot-hand-wave" />
        </g>
      )

    case 'success':
      return (
        <g>
          {/* Two cheering floating hands + pixel confetti */}
          <FloatingHand cx={-4} cy={10} className="mascot-hand-wave" />
          <FloatingHand cx={36} cy={10} className="mascot-hand-wave" />
          <rect x={-5} y={-2} width={2} height={2} fill={TOPAZ} className="mascot-sparkle" />
          <rect x={35} y={-3} width={2} height={2} fill={SAGE} className="mascot-sparkle" />
          <rect x={16} y={-7} width={2} height={2} fill={PINK} className="mascot-sparkle" />
        </g>
      )

    case 'host':
      return (
        <g>
          {/* VIP Early Adopter badge card held by hovering hands */}
          <FloatingHand cx={-4} cy={18} className="mascot-hand-idle" />
          <g className="mascot-hand-wave">
            <rect x={31} y={5} width={10} height={12} fill={BODY_DARK} />
            <rect x={32} y={6} width={8} height={10} fill={TOPAZ} />
            <rect x={34} y={8} width={4} height={4} fill={BODY_DARK} />
            <rect x={35} y={9} width={2} height={2} fill={PINK} />
            <rect x={33} y={13} width={6} height={1} fill={BODY_DARK} />
            <FloatingHand cx={34} cy={18} />
          </g>
        </g>
      )

    case 'librarian':
      return (
        <g>
          {/* Open pixel docs book held by two floating circle hands */}
          <g className="mascot-hand-idle">
            <rect x={28} y={12} width={13} height={10} fill={BODY_DARK} />
            <rect x={29} y={13} width={5} height={8} fill={PAPER} />
            <rect x={35} y={13} width={5} height={8} fill={PAPER} />
            <rect x={30} y={15} width={3} height={1} fill={LAPIS} />
            <rect x={30} y={17} width={3} height={1} fill={PINK} />
            <rect x={36} y={15} width={3} height={1} fill={BODY_DARK} />
            <rect x={36} y={17} width={2} height={1} fill={SAGE} />
            <FloatingHand cx={29} cy={23} />
            <FloatingHand cx={39} cy={23} />
          </g>
        </g>
      )

    case 'mechanic':
      return (
        <g>
          {/* Pixel wrench + floating circle hands */}
          <FloatingHand cx={-4} cy={18} className="mascot-hand-idle" />
          <g className="mascot-wrench-turn" style={{ transformOrigin: '35px 14px' }}>
            <rect x={34} y={8} width={2} height={12} fill={LAPIS_LIGHT} />
            <rect x={32} y={5} width={6} height={4} fill={LAPIS} />
            <rect x={34} y={5} width={2} height={2} fill="#FFFFFF" />
            <FloatingHand cx={35} cy={19} />
          </g>
        </g>
      )

    case 'navigator':
      return (
        <g>
          {/* Compass / pointer badge */}
          <FloatingHand cx={-4} cy={16} className="mascot-hand-idle" />
          <g className="mascot-hand-wave">
            <rect x={31} y={6} width={9} height={9} fill={BODY_DARK} />
            <rect x={32} y={7} width={7} height={7} fill={PAPER} />
            <rect x={35} y={8} width={2} height={3} fill={PINK} />
            <rect x={34} y={10} width={2} height={3} fill={LAPIS} />
            <FloatingHand cx={35} cy={17} />
          </g>
        </g>
      )

    case 'gift':
      return (
        <g>
          {/* Pixel gift box held by two hovering hands */}
          <g className="mascot-hand-wave">
            <rect x={30} y={10} width={11} height={10} fill={PINK} />
            <rect x={29} y={9} width={13} height={3} fill={PINK_LIGHT} />
            <rect x={34} y={9} width={3} height={11} fill={LAPIS} />
            <rect x={32} y={7} width={3} height={2} fill={LAPIS_LIGHT} />
            <rect x={36} y={7} width={3} height={2} fill={LAPIS_LIGHT} />
            <FloatingHand cx={31} cy={21} />
            <FloatingHand cx={40} cy={21} />
          </g>
        </g>
      )

    case 'billing':
      return (
        <g>
          {/* Crisp Pro card held by floating hands */}
          <FloatingHand cx={-4} cy={19} className="mascot-hand-idle" />
          <g className="mascot-hand-idle">
            <rect x={30} y={10} width={12} height={8} fill={BODY_DARK} />
            <rect x={30} y={12} width={12} height={2} fill={LAPIS} />
            <rect x={32} y={15} width={4} height={1} fill={PINK} />
            <rect x={38} y={15} width={2} height={1} fill={SAGE} />
            <FloatingHand cx={35} cy={20} />
          </g>
        </g>
      )

    case 'typing':
      return (
        <g>
          {/* Tiny retro pixel keyboard beneath mascot + rapidly tapping floating hands */}
          <rect x={4} y={28} width={24} height={5} fill={BODY_DARK} />
          <rect x={5} y={29} width={22} height={3} fill="#2B2C32" />
          <rect x={6} y={30} width={3} height={1} fill={PINK_LIGHT} />
          <rect x={10} y={30} width={3} height={1} fill={LAPIS_LIGHT} />
          <rect x={14} y={30} width={4} height={1} fill={PINK} />
          <rect x={19} y={30} width={3} height={1} fill={LAPIS_LIGHT} />
          <rect x={23} y={30} width={3} height={1} fill={SAGE} />
          <FloatingHand cx={7} cy={26} className="mascot-type-left" />
          <FloatingHand cx={25} cy={26} className="mascot-type-right" />
        </g>
      )

    case 'radar':
      return (
        <g>
          {/* Pixel radar dish + pulsing live ping arcs */}
          <FloatingHand cx={-4} cy={19} className="mascot-hand-idle" />
          <g>
            <rect x={33} y={12} width={2} height={8} fill={BODY_DARK} />
            <rect x={31} y={7} width={6} height={5} fill={LAPIS} />
            <rect x={32} y={8} width={4} height={3} fill={PAPER} />
            <rect x={33} y={9} width={2} height={1} fill={SAGE} />
            <g className="mascot-radar-pulse">
              <rect x={37} y={3} width={2} height={2} fill={SAGE} />
              <rect x={39} y={5} width={2} height={2} fill={SAGE} />
              <rect x={38} y={0} width={2} height={1} fill={LAPIS_LIGHT} />
              <rect x={41} y={3} width={1} height={3} fill={LAPIS_LIGHT} />
            </g>
            <FloatingHand cx={34} cy={21} className="mascot-hand-idle" />
          </g>
        </g>
      )

    case 'megaphone':
      return (
        <g>
          {/* Pixel megaphone held by floating hand + broadcast wave ticks */}
          <FloatingHand cx={-4} cy={14} className="mascot-hand-wave" />
          <g className="mascot-hand-idle">
            <rect x={31} y={12} width={3} height={4} fill={BODY_DARK} />
            <rect x={34} y={10} width={3} height={8} fill={PINK} />
            <rect x={37} y={8} width={3} height={12} fill={PINK_LIGHT} />
            <rect x={32} y={16} width={2} height={4} fill={BODY_DARK} />
            <g className="mascot-megaphone-wave">
              <rect x={41} y={9} width={2} height={2} fill={TOPAZ} />
              <rect x={42} y={13} width={2} height={2} fill={LAPIS_LIGHT} />
              <rect x={41} y={17} width={2} height={2} fill={SAGE} />
            </g>
            <FloatingHand cx={33} cy={21} />
          </g>
        </g>
      )

    default:
      return null
  }
}

function moodNeedsProps(mood: MascotMood, showHands?: boolean): boolean {
  if (showHands === false) return false
  return [
    'thinking',
    'umbrella',
    'hello',
    'success',
    'host',
    'librarian',
    'mechanic',
    'navigator',
    'gift',
    'billing',
    'typing',
    'radar',
    'megaphone',
  ].includes(mood)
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
  const [hovered, setHovered] = React.useState(false)
  const [cycleIndex, setCycleIndex] = React.useState<number | null>(null)

  const activeMood: MascotMood = cycleIndex !== null
    ? INTERACTIVE_CYCLE[cycleIndex % INTERACTIVE_CYCLE.length]
    : hovered && hoverMood
      ? hoverMood
      : mood

  const withProps = moodNeedsProps(activeMood, showHands)
  const viewBox = withProps ? '-10 -14 54 48' : '0 0 32 32'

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
        shapeRendering="crispEdges"
        className={cn(
          'h-full w-full overflow-visible',
          activeMood !== 'loading' && activeMood !== 'loading-ring' && 'mascot-float',
        )}
      >
        {/* Outer Flamingo Pink pixel rim */}
        <g>
          {CIRCLE_ROWS.map((row) => (
            <rect
              key={`r-${row.y}`}
              x={row.x}
              y={row.y}
              width={row.w}
              height={1}
              fill={pro ? TOPAZ : PINK}
            />
          ))}
          {/* Inner dark pixel body */}
          {INNER_ROWS.map((row) => (
            <rect
              key={`i-${row.y}`}
              x={row.x}
              y={row.y}
              width={row.w}
              height={1}
              fill={BODY_DARK}
            />
          ))}
          {/* Subtle top inner bevel */}
          <rect x={11} y={3} width={10} height={1} fill="#2A2B30" />
        </g>

        <g key={activeMood} className="mascot-face-transition">
          <MascotFace mood={activeMood} />
        </g>
        {withProps ? <MascotPropsAndHands mood={activeMood} /> : null}
      </svg>
    </span>
  )
}

const SHOWCASE_MOODS: ReadonlyArray<{ mood: MascotMood; label: string; caption: string }> = [
  { mood: 'idle', label: 'IDLE', caption: 'Logo at rest' },
  { mood: 'hello', label: 'HELLO!', caption: 'Waving hi' },
  { mood: 'happy', label: 'HAPPY', caption: 'Zero bugs' },
  { mood: 'thinking', label: 'THINKING', caption: 'Clustering MRR' },
  { mood: 'typing', label: 'MCP CODE', caption: 'Typing specs' },
  { mood: 'radar', label: 'RADAR', caption: 'Verifying live' },
  { mood: 'megaphone', label: 'CHANGELOG', caption: 'Announcing' },
  { mood: 'loading', label: 'LOADING', caption: 'Orbital morph' },
  { mood: 'umbrella', label: 'RAINY DAY', caption: 'Bug shelter' },
  { mood: 'wink', label: 'WINK', caption: 'PR merged' },
  { mood: 'success', label: 'SHIPPED!', caption: 'Loop closed' },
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
    }, 2600)
    return () => window.clearInterval(timer)
  }, [autoPlay])

  const active = SHOWCASE_MOODS.find((item) => item.mood === selected) || SHOWCASE_MOODS[0]

  return (
    <div className={cn('border border-border bg-card shadow-[var(--shadow-card)]', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-raised px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
          <span className="h-2 w-2 bg-flamingo" />
          <span>LIVING LOGO MASCOT</span>
        </div>
        <span className="font-mono text-[11px] text-lapis">
          {active.label} · {active.caption}
        </span>
      </div>
      <div className="grid items-center gap-5 p-5 sm:grid-cols-[120px_minmax(0,1fr)]">
        <div className="flex flex-col items-center justify-center border border-border bg-surface-soft p-4">
          <FeedbacksMascot
            mood={selected}
            size={84}
            interactive
            label={`feedbacks.dev mascot ${active.label}`}
          />
          <span className="mt-2 font-pixel text-[10px] tracking-[0.06em] text-foreground">
            {active.label}
          </span>
        </div>
        <div className="space-y-3">
          <p className="text-sm leading-6 text-muted-foreground">
            One bar and two dots that wake up across your product: morphing into a spinner while syncing, holding a tiny umbrella when bugs rain down, and celebrating when your AI agent closes the loop.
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
