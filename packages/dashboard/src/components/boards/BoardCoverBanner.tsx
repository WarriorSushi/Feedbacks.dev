'use client'

import * as React from 'react'
import {
  BOARD_COVER_PRESETS,
  DEFAULT_BOARD_COVER_PRESET,
  type BoardBranding,
} from '@/lib/public-board'
import { cn } from '@/lib/utils'

function isLightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const r = parseInt(full.slice(0, 2) || '234', 16)
  const g = parseInt(full.slice(2, 4) || '228', 16)
  const b = parseInt(full.slice(4, 6) || '211', 16)
  return 0.299 * r + 0.587 * g + 0.114 * b > 165
}

function PublicDomainArtSvg({ presetId }: { presetId: string }) {
  if (presetId === 'art-great-wave') {
    return (
      <svg viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <rect width="800" height="180" fill="#EAE4D3" />
        <circle cx="650" cy="52" r="30" fill="#D66853" opacity="0.82" />
        <path d="M0 132 Q130 68 260 122 T520 116 T800 124 L800 180 L0 180 Z" fill="#264653" />
        <path d="M0 152 Q160 98 320 144 T640 138 T800 148 L800 180 L0 180 Z" fill="#1D3557" />
        <path d="M85 112 Q145 78 205 108 M355 104 Q420 74 485 106 M605 108 Q660 84 720 112" stroke="#FAF9F5" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.78" />
      </svg>
    )
  }
  if (presetId === 'art-bauhaus') {
    return (
      <svg viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <rect width="800" height="180" fill="#F2EFE6" />
        <rect x="64" y="20" width="136" height="140" fill="#346BCB" />
        <circle cx="316" cy="90" r="62" fill="#E09F3E" />
        <polygon points="455,156 545,24 635,156" fill="#D64550" />
        <line x1="40" y1="90" x2="760" y2="90" stroke="#1F232B" strokeWidth="3" />
        <circle cx="696" cy="64" r="24" fill="none" stroke="#1F232B" strokeWidth="4" />
      </svg>
    )
  }
  if (presetId === 'art-starry-nocturne') {
    return (
      <svg viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <rect width="800" height="180" fill="#1D2538" />
        <path d="M30 58 C160 12, 270 106, 410 54 C540 6, 650 96, 780 44" stroke="#3B76E1" strokeWidth="7" strokeDasharray="14 8" fill="none" opacity="0.7" />
        <path d="M10 106 C170 64, 300 146, 460 96 C590 56, 690 128, 795 88" stroke="#60A5FA" strokeWidth="4" strokeDasharray="10 9" fill="none" opacity="0.5" />
        <circle cx="148" cy="46" r="14" fill="#F4C95D" opacity="0.9" />
        <circle cx="148" cy="46" r="24" fill="none" stroke="#F4C95D" strokeWidth="2" strokeDasharray="5 5" opacity="0.55" />
        <circle cx="634" cy="42" r="18" fill="#F4C95D" opacity="0.92" />
        <circle cx="430" cy="36" r="7" fill="#FAF9F5" opacity="0.8" />
      </svg>
    )
  }
  if (presetId === 'art-sunlit-horizon') {
    return (
      <svg viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="fbHorizonSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F4E6D6" />
            <stop offset="60%" stopColor="#E9C2A8" />
            <stop offset="100%" stopColor="#D79E87" />
          </linearGradient>
        </defs>
        <rect width="800" height="180" fill="url(#fbHorizonSky)" />
        <circle cx="400" cy="110" r="38" fill="#F6D07C" opacity="0.9" />
        <rect x="0" y="114" width="800" height="66" fill="#4C6B7C" opacity="0.72" />
        <path d="M290 126 H510 M330 140 H470 M360 154 H440" stroke="#FAF9F5" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
      </svg>
    )
  }
  if (presetId === 'art-monet-lilies') {
    return (
      <svg viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="fbPondGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#D9E8E3" />
            <stop offset="50%" stopColor="#C9DCE4" />
            <stop offset="100%" stopColor="#DCD8EB" />
          </linearGradient>
        </defs>
        <rect width="800" height="180" fill="url(#fbPondGrad)" />
        <ellipse cx="170" cy="112" rx="46" ry="15" fill="#5D8C7B" opacity="0.65" />
        <ellipse cx="174" cy="108" rx="11" ry="6" fill="#F3B0C3" opacity="0.9" />
        <ellipse cx="420" cy="72" rx="54" ry="17" fill="#4D7E6E" opacity="0.55" />
        <ellipse cx="418" cy="68" rx="13" ry="7" fill="#FAF9F5" opacity="0.92" />
        <ellipse cx="640" cy="126" rx="50" ry="16" fill="#5D8C7B" opacity="0.6" />
        <ellipse cx="642" cy="122" rx="12" ry="6" fill="#F3B0C3" opacity="0.88" />
        <path d="M60 46 Q210 38 350 48 M460 132 Q600 124 750 136" stroke="#FAF9F5" strokeWidth="2.5" fill="none" opacity="0.55" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <rect width="800" height="180" fill="#F0EDE2" />
      <path d="M120 170 Q240 86 410 30" stroke="#2D6A4F" strokeWidth="3.5" fill="none" />
      <ellipse cx="220" cy="108" rx="34" ry="15" transform="rotate(-28 220 108)" fill="#52B788" opacity="0.65" />
      <ellipse cx="292" cy="76" rx="36" ry="15" transform="rotate(22 292 76)" fill="#40916C" opacity="0.72" />
      <ellipse cx="360" cy="48" rx="30" ry="13" transform="rotate(-18 360 48)" fill="#2D6A4F" opacity="0.78" />
      <path d="M500 172 Q600 94 710 42" stroke="#2D6A4F" strokeWidth="3" fill="none" opacity="0.8" />
      <ellipse cx="595" cy="100" rx="32" ry="14" transform="rotate(-25 595 100)" fill="#74C69D" opacity="0.65" />
      <ellipse cx="662" cy="64" rx="28" ry="12" transform="rotate(20 662 64)" fill="#40916C" opacity="0.7" />
    </svg>
  )
}

function EmojiPatternSurface({
  emoji,
  bg,
  isMini,
  overlayText,
}: {
  emoji: string
  bg: string
  isMini: boolean
  overlayText?: string
}) {
  const glyph = (emoji || '🚀').trim().slice(0, 4)
  const light = bg.startsWith('#') ? isLightHexColor(bg) : true
  const cols = isMini ? 9 : 14
  const rows = isMini ? 2 : 3

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden"
      style={{ background: bg }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex flex-col justify-around overflow-hidden select-none"
      >
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className="flex items-center justify-around whitespace-nowrap"
            style={{
              transform: rowIdx % 2 === 1 ? 'translateX(18px)' : undefined,
              opacity: overlayText ? 0.24 : 0.42,
              fontSize: isMini ? '12px' : '22px',
            }}
          >
            {Array.from({ length: cols }).map((__, colIdx) => (
              <span
                key={colIdx}
                style={{
                  transform: `rotate(${(colIdx + rowIdx) % 2 === 0 ? -8 : 8}deg)`,
                  display: 'inline-block',
                }}
              >
                {glyph}
              </span>
            ))}
          </div>
        ))}
      </div>
      {overlayText ? (
        <div className="relative z-10 mx-auto w-full max-w-4xl px-5 sm:px-8">
          <p
            className="truncate font-display text-lg font-bold tracking-[-0.02em] sm:text-2xl"
            style={{ color: light ? '#18181B' : '#FAF9F5' }}
          >
            {overlayText}
          </p>
        </div>
      ) : null}
    </div>
  )
}

