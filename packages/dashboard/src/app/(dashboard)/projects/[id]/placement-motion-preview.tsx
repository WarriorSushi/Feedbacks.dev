'use client'

import * as React from 'react'
import { MousePointerClick, Play, RotateCcw, Square } from 'lucide-react'
import type { EmbedMode, SavedWidgetConfig, WidgetPosition } from '@feedbacks/shared'
import { cn } from '@/lib/utils'
import type { PreviewBackdrop } from './widget-form-preview'

type MotionPhase = 'idle' | 'move' | 'click' | 'open'

interface CursorCoords {
  startX: string
  startY: string
  targetX: string
  targetY: string
}

function cursorTarget(mode: EmbedMode, position: WidgetPosition): CursorCoords {
  const isLeft = position.endsWith('left')
  const isTop = position.startsWith('top')

  if (mode === 'trigger') {
    return { startX: '52%', startY: '58%', targetX: '87%', targetY: '8%' }
  }
  if (mode === 'sidebar-tab') {
    return isLeft
      ? { startX: '48%', startY: '54%', targetX: '3.5%', targetY: '57%' }
      : { startX: '52%', startY: '54%', targetX: '96.5%', targetY: '57%' }
  }
  if (mode === 'inline') {
    return { startX: '44%', startY: '36%', targetX: '56%', targetY: '70%' }
  }
  if (isTop && isLeft) {
    return { startX: '54%', startY: '62%', targetX: '14%', targetY: '23%' }
  }
  if (isTop) {
    return { startX: '46%', startY: '62%', targetX: '86%', targetY: '23%' }
  }
  if (isLeft) {
    return { startX: '54%', startY: '48%', targetX: '14%', targetY: '87%' }
  }
  return { startX: '46%', startY: '48%', targetX: '86%', targetY: '87%' }
}

interface PlacementMotionPreviewProps {
  config: SavedWidgetConfig
  backdrop: PreviewBackdrop
  compact?: boolean
  hideHeader?: boolean
}

function parseHexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  if (full.length !== 6) return [250, 249, 245]
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number]
}

