'use client'

import * as React from 'react'
import { Bug, Camera, Check, Compass, MessageSquareText, MousePointerClick, Sparkles, Star, Terminal } from 'lucide-react'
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

export function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  if (full.length !== 6) return false
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) > 0.2
}

function PreviewHeaderArt({ config }: { config: SavedWidgetConfig }) {
  const art = config.headerArt
  if (!art || art === 'none') return null

  if (art === 'custom') {
    if (!config.headerArtUrl?.trim()) return null
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-current/15 bg-black/5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={config.headerArtUrl} alt="" className="h-7 w-7 object-contain" />
      </div>
    )
  }

  const iconClass = 'h-4 w-4'
  const icon = art === 'terminal'
    ? <Terminal className={iconClass} />
    : art === 'bug-radar'
      ? <Bug className={cn(iconClass, 'text-[#F386A1]')} />
      : art === 'spark'
        ? <Sparkles className={cn(iconClass, 'text-[#346BCB]')} />
        : <Compass className={cn(iconClass, 'text-[#09AEA1]')} />

  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-current/15 bg-black/5">
      {icon}
    </div>
  )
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
  const primary = colorOrDefault(config.primaryColor, '#6366f1')
  const title = config.formTitle || 'Send Feedback'
  const placeholder = config.messagePlaceholder || "What's on your mind?"
  const emailLabel = config.emailLabel || (config.requireEmail ? 'Email *' : 'Email (optional)')
  const preset = config.stylePreset || 'rounded'
  const isDark = preset === 'dark'
  const isSharp = preset === 'sharp' || preset === 'dark'
  const cardRadius = isSharp ? '0px' : preset === 'minimal' ? '6px' : '12px'
  const fieldRadius = isSharp ? '0px' : preset === 'minimal' ? '4px' : '8px'
  const submitFg = isLightHex(primary) ? '#111827' : '#ffffff'

  if (viewState === 'success') {
    return (
      <div
        className={cn(
          'border text-center transition-all',
          isDark
            ? 'border-zinc-700 bg-[#1E1E1E] text-[#F8F8F2]'
            : isSharp
              ? 'border-[#1E1E1E] bg-white text-zinc-950'
              : 'border-zinc-200 bg-white text-zinc-950',
          compact ? 'px-5 py-8' : 'px-6 py-10',
        )}
        style={{
          borderRadius: cardRadius,
          boxShadow: preset === 'minimal' ? '0 2px 10px rgba(0,0,0,0.06)' : '0 12px 32px rgba(0,0,0,0.12)',
        }}
      >
        <div
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-white"
        >
          <Check className="h-6 w-6" />
        </div>
        <p className="mt-4 text-base font-bold tracking-tight">
          {config.successTitle || 'Thank you!'}
        </p>
        <p className={cn('mx-auto mt-1.5 max-w-[260px] text-xs leading-5', isDark ? 'text-zinc-400' : 'text-zinc-500')}>
          {config.successDescription || 'Your feedback has been sent successfully.'}
        </p>
        {config.embedMode !== 'inline' && (
          <button
            type="button"
            onClick={onCloseSuccess}
            className="mt-5 inline-flex h-9 items-center justify-center px-5 text-xs font-semibold"
            style={{ backgroundColor: primary, color: submitFg, borderRadius: fieldRadius }}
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
        isDark
          ? 'border-zinc-700 bg-[#1E1E1E] text-[#F8F8F2]'
          : isSharp
            ? 'border-[#1E1E1E] bg-white text-zinc-950'
            : 'border-zinc-200 bg-white text-zinc-950',
        compact ? 'p-4' : 'p-5',
      )}
      style={{
        borderRadius: cardRadius,
        borderColor: !isSharp && !isDark ? `${primary}35` : undefined,
        boxShadow: preset === 'minimal' ? '0 2px 10px rgba(0,0,0,0.06)' : '0 14px 36px rgba(0,0,0,0.12)',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <PreviewHeaderArt config={config} />
          <div className="min-w-0">
            <p className="text-[15px] font-bold tracking-tight">{title}</p>
            <p className={cn('mt-0.5 text-xs leading-5', isDark ? 'text-zinc-400' : 'text-zinc-500')}>
              {config.formSubtitle || 'Help us improve by sharing your thoughts'}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3.5 space-y-3">
        {config.enableType !== false && (
          <div className="grid grid-cols-4 gap-1.5">
            {['Bug', 'Idea', 'Praise', 'Question'].map((type, index) => (
              <div
                key={type}
                className={cn(
                  'border px-1.5 py-1.5 text-center text-[11px] font-medium',
                  index === 1 ? 'font-semibold' : isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-300' : 'border-zinc-200 bg-zinc-50 text-zinc-600',
                )}
                style={{
                  borderRadius: fieldRadius,
                  ...(index === 1 ? { borderColor: primary, backgroundColor: `${primary}18`, color: primary } : {}),
                }}
              >
                {type}
              </div>
            ))}
          </div>
        )}

        <div>
          <label className={cn('text-xs font-semibold', isDark ? 'text-zinc-300' : 'text-zinc-700')}>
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
        </div>

        {(config.customFields || []).slice(0, 3).map((field, idx) => (
          <div key={`${field.id}-${idx}`}>
            {field.type === 'checkbox' ? (
              <div className={cn('flex items-center gap-2 text-xs', isDark ? 'text-zinc-300' : 'text-zinc-700')}>
                <span
                  className={cn('h-3.5 w-3.5 shrink-0 border', isDark ? 'border-zinc-600 bg-zinc-900' : 'border-zinc-300 bg-white')}
                  style={{ borderRadius: isSharp ? '0px' : '3px' }}
                />
                <span>{field.label || 'Checkbox field'}{field.required ? ' *' : ''}</span>
              </div>
            ) : (
              <>
                <label className={cn('text-xs font-semibold', isDark ? 'text-zinc-300' : 'text-zinc-700')}>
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
          <div className="flex items-center gap-1">
            {Array.from({ length: 5 }, (_, index) => (
              <Star
                key={index}
                className="h-4 w-4"
                fill={index < 4 ? '#facc15' : 'transparent'}
                color={index < 4 ? '#eab308' : isDark ? '#52525b' : '#d4d4d8'}
              />
            ))}
            <span className={cn('ml-1.5 text-xs', isDark ? 'text-zinc-400' : 'text-zinc-500')}>Great</span>
          </div>
        )}

        <div>
          <label className={cn('text-xs font-semibold', isDark ? 'text-zinc-300' : 'text-zinc-700')}>{emailLabel}</label>
          <div
            className={cn(
              'mt-1 flex h-8 items-center border px-2.5 text-xs',
              isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-500' : 'border-zinc-200 bg-zinc-50 text-zinc-400',
            )}
            style={{ borderRadius: fieldRadius }}
          >
            you@example.com
          </div>
        </div>

        {config.enableScreenshot && (
          <div
            className={cn(
              'flex items-center gap-2 border border-dashed px-3 py-1.5 text-xs',
              isDark ? 'border-zinc-700 text-zinc-400' : 'border-zinc-300 text-zinc-500',
            )}
            style={{ borderRadius: fieldRadius }}
          >
            <Camera className="h-3.5 w-3.5" />
            Capture screenshot / Choose image
          </div>
        )}

        <button
          type="button"
          className="h-9 w-full text-xs font-semibold transition-opacity hover:opacity-90"
          style={{ backgroundColor: primary, color: submitFg, borderRadius: fieldRadius }}
        >
          {config.submitButtonText || 'Send Feedback'}
        </button>

        {showPoweredBy && (
          <div className="pt-0.5 text-center">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[10px]',
                isDark
                  ? 'border-zinc-700 bg-zinc-900 text-zinc-400'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-500',
              )}
            >
              <span className="font-medium">Powered by</span>
              <span className="font-bold" style={{ color: primary }}>feedbacks.dev</span>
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
  const primary = colorOrDefault(config.primaryColor, '#6366f1')
  const buttonText = config.buttonText || 'Feedback'
  const buttonStyle = config.buttonStyle || 'pill'
  const position = config.position || 'bottom-right'
  const isLeft = position.endsWith('left')
  const alignLauncher = isLeft ? 'justify-start' : 'justify-end'
  const launcherIsTop = position.startsWith('top')
  const filledFg = isLightHex(primary) ? '#111827' : '#ffffff'

  React.useEffect(() => {
    if (controlledViewState === undefined) setInternalViewState('form')
  }, [controlledViewState, mode])

  const launcherProps = (() => {
    switch (buttonStyle) {
      case 'rounded':
        return {
          className: 'inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold shadow-sm transition-transform active:scale-[0.98]',
          style: { backgroundColor: primary, color: filledFg, borderRadius: '10px' } as React.CSSProperties,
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
            borderColor: primary,
            color: primary,
            backgroundColor: (config.stylePreset === 'dark' || backdrop === 'dark') ? '#18181b' : '#ffffff',
            borderRadius: '10px',
          } as React.CSSProperties,
        }
      case 'soft':
        return {
          className: 'inline-flex items-center gap-2 border px-4 py-2 text-xs font-semibold transition-transform active:scale-[0.98]',
          style: { backgroundColor: `${primary}22`, borderColor: `${primary}48`, color: primary, borderRadius: '10px' } as React.CSSProperties,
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
          style: { backgroundColor: primary, color: filledFg, borderRadius: '9999px' } as React.CSSProperties,
        }
      default:
        return {
          className: 'inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold shadow-sm transition-transform active:scale-[0.98]',
          style: { backgroundColor: primary, color: filledFg, borderRadius: '9999px' } as React.CSSProperties,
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
      <MessageSquareText className="h-3.5 w-3.5" />
      {buttonStyle !== 'icon' ? <span>{buttonText}</span> : null}
    </button>
  )

  const stageBg = backdrop === 'dark'
    ? 'bg-[#121214] border-zinc-800'
    : 'bg-[#F4F4F0] border-border'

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
                    : 'border-border bg-white text-zinc-900',
                )}
              >
                <MousePointerClick className="h-3.5 w-3.5" />
                {viewState !== 'launcher' ? 'Close feedback' : 'Your app button'}
              </button>
            )}

            {mode === 'modal' && launcherIsTop && buttonStyle !== 'edge-tab' && (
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
                {mode === 'modal' && buttonStyle === 'edge-tab' && (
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
              <PreviewForm
                config={config}
                showPoweredBy={showPoweredBy}
                compact
                viewState={viewState}
                onCloseSuccess={() => setViewState('form')}
              />
            )}

            {mode === 'modal' && !launcherIsTop && buttonStyle !== 'edge-tab' && (
              <div className={cn('flex', alignLauncher)}>
                {launcher}
              </div>
            )}

            {mode === 'modal' && buttonStyle === 'edge-tab' && viewState !== 'launcher' && (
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