export function BoardCoverBanner({
  branding,
  presetOverride,
  height = 'default',
  className,
}: {
  branding: BoardBranding
  presetOverride?: string
  height?: 'default' | 'mini'
  className?: string
}) {
  const [imgFailed, setImgFailed] = React.useState(false)
  const coverType = presetOverride ? 'preset' : (branding.coverType || 'preset')
  if (coverType === 'none' && !presetOverride) return null

  const presetId = presetOverride || branding.coverPreset || DEFAULT_BOARD_COVER_PRESET
  const preset = BOARD_COVER_PRESETS.find((item) => item.id === presetId) || BOARD_COVER_PRESETS[0]
  const isMini = height === 'mini'
  const sizeClass = isMini ? 'h-12' : 'h-24 sm:h-32'
  const overlayText = !isMini ? branding.coverText?.trim() : undefined

  if (coverType === 'image' && branding.coverImageUrl && !imgFailed) {
    return (
      <div className={cn('relative w-full overflow-hidden border-b border-border bg-surface-inset', sizeClass, className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={branding.coverImageUrl}
          alt=""
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
        {overlayText ? (
          <div className="absolute inset-0 flex items-center bg-black/35 px-6">
            <div className="mx-auto w-full max-w-4xl">
              <p className="max-w-3xl truncate font-display text-lg font-bold tracking-tight text-[#FAF9F5] drop-shadow sm:text-2xl">
                {overlayText}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    )
  }

  if (coverType === 'emoji') {
    return (
      <div className={cn('relative w-full overflow-hidden border-b border-border', sizeClass, className)}>
        <EmojiPatternSurface
          emoji={branding.coverEmoji || '🚀'}
          bg={branding.coverColor || '#EAF0FA'}
          isMini={isMini}
          overlayText={overlayText}
        />
      </div>
    )
  }

  if (coverType === 'solid') {
    const bg = branding.coverColor || branding.accentColor || '#346BCB'
    const isLight = isLightHexColor(bg)

    return (
      <div
        className={cn('relative flex w-full items-center overflow-hidden border-b border-border px-5 sm:px-8', sizeClass, className)}
        style={{
          backgroundColor: bg,
          backgroundImage: isLight
            ? 'radial-gradient(rgba(26,26,26,0.08) 1px, transparent 1px)'
            : 'radial-gradient(rgba(250,249,245,0.14) 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }}
      >
        {overlayText ? (
          <div className="mx-auto w-full max-w-4xl">
            <p
              className="truncate font-display text-lg font-bold tracking-[-0.02em] sm:text-2xl"
              style={{ color: isLight ? '#18181B' : '#FAF9F5' }}
            >
              {overlayText}
            </p>
          </div>
        ) : null}
      </div>
    )
  }

  if (preset.kind === 'emoji') {
    return (
      <div className={cn('relative w-full overflow-hidden border-b border-border', sizeClass, className)}>
        <EmojiPatternSurface
          emoji={preset.emoji || '🚀'}
          bg={preset.previewBg}
          isMini={isMini}
          overlayText={overlayText}
        />
      </div>
    )
  }

  if (preset.kind === 'color') {
    const isGradient = preset.previewBg.startsWith('linear-gradient')
    const lightWash =
      preset.id === 'color-ivory' ||
      preset.id === 'color-flamingo' ||
      preset.id === 'color-apricot-gradient'
    return (
      <div
        className={cn('relative flex w-full items-center overflow-hidden border-b border-border px-5 sm:px-8', sizeClass, className)}
        style={
          isGradient
            ? { background: preset.previewBg }
            : {
                backgroundColor: preset.previewBg,
                backgroundImage: lightWash
                  ? 'radial-gradient(rgba(26,26,26,0.09) 1px, transparent 1px)'
                  : 'radial-gradient(rgba(250,249,245,0.12) 1px, transparent 1px)',
                backgroundSize: '14px 14px',
              }
        }
      >
        {overlayText ? (
          <div className="mx-auto w-full max-w-4xl">
            <p
              className="truncate font-display text-lg font-bold tracking-[-0.02em] sm:text-2xl"
              style={{ color: lightWash ? '#18181B' : '#FAF9F5' }}
            >
              {overlayText}
            </p>
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <div className={cn('relative w-full overflow-hidden border-b border-border', sizeClass, className)}>
      <PublicDomainArtSvg presetId={preset.id} />
      {overlayText ? (
        <div className="absolute inset-0 flex items-center bg-black/25 px-6">
          <div className="mx-auto w-full max-w-4xl">
            <p className="truncate font-display text-lg font-bold tracking-tight text-[#FAF9F5] drop-shadow sm:text-2xl">
              {overlayText}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function BoardBrandMark({
  branding,
  name,
  size = 'lg',
  className,
}: {
  branding: BoardBranding
  name: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const [logoFailed, setLogoFailed] = React.useState(false)
  React.useEffect(() => {
    setLogoFailed(false)
  }, [branding.logoUrl])

  const dims =
    size === 'sm'
      ? 'h-10 w-10 text-sm'
      : size === 'md'
        ? 'h-11 w-11 text-base'
        : 'h-14 w-14 text-xl sm:h-16 sm:w-16 sm:text-2xl'

  const cleanName = (name || 'Product').trim()
  const fallbackGlyph =
    branding.logoEmoji && branding.logoEmoji !== '◦'
      ? branding.logoEmoji
      : cleanName.slice(0, 2).toUpperCase()
  const accent = branding.accentColor && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(branding.accentColor)
    ? branding.accentColor
    : '#346BCB'

  if (branding.logoUrl && !logoFailed) {
    return (
      <div
        className={cn(
          'flex shrink-0 items-center justify-center overflow-hidden border border-border bg-card p-1.5 shadow-[var(--shadow-card)]',
          dims,
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={branding.logoUrl}
          alt={`${cleanName} logo`}
          onError={() => setLogoFailed(true)}
          className="h-full w-full object-contain"
        />
      </div>
    )
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center border border-border bg-card font-display font-bold tracking-tight text-foreground shadow-[var(--shadow-card)]',
        dims,
        className,
      )}
      style={{ borderTopWidth: '3px', borderTopColor: accent }}
    >
      {fallbackGlyph}
    </div>
  )
}
