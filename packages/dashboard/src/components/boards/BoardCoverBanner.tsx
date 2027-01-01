'use client'

import * as React from 'react'
import { GripHorizontal } from 'lucide-react'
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

function CoverHeadlineOverlay({
  text,
  textColor,
  posX,
  posY,
  lightSurface,
  scrim,
  onMove,
}: {
  text?: string
  textColor?: string
  posX?: number
  posY?: number
  lightSurface: boolean
  scrim?: boolean
  onMove?: (x: number, y: number) => void
}) {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = React.useState(false)
  const dragOriginRef = React.useRef<{
    startClientX: number
    startClientY: number
    startX: number
    startY: number
    width: number
    height: number
  } | null>(null)

  if (!text) return null

  const x = typeof posX === 'number' ? Math.max(8, Math.min(92, Math.round(posX))) : 50
  const y = typeof posY === 'number' ? Math.max(18, Math.min(82, Math.round(posY))) : 50
  const interactive = Boolean(onMove)

  return (
    <div
      ref={containerRef}
      className={cn(
        'pointer-events-none absolute inset-0 z-20',
        scrim && 'bg-black/25',
      )}
    >
      <div
        role={interactive ? 'slider' : undefined}
        aria-label={interactive ? 'Drag banner headline to reposition' : undefined}
        aria-valuetext={interactive ? `Horizontal ${x}%, Vertical ${y}%` : undefined}
        tabIndex={interactive ? 0 : undefined}
        onClick={interactive ? (e) => e.stopPropagation() : undefined}
        onKeyDown={
          interactive && onMove
            ? (e) => {
                if (e.key === 'ArrowLeft') { e.preventDefault(); onMove(Math.max(8, x - 3), y) }
                else if (e.key === 'ArrowRight') { e.preventDefault(); onMove(Math.min(92, x + 3), y) }
                else if (e.key === 'ArrowUp') { e.preventDefault(); onMove(x, Math.max(18, y - 4)) }
                else if (e.key === 'ArrowDown') { e.preventDefault(); onMove(x, Math.min(82, y + 4)) }
              }
            : undefined
        }
        onPointerDown={
          interactive && onMove
            ? (e) => {
                e.stopPropagation()
                e.preventDefault()
                const rect = containerRef.current?.getBoundingClientRect()
                if (!rect || rect.width <= 0 || rect.height <= 0) return
                e.currentTarget.setPointerCapture(e.pointerId)
                dragOriginRef.current = {
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  startX: x,
                  startY: y,
                  width: rect.width,
                  height: rect.height,
                }
                setDragging(true)
              }
            : undefined
        }
        onPointerMove={
          interactive && onMove
            ? (e) => {
                if (!dragOriginRef.current) return
                const { startClientX, startClientY, startX, startY, width, height } = dragOriginRef.current
                const nextX = Math.max(8, Math.min(92, Math.round(startX + ((e.clientX - startClientX) / width) * 100)))
                const nextY = Math.max(18, Math.min(82, Math.round(startY + ((e.clientY - startClientY) / height) * 100)))
                onMove(nextX, nextY)
              }
            : undefined
        }
        onPointerUp={
          interactive
            ? (e) => {
                if (dragOriginRef.current) {
                  dragOriginRef.current = null
                  setDragging(false)
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId)
                  }
                }
              }
            : undefined
        }
        onPointerCancel={() => {
          dragOriginRef.current = null
          setDragging(false)
        }}
        style={{
          left: `${x}%`,
          top: `${y}%`,
          transform: 'translate(-50%, -50%)',
        }}
        className={cn(
          'group/headline absolute max-w-[86%] select-none px-2.5 py-1 transition-shadow',
          interactive &&
            'pointer-events-auto touch-none cursor-grab border border-dashed border-transparent hover:border-white/75 hover:bg-black/25 active:cursor-grabbing focus-visible:border-lapis focus-visible:outline-none',
          dragging && 'border-lapis bg-black/45 shadow-lg',
        )}
      >
        {interactive ? (
          <span
            className={cn(
              'pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap border border-white/20 bg-[#171B22]/90 px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-[#FAF9F5] transition-opacity',
              dragging ? 'opacity-100' : 'opacity-0 group-hover/headline:opacity-100',
            )}
          >
            <GripHorizontal className="mr-1 inline h-2.5 w-2.5 align-middle" />
            {dragging ? `X ${x}% · Y ${y}%` : 'Grab & move'}
          </span>
        ) : null}
        <p
          className={cn(
            'truncate font-display text-lg font-bold tracking-[-0.02em] sm:text-2xl',
            ((!lightSurface && !textColor) || Boolean(scrim)) && 'drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]',
          )}
          style={{
            color:
              textColor && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(textColor)
                ? textColor
                : (lightSurface ? '#18181B' : '#FAF9F5'),
          }}
        >
          {text}
        </p>
      </div>
    </div>
  )
}

function EmojiPatternSurface({
  emoji,
  bg,
  isMini,
  dimmed,
  emojiOpacity,
}: {
  emoji: string
  bg: string
  isMini: boolean
  dimmed?: boolean
  emojiOpacity?: number
}) {
  const glyph = (emoji || '🚀').trim().slice(0, 4)
  const cols = isMini ? 9 : 14
  const rows = isMini ? 2 : 3
  const resolvedOpacity =
    typeof emojiOpacity === 'number'
      ? Math.max(10, Math.min(100, emojiOpacity)) / 100
      : (dimmed ? 0.24 : 0.42)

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
              opacity: resolvedOpacity,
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
    </div>
  )
}

