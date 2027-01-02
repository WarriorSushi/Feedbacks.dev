'use client'

import * as React from 'react'
import {
  Bug,
  Camera,
  Check,
  Compass,
  Heart,
  HelpCircle,
  Layers,
  Lightbulb,
  Megaphone,
  MessageSquareText,
  MousePointerClick,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Terminal,
  Zap,
} from 'lucide-react'
import type { SavedWidgetConfig } from '@feedbacks/shared'
import { cn } from '@/lib/utils'

export type PreviewViewState = 'form' | 'launcher' | 'success'
export type PreviewBackdrop = 'light' | 'dark'
export type PreviewViewport = 'desktop' | 'mobile'

interface WidgetFormPreviewProps {
  config: SavedWidgetConfig
  showPoweredBy?: boolean
  viewState?: PreviewViewState
  onViewStateChange?: (state: PreviewViewState) => void
  backdrop?: PreviewBackdrop
  viewport?: PreviewViewport
  className?: string
}

function colorOrDefault(value: string | undefined, fallback: string) {
  return value && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ? value : fallback
}

function parseRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  if (full.length !== 6) return [99, 102, 241]
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number]
}

function relLum([r, g, b]: [number, number, number]): number {
  const lin = (v: number) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
  const l1 = relLum(a)
  const l2 = relLum(b)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ]
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`
}

export function isLightHex(hex: string): boolean {
  return relLum(parseRgb(hex)) > 0.2
}

export function getAccessibleAccentText(hex: string, isDarkSurface: boolean): string {
  const base = parseRgb(hex)
  const surface: [number, number, number] = isDarkSurface ? [30, 30, 30] : [255, 255, 255]
  if (contrastRatio(base, surface) >= 4.5) return hex
  const target: [number, number, number] = isDarkSurface ? [255, 255, 255] : [17, 24, 39]
  for (let i = 1; i <= 8; i += 1) {
    const candidate = mixRgb(base, target, i / 8)
    if (contrastRatio(candidate, surface) >= 4.5) return rgbToHex(candidate)
  }
  return rgbToHex(target)
}

export function getSoftAccentBg(hex: string, isDarkSurface: boolean): string {
  const surface: [number, number, number] = isDarkSurface ? [30, 30, 30] : [255, 255, 255]
  return rgbToHex(mixRgb(parseRgb(hex), surface, 0.86))
}

export function getPrimaryButtonBorder(hex: string, isDarkSurface: boolean): string | undefined {
  return !isLightHex(hex) && isDarkSurface ? 'rgba(255,255,255,0.28)' : undefined
}

const PREVIEW_CATEGORIES = [
  { id: 'bug', icon: '\u{1F41B}', label: 'Bug' },
  { id: 'idea', icon: '\u{1F4A1}', label: 'Idea' },
  { id: 'praise', icon: '\u{1F389}', label: 'Praise' },
  { id: 'question', icon: '\u{2753}', label: 'Question' },
] as const

function PreviewHeaderArt({ config, isDark }: { config: SavedWidgetConfig; isDark: boolean }) {
  const [customFailed, setCustomFailed] = React.useState(false)
  React.useEffect(() => {
    setCustomFailed(false)
  }, [config.headerArtUrl])

  const art = config.headerArt
  if (!art || art === 'none') return null

  const boxClass = cn(
    'flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border',
    isDark ? 'border-white/20 bg-white/5' : 'border-current/15 bg-black/5',
  )

  if (art === 'custom') {
    if (!config.headerArtUrl?.trim() || customFailed) return null
    return (
      <div className={boxClass}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={config.headerArtUrl}
          alt=""
          width={28}
          height={28}
          onError={() => setCustomFailed(true)}
          className="h-7 w-7 object-contain"
        />
      </div>
    )
  }

  const iconClass = 'h-4 w-4'
  const iconMap: Record<string, React.ReactNode> = {
    terminal: <Terminal className={iconClass} />,
    'bug-radar': <Bug className={cn(iconClass, 'text-[#F386A1]')} />,
    spark: <Sparkles className={cn(iconClass, 'text-[#346BCB]')} />,
    roadmap: <Layers className={cn(iconClass, 'text-[#09AEA1]')} />,
    megaphone: <Megaphone className={cn(iconClass, 'text-[#8B6ECD]')} />,
    shield: <Shield className={cn(iconClass, 'text-[#03AA5C]')} />,
    rocket: <Rocket className={cn(iconClass, 'text-[#EA580C]')} />,
    heart: <Heart className={cn(iconClass, 'text-[#E11D48]')} />,
    bolt: <Zap className={cn(iconClass, 'text-[#D97706]')} />,
    layers: <Layers className={cn(iconClass, 'text-[#346BCB]')} />,
    compass: <Compass className={cn(iconClass, 'text-[#0F766E]')} />,
  }
  const icon = iconMap[art] ?? <Compass className={cn(iconClass, 'text-[#0F766E]')} />

  return <div className={boxClass}>{icon}</div>
}

function LauncherIcon({ icon, className = 'h-3.5 w-3.5' }: { icon?: string; className?: string }) {
  switch (icon) {
    case 'bug': return <Bug className={className} />
    case 'spark': return <Sparkles className={className} />
    case 'megaphone': return <Megaphone className={className} />
    case 'heart': return <Heart className={className} />
    case 'help': return <HelpCircle className={className} />
    case 'bolt': return <Zap className={className} />
    case 'lightbulb': return <Lightbulb className={className} />
    default: return <MessageSquareText className={className} />
  }
}

function PreviewForm({
  config,
  showPoweredBy = true,
  compact = false,
  viewState = 'form',
  onCloseSuccess,
}: {
  config: SavedWidgetConfig
  showPoweredBy?: boolean
  compact?: boolean
  viewState?: PreviewViewState
  onCloseSuccess?: () => void
}) {
  const primary = colorOrDefault(config.primaryColor, '#346BCB')
  const title = config.formTitle || 'Send Feedback'
  const placeholder = config.messagePlaceholder || "What's on your mind?"
  const emailLabel = config.emailLabel || (config.requireEmail ? 'Email *' : 'Email (optional)')
  const preset = config.stylePreset || 'rounded'
  const isUltraMinimal = preset === 'ultra-minimal'
  const isTerminal = preset === 'terminal'
  const isGlass = preset === 'glass'
  const isEditorial = preset === 'editorial'
  const defaultSurfaceHex =
    preset === 'dark'
      ? '#262B38'
      : isTerminal
        ? '#1C2026'
        : isEditorial
          ? '#F4F3EC'
          : '#FAF9F5'
  const customBg =
    config.backgroundColor && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(config.backgroundColor)
      ? config.backgroundColor
      : null
  const resolvedSurfaceHex = customBg || defaultSurfaceHex
  const isDark = !isLightHex(resolvedSurfaceHex)
  const resolvedRgb = parseRgb(resolvedSurfaceHex)
  const cardBgCss = isGlass
    ? `rgba(${resolvedRgb.join(',')},${isDark ? '0.84' : '0.86'})`
    : resolvedSurfaceHex
  const defaultRadiusNum =
    preset === 'sharp' || isTerminal
      ? 0
      : preset === 'dark'
        ? 10
        : isEditorial
          ? 1
          : isUltraMinimal
            ? 2
            : preset === 'minimal'
              ? 6
              : isGlass
                ? 16
                : 12
  const radiusNum =
    typeof config.borderRadiusPx === 'number'
      ? Math.max(0, Math.min(28, Math.round(config.borderRadiusPx)))
      : defaultRadiusNum
  const isSharp = radiusNum === 0
  const cardRadius = `${radiusNum}px`
  const fieldRadius = `${Math.max(0, Math.round(radiusNum * 0.65))}px`
  const cardBorderColor = isTerminal && !customBg
    ? 'rgba(56,189,248,0.32)'
    : preset === 'sharp' && isDark
      ? 'rgba(250,249,245,0.34)'
      : isDark
        ? 'rgba(250,249,245,0.18)'
        : preset === 'sharp'
          ? '#1E1E1E'
          : isEditorial
            ? '#D6D3C7'
            : isUltraMinimal
              ? '#E6E5DF'
              : '#E5E7EB'
  const fontFamilyStyle = (() => {
    const fs = config.fontStyle || (isTerminal ? 'mono' : isEditorial ? 'serif' : 'inherit')
    if (fs === 'mono') return 'ui-monospace, SFMono-Regular, Menlo, monospace'
    if (fs === 'serif') return "Georgia, 'Times New Roman', serif"
    if (fs === 'sans') return 'system-ui, -apple-system, sans-serif'
    return undefined
  })()
  const density = config.density || (isUltraMinimal ? 'compact' : 'default')
  const padClass = compact || density === 'compact'
    ? 'p-3.5'
    : density === 'spacious'
      ? 'p-6'
      : 'p-5'
  const cardShadow =
    preset === 'sharp'
      ? isDark
        ? '4px 4px 0 rgba(149,185,248,0.28)'
        : '4px 4px 0 #1E1E1E'
      : preset === 'minimal' || isUltraMinimal
        ? isDark
          ? '0 8px 24px rgba(0,0,0,0.32)'
          : '0 4px 16px rgba(0,0,0,0.06)'
        : isDark
          ? '0 16px 40px rgba(0,0,0,0.42)'
          : '0 14px 36px rgba(0,0,0,0.12)'
  const submitFg = isLightHex(primary) ? '#111827' : '#FAF9F5'
  const submitBorder = getPrimaryButtonBorder(primary, isDark)
  const accentText = getAccessibleAccentText(primary, isDark)
  const isModal = config.embedMode !== 'inline'

  if (viewState === 'success') {
    return (
      <div
        className={cn(
          'border text-center transition-all',
          isDark ? 'text-[#F5F4EE]' : 'text-zinc-950',
          isGlass && 'backdrop-blur-md',
          compact ? 'px-5 py-8' : 'px-6 py-10',
        )}
        style={{
          backgroundColor: cardBgCss,
          borderRadius: cardRadius,
          borderColor: cardBorderColor,
          boxShadow: cardShadow,
          fontFamily: fontFamilyStyle,
        }}
      >
        <div
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-[#FAF9F5]"
        >
          <Check className="h-6 w-6" />
        </div>
        <p className="mt-4 text-base font-bold tracking-tight">
          {config.successTitle || 'Thank you!'}
        </p>
        <p className={cn('mx-auto mt-1.5 max-w-[260px] text-xs leading-5', isDark ? 'text-zinc-300' : 'text-zinc-500')}>
          {config.successDescription || 'Your feedback has been sent successfully.'}
        </p>
        {isModal && (
          <button
            type="button"
            onClick={onCloseSuccess}
            className="mt-5 inline-flex h-9 items-center justify-center px-5 text-xs font-semibold"
            style={{
              backgroundColor: primary,
              color: submitFg,
              borderRadius: fieldRadius,
              border: submitBorder ? `1px solid ${submitBorder}` : undefined,
            }}
          >
            Close
          </button>
        )}
      </div>
    )
  }

  return (
    <div
      className={cn(
        'border transition-all',
        isDark ? 'text-[#F5F4EE]' : 'text-zinc-950',
        isGlass && 'backdrop-blur-md',
        padClass,
      )}
      style={{
        backgroundColor: cardBgCss,
        borderRadius: cardRadius,
        borderColor: cardBorderColor,
        boxShadow: cardShadow,
        fontFamily: fontFamilyStyle,
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          {!isUltraMinimal && <PreviewHeaderArt config={config} isDark={isDark} />}
          <div className="min-w-0">
            <p className="text-[15px] font-bold tracking-tight">{title}</p>
            {!isUltraMinimal && (
              <p className={cn('mt-0.5 text-xs leading-5', isDark ? 'text-zinc-300' : 'text-zinc-500')}>
                {config.formSubtitle || 'Help us improve by sharing your thoughts'}
              </p>
            )}
          </div>
        </div>
        {isModal ? (
          <span
            aria-hidden="true"
            className={cn(
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-base leading-none',
              isDark ? 'text-zinc-400' : 'text-zinc-500',
            )}
          >
            &times;
          </span>
        ) : null}
      </div>

      <div className="mt-3.5 space-y-3">
        {config.enableType !== false && (
          <div>
            <p className={cn('mb-1.5 text-xs font-semibold', isDark ? 'text-zinc-200' : 'text-zinc-700')}>
              Category
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {PREVIEW_CATEGORIES.map((cat, index) => (
                <div
                  key={cat.id}
                  className={cn(
                    'flex items-center justify-center gap-1 border px-1.5 py-1.5 text-center text-[11px] font-medium',
                    index === 1 ? 'font-semibold' : isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-300' : 'border-zinc-200 bg-zinc-50 text-zinc-600',
                  )}
                  style={{
                    borderRadius: fieldRadius,
                    ...(index === 1 ? { borderColor: accentText, backgroundColor: `${primary}18`, color: accentText } : {}),
                  }}
                >
                  <span aria-hidden="true">{cat.icon}</span>
                  <span className="truncate">{cat.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className={cn('text-xs font-semibold', isDark ? 'text-zinc-200' : 'text-zinc-700')}>
            {config.messageLabel || 'Your feedback'} *
          </label>
          <div
            className={cn(
              'mt-1 min-h-[72px] border px-3 py-2 text-xs leading-5',
              isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-400' : 'border-zinc-200 bg-zinc-50 text-zinc-500',
            )}
            style={{ borderRadius: fieldRadius }}
          >
            {placeholder}
          </div>
          <p className={cn('mt-1 text-right text-[10.5px] tabular-nums', isDark ? 'text-zinc-400' : 'text-zinc-500')}>
            0 / 2,000
          </p>
        </div>

        {(config.customFields || []).slice(0, 3).map((field, idx) => (
          <div key={`${field.id}-${idx}`}>
            {field.type === 'checkbox' ? (
              <div className={cn('flex items-center gap-2 text-xs', isDark ? 'text-zinc-300' : 'text-zinc-700')}>
                <span
                  className={cn('h-3.5 w-3.5 shrink-0 border', isDark ? 'border-zinc-600 bg-zinc-900' : 'border-zinc-300 bg-[#FAF9F5]')}
                  style={{ borderRadius: isSharp ? '0px' : '3px' }}
                />
                <span>{field.label || 'Checkbox field'}{field.required ? ' *' : ''}</span>
              </div>
            ) : (
              <>
                <label className={cn('text-xs font-semibold', isDark ? 'text-zinc-200' : 'text-zinc-700')}>
                  {field.label || 'Custom field'}{field.required ? ' *' : ''}
                </label>
                <div
                  className={cn(
                    'mt-1 flex h-8 items-center justify-between border px-2.5 text-xs',
                    isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-400' : 'border-zinc-200 bg-zinc-50 text-zinc-500',
                  )}
                  style={{ borderRadius: fieldRadius }}
                >
                  <span className="truncate">
                    {field.type === 'select'
                      ? 'Select...'
                      : (field.placeholder || 'Custom response...')}
                  </span>
                  {field.type === 'select' ? <span>▾</span> : null}
                </div>
              </>
            )}
          </div>
        ))}

        {config.enableRating !== false && (
          <div>
            <p className={cn('mb-1 text-xs font-semibold', isDark ? 'text-zinc-200' : 'text-zinc-700')}>
              Rating
            </p>
            <div className="flex items-center gap-1">
              {Array.from({ length: 5 }, (_, index) => (
                <Star
                  key={index}
                  className="h-4 w-4"
                  fill={index < 4 ? '#facc15' : 'transparent'}
                  color={index < 4 ? '#eab308' : isDark ? '#52525b' : '#d4d4d8'}
                />
              ))}
              <span className={cn('ml-1.5 text-xs', isDark ? 'text-zinc-300' : 'text-zinc-500')}>Great</span>
            </div>
          </div>
        )}

        <div>
          <label className={cn('text-xs font-semibold', isDark ? 'text-zinc-200' : 'text-zinc-700')}>{emailLabel}</label>
          <div
            className={cn(
              'mt-1 flex h-8 items-center border px-2.5 text-xs',
              isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-400' : 'border-zinc-200 bg-zinc-50 text-zinc-500',
            )}
            style={{ borderRadius: fieldRadius }}
          >
            you@example.com
          </div>
        </div>

        {config.enableScreenshot && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className={cn(
                  'inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-medium',
                  isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-200' : 'border-zinc-200 bg-[#FAF9F5] text-zinc-700',
                )}
                style={{ borderRadius: fieldRadius }}
              >
                <Camera className="h-3.5 w-3.5" />
                Capture screenshot
              </div>
              <div
                className={cn(
                  'inline-flex items-center border px-2.5 py-1.5 text-xs font-medium',
                  isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-200' : 'border-zinc-200 bg-[#FAF9F5] text-zinc-700',
                )}
                style={{ borderRadius: fieldRadius }}
              >
                Choose image
              </div>
            </div>
            <p className={cn('text-[11px] leading-4', isDark ? 'text-zinc-400' : 'text-zinc-500')}>
              Captures the visible page. If automatic capture is blocked, choose a PNG or JPG instead.
            </p>
          </div>
        )}

        <div className={cn('flex items-center gap-2 pt-1', isModal ? 'justify-end' : 'justify-stretch')}>
          {isModal ? (
            <button
              type="button"
              className={cn(
                'h-9 border px-3.5 text-xs font-medium',
                isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-300' : 'border-zinc-200 bg-[#FAF9F5] text-zinc-600',
              )}
              style={{ borderRadius: fieldRadius }}
            >
              {config.cancelButtonText || 'Cancel'}
            </button>
          ) : null}
          <button
            type="button"
            className={cn('h-9 px-4 text-xs font-semibold transition-opacity hover:opacity-90', !isModal && 'w-full')}
            style={{
              backgroundColor: primary,
              color: submitFg,
              borderRadius: fieldRadius,
              border: submitBorder ? `1px solid ${submitBorder}` : undefined,
            }}
          >
            {config.submitButtonText || 'Send Feedback'}
          </button>
        </div>

        {showPoweredBy && (
          <div className="pt-0.5 text-center">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[10px]',
                isDark
                  ? 'border-zinc-700 bg-zinc-900 text-zinc-300'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-500',
              )}
            >
              <span className="font-medium">Powered by</span>
              <span className="font-extrabold">
                <span style={{ color: isDark ? '#F386A1' : '#D94D73' }}>feedbacks</span>
                <span style={{ color: isDark ? '#F8F8F2' : '#111827' }}>.dev</span>
              </span>
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

export function WidgetFormPreview({
  config,
  showPoweredBy = true,
  viewState: controlledViewState,
  onViewStateChange,
  backdrop = 'light',
  viewport = 'desktop',
  className,
}: WidgetFormPreviewProps) {
  const [internalViewState, setInternalViewState] = React.useState<PreviewViewState>('form')
  const viewState = controlledViewState ?? internalViewState
  const setViewState = React.useCallback((next: PreviewViewState) => {
    setInternalViewState(next)
    onViewStateChange?.(next)
  }, [onViewStateChange])

  const mode = config.embedMode || 'modal'
  const isFloatingMode = mode !== 'inline' && mode !== 'trigger'
  const isEdgeTabMode = mode === 'sidebar-tab'
  const isDrawerMode = mode === 'drawer' || mode === 'sidebar-tab'
  const isPopoverMode = mode === 'popover'
  const primary = colorOrDefault(config.primaryColor, '#346BCB')
  const buttonText = config.buttonText || 'Feedback'
  const buttonStyle = isEdgeTabMode ? 'edge-tab' : (config.buttonStyle || 'pill')
  const position = config.position || 'bottom-right'
  const isLeft = position.endsWith('left')
  const alignLauncher = isLeft ? 'justify-start' : 'justify-end'
  const launcherIsTop = position.startsWith('top')
  const filledFg = isLightHex(primary) ? '#111827' : '#FAF9F5'

  React.useEffect(() => {
    if (controlledViewState === undefined) setInternalViewState('form')
  }, [controlledViewState, mode])

  const launcherIsDark = config.stylePreset === 'dark' || config.stylePreset === 'terminal' || backdrop === 'dark'
  const launcherAccentText = getAccessibleAccentText(primary, launcherIsDark)
  const launcherSoftBg = getSoftAccentBg(primary, launcherIsDark)
  const launcherBorder = getPrimaryButtonBorder(primary, launcherIsDark)

  const launcherProps = (() => {
    switch (buttonStyle) {
      case 'rounded':
        return {
          className: 'inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold shadow-sm transition-transform active:scale-[0.98]',
          style: {
            backgroundColor: primary,
            color: filledFg,
            borderRadius: '10px',
            border: launcherBorder ? `1px solid ${launcherBorder}` : undefined,
          } as React.CSSProperties,
        }
      case 'sharp':
        return {
          className: 'inline-flex items-center gap-2 border-[1.5px] border-[#1E1E1E] px-4 py-2 text-xs font-semibold shadow-[3px_3px_0_#1E1E1E] transition-transform active:scale-[0.98]',
          style: { backgroundColor: primary, color: filledFg, borderRadius: '0px' } as React.CSSProperties,
        }
      case 'outline':
        return {
          className: 'inline-flex items-center gap-2 border-[1.5px] px-4 py-2 text-xs font-semibold shadow-sm transition-transform active:scale-[0.98]',
          style: {
            borderColor: launcherAccentText,
            color: launcherAccentText,
            backgroundColor: launcherIsDark ? '#262B38' : '#FAF9F5',
            borderRadius: '10px',
          } as React.CSSProperties,
        }
      case 'soft':
        return {
          className: 'inline-flex items-center gap-2 border px-4 py-2 text-xs font-semibold transition-transform active:scale-[0.98]',
          style: {
            backgroundColor: launcherSoftBg,
            borderColor: launcherAccentText,
            color: launcherAccentText,
            borderRadius: '10px',
          } as React.CSSProperties,
        }
      case 'edge-tab':
        return {
          className: 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold shadow-sm transition-transform active:scale-[0.98]',
          style: {
            backgroundColor: primary,
            color: filledFg,
            borderRadius: '8px 8px 0 0',
          } as React.CSSProperties,
        }
      case 'icon':
        return {
          className: 'inline-flex h-11 w-11 items-center justify-center shadow-md transition-transform active:scale-[0.96]',
          style: {
            backgroundColor: primary,
            color: filledFg,
            borderRadius: '9999px',
            border: launcherBorder ? `1px solid ${launcherBorder}` : undefined,
          } as React.CSSProperties,
        }
      default:
        return {
          className: 'inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold shadow-sm transition-transform active:scale-[0.98]',
          style: {
            backgroundColor: primary,
            color: filledFg,
            borderRadius: '9999px',
            border: launcherBorder ? `1px solid ${launcherBorder}` : undefined,
          } as React.CSSProperties,
        }
    }
  })()

  const toggleForm = () => setViewState(viewState === 'launcher' ? 'form' : 'launcher')

  const launcher = (
    <button
      type="button"
      aria-pressed={viewState !== 'launcher'}
      aria-label={buttonText}
      title={buttonStyle === 'icon' ? buttonText : undefined}
      onClick={toggleForm}
      className={launcherProps.className}
      style={launcherProps.style}
    >
      {buttonStyle === 'icon' ? (
        <LauncherIcon icon={config.buttonIcon === 'none' ? 'chat' : (config.buttonIcon || 'chat')} className="h-4 w-4" />
      ) : config.buttonIcon === 'none' ? null : (
        <LauncherIcon icon={config.buttonIcon || 'chat'} className="h-3.5 w-3.5" />
      )}
      {buttonStyle !== 'icon' ? <span>{buttonText}</span> : null}
    </button>
  )

  const stageBg = backdrop === 'dark'
    ? 'bg-[#2B2E35] border-border'
    : 'bg-[#ECECE4] border-border'

  return (
    <div
      className={cn(
        'widget-theme-preview relative overflow-hidden border p-4 transition-colors',
        stageBg,
        className,
      )}
    >
      {/* Subtle host app chrome dots */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className={cn('h-2 w-2 rounded-full', backdrop === 'dark' ? 'bg-zinc-700' : 'bg-zinc-300')} />
          <span className={cn('h-2 w-2 rounded-full', backdrop === 'dark' ? 'bg-zinc-700' : 'bg-zinc-300')} />
          <span className={cn('h-2 w-2 rounded-full', backdrop === 'dark' ? 'bg-zinc-700' : 'bg-zinc-300')} />
        </div>
        <span className={cn('font-mono text-[10px]', backdrop === 'dark' ? 'text-zinc-500' : 'text-zinc-400')}>
          {viewport === 'mobile' ? '375px · Mobile' : 'Host app preview'}
        </span>
      </div>

      <div className={cn('mx-auto transition-all', viewport === 'mobile' ? 'max-w-[300px]' : 'w-full')}>
        {mode === 'inline' ? (
          <PreviewForm
            config={config}
            showPoweredBy={showPoweredBy}
            viewState={viewState === 'launcher' ? 'form' : viewState}
            onCloseSuccess={() => setViewState('form')}
          />
        ) : (
          <div className="space-y-3.5">
            {mode === 'trigger' && (
              <button
                type="button"
                aria-pressed={viewState !== 'launcher'}
                onClick={toggleForm}
                className={cn(
                  'inline-flex items-center gap-2 border px-3.5 py-2 text-xs font-semibold shadow-sm transition-transform active:scale-[0.98]',
                  backdrop === 'dark'
                    ? 'border-zinc-700 bg-zinc-900 text-zinc-100'
                    : 'border-border bg-[#FAF9F5] text-zinc-900',
                )}
              >
                <MousePointerClick className="h-3.5 w-3.5" />
                {viewState !== 'launcher' ? 'Close feedback' : 'Your app button'}
              </button>
            )}

            {isFloatingMode && launcherIsTop && buttonStyle !== 'edge-tab' && (
              <div className={cn('flex', alignLauncher)}>
                {launcher}
              </div>
            )}

            {viewState === 'launcher' ? (
              <div
                className={cn(
                  'relative flex min-h-[240px] flex-col items-center justify-center border border-dashed px-4 py-8 text-center text-xs',
                  backdrop === 'dark'
                    ? 'border-zinc-800 bg-zinc-950/50 text-zinc-500'
                    : 'border-zinc-300 bg-white/60 text-zinc-500',
                )}
              >
                <p>Simulated host page canvas</p>
                <p className="mt-1 text-[11px] opacity-80">Click the launcher to open the form.</p>
                {isFloatingMode && buttonStyle === 'edge-tab' && (
                  <div
                    className={cn(
                      'absolute top-1/2',
                      isLeft ? 'left-0 -translate-y-1/2' : 'right-0 -translate-y-1/2',
                    )}
                    style={{
                      transform: isLeft ? 'translateY(-50%) rotate(90deg)' : 'translateY(-50%) rotate(-90deg)',
                      transformOrigin: isLeft ? '0 100%' : '100% 100%',
                    }}
                  >
                    {launcher}
                  </div>
                )}
              </div>
            ) : (
              <div
                className={cn(
                  isDrawerMode && (isLeft ? 'mr-6 border-r-2 border-lapis/55 pr-1' : 'ml-6 border-l-2 border-lapis/55 pl-1'),
                  isPopoverMode && (isLeft ? 'max-w-[330px] mr-auto' : 'max-w-[330px] ml-auto'),
                )}
              >
                {isDrawerMode || isPopoverMode ? (
                  <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] text-zinc-500">
                    <span>{isEdgeTabMode ? 'Edge tab slide-over' : isDrawerMode ? `Side drawer (${isLeft ? 'left' : 'right'})` : `Corner popover (${position})`}</span>
                  </div>
                ) : null}
                <PreviewForm
                  config={config}
                  showPoweredBy={showPoweredBy}
                  compact
                  viewState={viewState}
                  onCloseSuccess={() => setViewState('form')}
                />
              </div>
            )}

            {isFloatingMode && !launcherIsTop && buttonStyle !== 'edge-tab' && (
              <div className={cn('flex', alignLauncher)}>
                {launcher}
              </div>
            )}

            {isFloatingMode && buttonStyle === 'edge-tab' && viewState !== 'launcher' && (
              <div className={cn('flex items-center gap-2', alignLauncher)}>
                <span className={cn('font-mono text-[10px]', backdrop === 'dark' ? 'text-zinc-500' : 'text-zinc-500')}>
                  Docked {isLeft ? 'left' : 'right'} edge tab:
                </span>
                {launcher}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
