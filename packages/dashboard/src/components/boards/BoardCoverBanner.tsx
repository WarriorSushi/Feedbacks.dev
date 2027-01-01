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
  const sizeClass = isMini ? 'h-16' : 'h-32 sm:h-40'
  const overlayText = !isMini ? branding.coverText?.trim() : undefined

  const customPosY = !isMini && typeof branding.coverPositionY === 'number'
    ? Math.max(0, Math.min(100, Math.round(branding.coverPositionY)))
    : null

  if (coverType === 'image' && branding.coverImageUrl && !imgFailed) {
    return (
      <div className={cn('relative w-full overflow-hidden border-b border-border bg-surface-inset', sizeClass, className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={branding.coverImageUrl}
          alt=""
          onError={() => setImgFailed(true)}
          style={{ objectPosition: customPosY !== null ? `50% ${customPosY}%` : '50% 50%' }}
          className="h-full w-full select-none object-cover"
          draggable={false}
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
    const isGradient = preset.previewBg.includes('gradient(')
    const lightWash =
      preset.id === 'color-ivory' ||
      preset.id === 'color-flamingo' ||
      preset.id === 'color-apricot-gradient' ||
      preset.id === 'color-nordic-mist' ||
      preset.id === 'color-sage-dew' ||
      preset.id === 'color-golden-sand' ||
      preset.id === 'color-seafoam-horizon' ||
      preset.id === 'color-blush-silk'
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

  const desktopSrc = preset.imageSrc || '/board-covers/thames-pastel.webp'
  const mobileSrc = preset.mobileImageSrc || desktopSrc

  return (
    <div
      className={cn('relative w-full overflow-hidden border-b border-border', sizeClass, className)}
      style={{ backgroundColor: preset.previewBg }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={isMini ? mobileSrc : desktopSrc}
        srcSet={!isMini && mobileSrc !== desktopSrc ? `${mobileSrc} 560w, ${desktopSrc} 1440w` : undefined}
        sizes={isMini ? '220px' : '(max-width: 768px) 100vw, 1440px'}
        alt=""
        loading={isMini ? 'lazy' : 'eager'}
        decoding="async"
        style={{
          objectPosition:
            customPosY !== null
              ? `50% ${customPosY}%`
              : (preset.objectPosition || '50% 45%'),
        }}
        className="h-full w-full select-none object-cover"
        draggable={false}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-black/10"
      />
      {overlayText ? (
        <div className="absolute inset-0 flex items-center bg-black/30 px-6">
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

export function clampBrandGlyph(raw: string | undefined): string {
  const trimmed = (raw || '').trim()
  if (!trimmed) return ''
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' })
    const graphemes = Array.from(segmenter.segment(trimmed), (entry) => entry.segment)
    if (graphemes.length === 0) return ''
    const first = graphemes[0]
    // Keep up to 2 short ASCII letters/digits (e.g. "AC"), or 1 emoji/symbol grapheme (e.g. "🚀")
    if (/^[A-Za-z0-9]$/.test(first) && graphemes[1] && /^[A-Za-z0-9]$/.test(graphemes[1])) {
      return `${first}${graphemes[1]}`
    }
    return first
  }
  const chars = Array.from(trimmed)
  if (/^[A-Za-z0-9]{2}/.test(trimmed)) return trimmed.slice(0, 2)
  return chars[0] || ''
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
  const clampedGlyph = clampBrandGlyph(branding.logoEmoji)
  const fallbackGlyph =
    clampedGlyph && clampedGlyph !== '◦'
      ? clampedGlyph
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
        'flex shrink-0 items-center justify-center overflow-hidden whitespace-nowrap border border-border bg-card font-display font-bold leading-none tracking-tight text-foreground shadow-[var(--shadow-card)]',
        dims,
        className,
      )}
      style={{ borderTopWidth: '3px', borderTopColor: accent }}
    >
      <span className="max-w-full truncate px-1">{fallbackGlyph}</span>
    </div>
  )
}