export function BoardCoverBanner({
  branding,
  presetOverride,
  height = 'default',
  className,
  onMoveHeadline,
}: {
  branding: BoardBranding
  presetOverride?: string
  height?: 'default' | 'mini'
  className?: string
  onMoveHeadline?: (x: number, y: number) => void
}) {
  const [imgFailed, setImgFailed] = React.useState(false)
  React.useEffect(() => {
    setImgFailed(false)
  }, [branding.coverImageUrl])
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
          fetchPriority={isMini ? undefined : 'high'}
          decoding={isMini ? 'async' : 'sync'}
          loading={isMini ? 'lazy' : 'eager'}
          style={{ objectPosition: customPosY !== null ? `50% ${customPosY}%` : '50% 50%' }}
          className="h-full w-full select-none object-cover"
          draggable={false}
        />
        <CoverHeadlineOverlay
          text={overlayText}
          textColor={branding.coverTextColor}
          posX={branding.coverTextX}
          posY={branding.coverTextY}
          lightSurface={false}
          scrim
          onMove={onMoveHeadline}
        />
      </div>
    )
  }

  if (coverType === 'emoji') {
    const emojiBg = branding.coverColor || '#EAF0FA'
    const light = emojiBg.startsWith('#') ? isLightHexColor(emojiBg) : true
    return (
      <div className={cn('relative w-full overflow-hidden border-b border-border', sizeClass, className)}>
        <EmojiPatternSurface
          emoji={branding.coverEmoji || '🚀'}
          bg={emojiBg}
          isMini={isMini}
          dimmed={Boolean(overlayText)}
          emojiOpacity={isMini ? undefined : branding.coverEmojiOpacity}
        />
        <CoverHeadlineOverlay
          text={overlayText}
          textColor={branding.coverTextColor}
          posX={branding.coverTextX}
          posY={branding.coverTextY}
          lightSurface={light}
          onMove={onMoveHeadline}
        />
      </div>
    )
  }

  if (coverType === 'solid') {
    const bg = branding.coverColor || branding.accentColor || '#346BCB'
    const isLight = isLightHexColor(bg)

    return (
      <div
        className={cn('relative w-full overflow-hidden border-b border-border', sizeClass, className)}
        style={{
          backgroundColor: bg,
          backgroundImage: isLight
            ? 'radial-gradient(rgba(26,26,26,0.08) 1px, transparent 1px)'
            : 'radial-gradient(rgba(250,249,245,0.14) 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }}
      >
        <CoverHeadlineOverlay
          text={overlayText}
          textColor={branding.coverTextColor}
          posX={branding.coverTextX}
          posY={branding.coverTextY}
          lightSurface={isLight}
          onMove={onMoveHeadline}
        />
      </div>
    )
  }

  if (preset.kind === 'emoji') {
    const light = preset.previewBg.startsWith('#') ? isLightHexColor(preset.previewBg) : true
    return (
      <div className={cn('relative w-full overflow-hidden border-b border-border', sizeClass, className)}>
        <EmojiPatternSurface
          emoji={preset.emoji || '🚀'}
          bg={preset.previewBg}
          isMini={isMini}
          dimmed={Boolean(overlayText)}
          emojiOpacity={isMini ? undefined : branding.coverEmojiOpacity}
        />
        <CoverHeadlineOverlay
          text={overlayText}
          textColor={branding.coverTextColor}
          posX={branding.coverTextX}
          posY={branding.coverTextY}
          lightSurface={light}
          onMove={onMoveHeadline}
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
        className={cn('relative w-full overflow-hidden border-b border-border', sizeClass, className)}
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
        <CoverHeadlineOverlay
          text={overlayText}
          textColor={branding.coverTextColor}
          posX={branding.coverTextX}
          posY={branding.coverTextY}
          lightSurface={lightWash}
          onMove={onMoveHeadline}
        />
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
        fetchPriority={isMini ? undefined : 'high'}
        decoding={isMini ? 'async' : 'sync'}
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
      <CoverHeadlineOverlay
        text={overlayText}
        textColor={branding.coverTextColor}
        posX={branding.coverTextX}
        posY={branding.coverTextY}
        lightSurface={false}
        scrim
        onMove={onMoveHeadline}
      />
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
          'relative z-30 flex shrink-0 items-center justify-center overflow-hidden border border-border bg-[#FCFCFA] p-0 shadow-[var(--shadow-card)] dark:bg-[#303540]',
          dims,
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={branding.logoUrl}
          alt={`${cleanName} logo`}
          onError={() => setLogoFailed(true)}
          className="block h-full w-full object-cover"
        />
      </div>
    )
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative z-30 flex shrink-0 items-center justify-center overflow-hidden whitespace-nowrap border border-border bg-[#FCFCFA] font-display font-bold leading-none tracking-tight text-foreground shadow-[var(--shadow-card)] dark:bg-[#303540]',
        dims,
        className,
      )}
      style={{ borderTopWidth: '3px', borderTopColor: accent }}
    >
      <span className="max-w-full truncate px-1">{fallbackGlyph}</span>
    </div>
  )
}