function isDarkHex(hex: string): boolean {
  const [r, g, b] = parseHexToRgb(hex).map((v) => v / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b <= 0.28
}

function validHex(value: string | undefined, fallback: string): string {
  return value && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ? value : fallback
}

function isLightColor(hex: string): boolean {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  if (full.length !== 6) return false
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.62
}

function positionLabel(mode: EmbedMode, position: WidgetPosition): string {
  if (mode === 'inline') return 'Inline section'
  if (mode === 'trigger') return 'Custom trigger'
  if (mode === 'sidebar-tab') {
    return position.endsWith('left') ? 'Edge tab · Left edge' : 'Edge tab · Right edge'
  }
  if (mode === 'drawer') {
    return position.endsWith('left') ? 'Drawer · Left edge' : 'Drawer · Right edge'
  }
  const corner =
    position === 'bottom-left'
      ? 'Bottom left'
      : position === 'top-right'
        ? 'Top right'
        : position === 'top-left'
          ? 'Top left'
          : 'Bottom right'
  return mode === 'popover' ? `Popover · ${corner}` : `Modal · ${corner}`
}

function behaviorCaption(mode: EmbedMode): string {
  switch (mode) {
    case 'popover':
      return 'Cursor clicks launcher; card springs up without dimming the page.'
    case 'drawer':
      return 'Screen dims and full-height panel glides in from the selected edge.'
    case 'sidebar-tab':
      return 'Screen dims as the pinned edge tab slides open into the panel.'
    case 'inline':
      return 'Embedded directly in your page column with no backdrop overlay.'
    case 'trigger':
      return 'Cursor clicks your navbar button, screen dims, dialog opens.'
    default:
      return 'Cursor clicks launcher, screen dims, centered modal scales in.'
  }
}

export function PlacementMotionPreview({
  config,
  backdrop,
  compact = false,
  hideHeader = false,
}: PlacementMotionPreviewProps) {
  const mode: EmbedMode = config.embedMode || 'modal'
  const position: WidgetPosition = config.position || 'bottom-right'
  const primary = validHex(config.primaryColor, '#346BCB')
  const primaryFg = isLightColor(primary) ? '#171923' : '#FAF9F5'
  const buttonText = (config.buttonText?.trim() || 'Feedback').slice(0, 14)
  const formTitle = (config.formTitle?.trim() || 'Send Feedback').slice(0, 22)
  const triggerSelector = config.target?.trim() || '#feedback-button'

  const isLeft = position.endsWith('left')
  const isTop = position.startsWith('top')
  const isDark = backdrop === 'dark'
  const preset = config.stylePreset || 'rounded'
  const configuredBg =
    config.backgroundColor && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(config.backgroundColor)
      ? config.backgroundColor
      : preset === 'dark'
        ? '#262B38'
        : preset === 'terminal'
          ? '#1C2026'
          : null
  const formIsDark = configuredBg ? isDarkHex(configuredBg) : isDark

  const [prefersReducedMotion, setPrefersReducedMotion] = React.useState(false)
  const [phase, setPhase] = React.useState<MotionPhase>('open')
  const [replayKey, setReplayKey] = React.useState(0)

  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setPrefersReducedMotion(mq.matches)
    const onChange = (event: MediaQueryListEvent) => setPrefersReducedMotion(event.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  React.useEffect(() => {
    if (prefersReducedMotion) {
      setPhase('open')
      return
    }
    setPhase('idle')
    const moveTimer = window.setTimeout(() => setPhase('move'), 160)
    const clickTimer = window.setTimeout(() => setPhase('click'), 660)
    const openTimer = window.setTimeout(() => setPhase('open'), 940)
    return () => {
      window.clearTimeout(moveTimer)
      window.clearTimeout(clickTimer)
      window.clearTimeout(openTimer)
    }
  }, [mode, position, replayKey, prefersReducedMotion])

  const isOpen = phase === 'open'
  const isClick = phase === 'click'
  const hasBackdropOverlay =
    mode === 'modal' || mode === 'drawer' || mode === 'sidebar-tab' || mode === 'trigger'
  const cursor = cursorTarget(mode, position)

  const handleToggle = () => {
    setPhase((current) => (current === 'open' ? 'idle' : 'open'))
  }

  const handleReplay = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    setReplayKey((k) => k + 1)
  }

  const cornerClass = cn(
    isTop ? 'top-2.5' : 'bottom-2.5',
    isLeft ? 'left-2.5' : 'right-2.5',
  )

  const popoverOrigin = `${isTop ? 'top' : 'bottom'} ${isLeft ? 'left' : 'right'}`

  const MiniFormSurface = ({ compact: miniCompact = false }: { compact?: boolean }) => (
    <div
      className={cn(
        'flex flex-col gap-1.5 rounded-[7px] border shadow-lg',
        formIsDark
          ? 'border-[#404754] bg-[#2D333F] text-[#F5F4EE]'
          : 'border-[#D5D3C9] bg-[#FAF9F5] text-[#171923]',
        miniCompact ? 'p-2' : 'p-2.5',
      )}
      style={configuredBg ? { backgroundColor: configuredBg } : undefined}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[10px] font-semibold tracking-tight">{formTitle}</span>
        <span
          aria-hidden="true"
          className={cn('text-[10px] leading-none', formIsDark ? 'text-zinc-400' : 'text-zinc-500')}
        >
          &times;
        </span>
      </div>
      <div
        className={cn(
          'rounded-[4px] border',
          miniCompact ? 'h-6' : 'h-8',
          formIsDark ? 'border-[#3E4554] bg-[#1F232C]' : 'border-[#DFDDD4] bg-[#F1F0EA]',
        )}
      />
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex gap-1">
          <span className={cn('h-1.5 w-6 rounded-full', formIsDark ? 'bg-[#464E5F]' : 'bg-[#DDDBD2]')} />
          <span className={cn('h-1.5 w-4 rounded-full', formIsDark ? 'bg-[#464E5F]' : 'bg-[#DDDBD2]')} />
        </div>
        <span
          className="h-3.5 rounded-[4px] px-2 text-[8.5px] font-semibold leading-[14px]"
          style={{ backgroundColor: primary, color: primaryFg }}
        >
          Send
        </span>
      </div>
    </div>
  )

  return (
    <div className={cn('space-y-2.5', !compact && 'border-t border-border/80 pt-3.5')}>
      {!hideHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground">
              {compact ? positionLabel(mode, position) : 'Where it appears on your site'}
            </p>
            {!compact ? (
              <p className="truncate font-mono text-[10.5px] text-muted-foreground">
                {positionLabel(mode, position)}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggle}
              aria-pressed={isOpen}
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[6px] border border-border bg-card px-2 text-[11px] font-medium text-foreground shadow-[0_1px_2px_rgba(23,25,35,0.05)] transition-colors hover:border-lapis/50 hover:bg-lapis-soft/45"
            >
              {isOpen ? <Square className="h-2.5 w-2.5 fill-current text-muted-foreground" /> : <Play className="h-2.5 w-2.5 fill-current text-lapis" />}
              <span>{isOpen ? 'Close' : 'Open'}</span>
            </button>
            <button
              type="button"
              onClick={handleReplay}
              aria-label="Replay placement animation"
              title="Replay placement animation"
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[6px] border border-border bg-card px-2 text-[11px] font-medium text-muted-foreground shadow-[0_1px_2px_rgba(23,25,35,0.05)] transition-colors hover:border-lapis/50 hover:bg-lapis-soft/45 hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Replay</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Live Animated Mini Browser / SaaS App Window */}
      <div
        role="button"
        tabIndex={0}
        onClick={handleToggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            handleToggle()
          }
        }}
        aria-label={`Animated ${mode} placement preview. Click to ${isOpen ? 'close' : 'open'}.`}
        className={cn(
          'widget-theme-preview group relative w-full cursor-pointer select-none overflow-hidden rounded-[8px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          compact ? 'h-[184px]' : 'h-[208px]',
          isDark
            ? 'border-[#3A4150] bg-[#1D212A]'
            : 'border-[#D4D2C7] bg-[#F2F1EC]',
        )}
      >
        {/* Mock Browser & SaaS App Top Chrome */}
        <div
          className={cn(
            'relative z-10 flex h-7 items-center gap-2 border-b px-2.5',
            isDark
              ? 'border-[#353C4A] bg-[#272C37]'
              : 'border-[#DCDAD0] bg-[#FAF9F5]',
          )}
        >
          <div className="flex shrink-0 items-center gap-1" aria-hidden="true">
            <span className={cn('h-1.5 w-1.5 rounded-full', isDark ? 'bg-zinc-600' : 'bg-zinc-300')} />
            <span className={cn('h-1.5 w-1.5 rounded-full', isDark ? 'bg-zinc-600' : 'bg-zinc-300')} />
            <span className={cn('h-1.5 w-1.5 rounded-full', isDark ? 'bg-zinc-600' : 'bg-zinc-300')} />
          </div>
          <div
            className={cn(
              'hidden h-3.5 max-w-[116px] flex-1 items-center rounded-[4px] px-1.5 font-mono text-[8px] sm:flex',
              isDark ? 'bg-[#1D212A] text-zinc-400' : 'bg-[#EFEEE8] text-zinc-500',
            )}
          >
            yourapp.com/app
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <span className={cn('h-1.5 w-7 rounded-full', isDark ? 'bg-[#3C4353]' : 'bg-[#E2E0D7]')} />
            {mode === 'trigger' ? (
              <span className="relative inline-flex items-center">
                {isClick ? (
                  <span
                    aria-hidden="true"
                    className="placement-pulse-ring pointer-events-none absolute -inset-1 rounded-[5px] border-2"
                    style={{ borderColor: primary }}
                  />
                ) : null}
                <span
                  className="inline-flex h-4 items-center gap-1 rounded-[4px] border px-1.5 text-[8.5px] font-semibold transition-transform duration-200"
                  style={{
                    borderColor: primary,
                    backgroundColor: isClick || isOpen ? primary : `${primary}1A`,
                    color: isClick || isOpen ? primaryFg : primary,
                    transform: isClick ? 'scale(0.92)' : 'scale(1)',
                  }}
                >
                  <MousePointerClick className="h-2.5 w-2.5" />
                  <span>{buttonText}</span>
                </span>
              </span>
            ) : (
              <span className={cn('h-1.5 w-5 rounded-full', isDark ? 'bg-[#3C4353]' : 'bg-[#E2E0D7]')} />
            )}
          </div>
        </div>

        {/* Mock SaaS App Body */}
        <div className="relative z-10 h-[calc(100%-28px)] overflow-hidden">
          <div className="flex h-full">
            {/* Mini App Sidebar Rail */}
            <div
              aria-hidden="true"
              className={cn(
                'hidden w-12 shrink-0 flex-col gap-1.5 border-r p-2 sm:flex',
                isDark ? 'border-[#2E3440] bg-[#222731]' : 'border-[#E0DED5] bg-[#EAE8E1]',
              )}
            >
              <span className={cn('h-2 w-full rounded-[3px]', isDark ? 'bg-[#3B4354]' : 'bg-[#D3D1C6]')} />
              <span className={cn('h-1.5 w-4/5 rounded-[3px]', isDark ? 'bg-[#323846]' : 'bg-[#DCDAD1]')} />
              <span className={cn('h-1.5 w-3/5 rounded-[3px]', isDark ? 'bg-[#323846]' : 'bg-[#DCDAD1]')} />
              <span className={cn('mt-auto h-2 w-2 rounded-full', isDark ? 'bg-[#3B4354]' : 'bg-[#D3D1C6]')} />
            </div>

            {/* Mock Main Page Column */}
            <div
              className={cn(
                'min-w-0 flex-1 space-y-2 p-2.5 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                mode === 'inline' && isOpen ? '-translate-y-10' : 'translate-y-0',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={cn('h-2 w-20 rounded-full', isDark ? 'bg-[#464F62]' : 'bg-[#CCCAC0]')} />
                <span className={cn('h-2 w-10 rounded-full', isDark ? 'bg-[#353C4B]' : 'bg-[#DEDCD3]')} />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div
                  className={cn(
                    'h-11 rounded-[6px] border p-2',
                    isDark ? 'border-[#333A48] bg-[#252A34]' : 'border-[#DFDDD4] bg-[#FAF9F5]',
                  )}
                >
                  <span className={cn('block h-1.5 w-8 rounded-full', isDark ? 'bg-[#3E4658]' : 'bg-[#DDDBD2]')} />
                  <span className={cn('mt-2 block h-2.5 w-12 rounded-[2px]', isDark ? 'bg-[#566178]' : 'bg-[#C4C1B6]')} />
                </div>
                <div
                  className={cn(
                    'h-11 rounded-[6px] border p-2',
                    isDark ? 'border-[#333A48] bg-[#252A34]' : 'border-[#DFDDD4] bg-[#FAF9F5]',
                  )}
                >
                  <span className={cn('block h-1.5 w-10 rounded-full', isDark ? 'bg-[#3E4658]' : 'bg-[#DDDBD2]')} />
                  <span className={cn('mt-2 block h-2.5 w-10 rounded-[2px]', isDark ? 'bg-[#566178]' : 'bg-[#C4C1B6]')} />
                </div>
              </div>

              {mode === 'inline' ? (
                <div
                  className="relative rounded-[8px] border-2 p-1 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                  style={{
                    borderColor: isOpen ? primary : isDark ? '#353C4A' : '#DCDBD2',
                    backgroundColor: isOpen ? `${primary}14` : 'transparent',
                    boxShadow: isOpen ? `0 8px 20px -8px ${primary}66` : 'none',
                  }}
                >
                  <div className="mb-1 flex items-center justify-between px-0.5">
                    <span
                      className="font-mono text-[8px] font-semibold uppercase tracking-[0.06em]"
                      style={{ color: isOpen ? primary : isDark ? '#9CA3AF' : '#6B7280' }}
                    >
                      Inline embed section
                    </span>
                  </div>
                  <MiniFormSurface compact />
                </div>
              ) : (
                <div
                  className={cn(
                    'space-y-1.5 rounded-[6px] border p-2.5',
                    isDark ? 'border-[#333A48] bg-[#252A34]' : 'border-[#DFDDD4] bg-[#FAF9F5]',
                  )}
                >
                  <span className={cn('block h-1.5 w-24 rounded-full', isDark ? 'bg-[#464F62]' : 'bg-[#D3D0C6]')} />
                  <span className={cn('block h-1.5 w-full rounded-full', isDark ? 'bg-[#353C4B]' : 'bg-[#E5E3DA]')} />
                  <span className={cn('block h-1.5 w-4/5 rounded-full', isDark ? 'bg-[#353C4B]' : 'bg-[#E5E3DA]')} />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Unified Full-Screen Backdrop Overlay (modal, drawer, sidebar-tab, trigger) */}
        <div
          data-placement-scrim="true"
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-0 z-20 bg-[#171923]/42 backdrop-blur-[1.5px] transition-opacity duration-300 motion-reduce:transition-none',
            hasBackdropOverlay && isOpen ? 'opacity-100' : 'opacity-0',
          )}
        />

        {/* Floating Form & Launcher Layer */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 top-7 z-30 overflow-hidden">
          {/* MODE 1: Floating Modal (dims backdrop + scales centered dialog) */}
          {mode === 'modal' ? (
            <>
              <div
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute left-1/2 top-1/2 w-[68%] max-w-[230px] -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                  isOpen ? 'scale-100 opacity-100' : 'scale-90 opacity-0',
                )}
              >
                <MiniFormSurface />
              </div>
              <div className={cn('pointer-events-none absolute', cornerClass)}>
                {isClick ? (
                  <span
                    aria-hidden="true"
                    className="placement-pulse-ring absolute -inset-1 rounded-full border-2"
                    style={{ borderColor: primary }}
                  />
                ) : null}
                <span
                  className="inline-flex h-5 items-center rounded-full px-2.5 text-[8.5px] font-semibold shadow-sm transition-transform duration-200"
                  style={{
                    backgroundColor: primary,
                    color: primaryFg,
                    transform: isClick ? 'scale(0.92)' : 'scale(1)',
                  }}
                >
                  {buttonText}
                </span>
              </div>
            </>
          ) : null}

          {/* MODE 2: Corner Popover (no dimming, springs out from launcher corner) */}
          {mode === 'popover' ? (
            <>
              <div
                aria-hidden="true"
                style={{ transformOrigin: popoverOrigin }}
                className={cn(
                  'pointer-events-none absolute w-[56%] max-w-[198px] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                  isLeft ? 'left-2.5' : 'right-2.5',
                  isTop ? 'top-9' : 'bottom-9',
                  isOpen
                    ? 'translate-y-0 scale-100 opacity-100'
                    : isTop
                      ? '-translate-y-2 scale-90 opacity-0'
                      : 'translate-y-2 scale-90 opacity-0',
                )}
              >
                <MiniFormSurface compact />
              </div>
              <div className={cn('pointer-events-none absolute', cornerClass)}>
                {isClick ? (
                  <span
                    aria-hidden="true"
                    className="placement-pulse-ring absolute -inset-1 rounded-full border-2"
                    style={{ borderColor: primary }}
                  />
                ) : null}
                <span
                  className="inline-flex h-5 items-center rounded-full px-2.5 text-[8.5px] font-semibold shadow-sm transition-transform duration-200"
                  style={{
                    backgroundColor: primary,
                    color: primaryFg,
                    transform: isClick ? 'scale(0.92)' : 'scale(1)',
                  }}
                >
                  {buttonText}
                </span>
              </div>
            </>
          ) : null}

          {/* MODE 3: Side Slide-Over Drawer (full height from left or right edge) */}
          {mode === 'drawer' ? (
            <>
              <div
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute inset-y-0 flex w-[48%] flex-col border p-2.5 shadow-xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                  formIsDark
                    ? 'border-[#404754] bg-[#2D333F] text-[#F5F4EE]'
                    : 'border-[#D5D3C9] bg-[#FAF9F5] text-[#171923]',
                  isLeft ? 'left-0 border-l-0' : 'right-0 border-r-0',
                  isOpen
                    ? 'translate-x-0'
                    : isLeft
                      ? '-translate-x-full'
                      : 'translate-x-full',
                )}
                style={configuredBg ? { backgroundColor: configuredBg } : undefined}
              >
                <div className="flex items-center justify-between">
                  <span className="truncate text-[10px] font-semibold">{formTitle}</span>
                  <span className={cn('text-[10px]', formIsDark ? 'text-zinc-400' : 'text-zinc-500')}>&times;</span>
                </div>
                <div
                  className={cn(
                    'mt-2 h-14 rounded-[5px] border',
                    formIsDark ? 'border-[#3E4554] bg-[#1F232C]' : 'border-[#DFDDD4] bg-[#F1F0EA]',
                  )}
                />
                <div className={cn('mt-2 h-2.5 w-3/4 rounded-[3px]', formIsDark ? 'bg-[#3E4554]' : 'bg-[#E5E3DA]')} />
                <span
                  className="mt-auto inline-flex h-5 w-full items-center justify-center rounded-[5px] text-[8.5px] font-semibold"
                  style={{ backgroundColor: primary, color: primaryFg }}
                >
                  Send
                </span>
              </div>
              <div
                className={cn(
                  'pointer-events-none absolute transition-opacity duration-200',
                  cornerClass,
                  isOpen ? 'opacity-0' : 'opacity-100',
                )}
              >
                {isClick ? (
                  <span
                    aria-hidden="true"
                    className="placement-pulse-ring absolute -inset-1 rounded-full border-2"
                    style={{ borderColor: primary }}
                  />
                ) : null}
                <span
                  className="inline-flex h-5 items-center rounded-full px-2.5 text-[8.5px] font-semibold shadow-sm transition-transform duration-200"
                  style={{
                    backgroundColor: primary,
                    color: primaryFg,
                    transform: isClick ? 'scale(0.92)' : 'scale(1)',
                  }}
                >
                  {buttonText}
                </span>
              </div>
            </>
          ) : null}

          {/* MODE 4: Docked Edge Tab (vertical pinned tab attached flush to sliding panel) */}
          {mode === 'sidebar-tab' ? (
            <div
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute inset-y-0 flex w-[calc(46%+16px)] items-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                isLeft ? 'left-0 flex-row' : 'right-0 flex-row-reverse',
              )}
              style={{
                transform: isOpen
                  ? 'translateX(0)'
                  : isLeft
                    ? 'translateX(calc(-100% + 16px))'
                    : 'translateX(calc(100% - 16px))',
              }}
            >
              <div
                className={cn(
                  'flex h-full min-w-0 flex-1 flex-col border p-2.5 shadow-xl',
                  formIsDark
                    ? 'border-[#404754] bg-[#2D333F] text-[#F5F4EE]'
                    : 'border-[#D5D3C9] bg-[#FAF9F5] text-[#171923]',
                  isLeft ? 'border-l-0' : 'border-r-0',
                )}
                style={configuredBg ? { backgroundColor: configuredBg } : undefined}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-[10px] font-semibold">{formTitle}</span>
                  <span className={cn('text-[10px]', formIsDark ? 'text-zinc-400' : 'text-zinc-500')}>&times;</span>
                </div>
                <div
                  className={cn(
                    'mt-2 h-14 rounded-[5px] border',
                    formIsDark ? 'border-[#3E4554] bg-[#1F232C]' : 'border-[#DFDDD4] bg-[#F1F0EA]',
                  )}
                />
                <span
                  className="mt-auto inline-flex h-5 w-full items-center justify-center rounded-[5px] text-[8.5px] font-semibold"
                  style={{ backgroundColor: primary, color: primaryFg }}
                >
                  Send
                </span>
              </div>

              <div className="relative shrink-0">
                {isClick ? (
                  <span
                    aria-hidden="true"
                    className="placement-pulse-ring absolute -inset-1 rounded-[4px] border-2"
                    style={{ borderColor: primary }}
                  />
                ) : null}
                <span
                  className={cn(
                    'flex h-16 w-4 items-center justify-center shadow-md transition-transform duration-200',
                    isLeft ? 'rounded-r-[5px]' : 'rounded-l-[5px]',
                  )}
                  style={{
                    backgroundColor: primary,
                    color: primaryFg,
                    transform: isClick ? 'scale(0.92)' : 'scale(1)',
                  }}
                >
                  <span
                    className="whitespace-nowrap text-[7.5px] font-semibold uppercase tracking-[0.08em]"
                    style={{ writingMode: 'vertical-rl', transform: isLeft ? 'none' : 'rotate(180deg)' }}
                  >
                    {buttonText.slice(0, 9)}
                  </span>
                </span>
              </div>
            </div>
          ) : null}

          {/* MODE 6: Custom Button Trigger (dialog opens from navbar trigger) */}
          {mode === 'trigger' ? (
            <div
              aria-hidden="true"
              style={{ transformOrigin: 'top right' }}
              className={cn(
                'pointer-events-none absolute right-2.5 top-2 w-[62%] max-w-[216px] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                isOpen ? 'translate-y-0 scale-100 opacity-100' : '-translate-y-2 scale-90 opacity-0',
              )}
            >
              <MiniFormSurface compact />
              <div className="mt-1 flex justify-end">
                <span
                  className={cn(
                    'rounded-[4px] border px-1.5 py-px font-mono text-[8px]',
                    isDark
                      ? 'border-[#3E4554] bg-[#252A34] text-zinc-300'
                      : 'border-[#D5D3C9] bg-[#FAF9F5] text-zinc-600',
                  )}
                >
                  {triggerSelector}
                </span>
              </div>
            </div>
          ) : null}
        </div>

        {/* Animated Pointer Cursor */}
        {!prefersReducedMotion ? (
          <div
            data-placement-cursor="true"
            aria-hidden="true"
            style={{
              left: phase === 'idle' ? cursor.startX : cursor.targetX,
              top: phase === 'idle' ? cursor.startY : cursor.targetY,
            }}
            className={cn(
              'pointer-events-none absolute z-40 transition-[left,top,transform,opacity] duration-[460ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
              isClick
                ? 'scale-[0.82] opacity-100'
                : isOpen
                  ? 'scale-95 opacity-0'
                  : 'scale-100 opacity-100',
            )}
          >
            {isClick ? (
              <span
                className="placement-pulse-ring pointer-events-none absolute -left-1.5 -top-1.5 h-3.5 w-3.5 rounded-full border-2"
                style={{ borderColor: primary }}
              />
            ) : null}
            <svg
              width="15"
              height="17"
              viewBox="0 0 16 18"
              fill="none"
              className="drop-shadow-[0_2px_3px_rgba(0,0,0,0.32)]"
            >
              <path
                d="M1.5 1.5L1.5 14.5L5.2 11.2L8 16.5L10.3 15.3L7.5 10.1L12.5 9.8L1.5 1.5Z"
                fill="#171923"
                stroke="#FAF9F5"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        ) : null}
      </div>

      <p className="text-[11px] leading-4 text-muted-foreground">
        {behaviorCaption(mode)}
      </p>
    </div>
  )
}
