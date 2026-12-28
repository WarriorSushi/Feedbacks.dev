'use client'

import * as React from 'react'
import { Bug, Camera, Compass, MessageSquareText, MousePointerClick, Sparkles, Star, Terminal } from 'lucide-react'
import type { SavedWidgetConfig } from '@feedbacks/shared'
import { cn } from '@/lib/utils'

interface WidgetFormPreviewProps {
  config: SavedWidgetConfig
  showPoweredBy?: boolean
  className?: string
}

function colorOrDefault(value: string | undefined, fallback: string) {
  return value && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ? value : fallback
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  if (full.length !== 6) return false
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) > 0.45
}

function PreviewHeaderArt({ config }: { config: SavedWidgetConfig }) {
  const art = config.headerArt
  if (!art || art === 'none') return null

  if (art === 'custom' && config.headerArtUrl) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border border-current/15 bg-black/5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={config.headerArtUrl} alt="" className="h-8 w-8 object-contain" />
      </div>
    )
  }

  const iconClass = 'h-5 w-5'
  const icon = art === 'terminal'
    ? <Terminal className={iconClass} />
    : art === 'bug-radar'
      ? <Bug className={cn(iconClass, 'text-flamingo')} />
      : art === 'spark'
        ? <Sparkles className={cn(iconClass, 'text-lapis')} />
        : <Compass className={cn(iconClass, 'text-teal-500')} />

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-current/15 bg-black/5">
      {icon}
    </div>
  )
}

function PreviewForm({
  config,
  showPoweredBy = true,
  compact = false,
}: {
  config: SavedWidgetConfig
  showPoweredBy?: boolean
  compact?: boolean
}) {
  const primary = colorOrDefault(config.primaryColor, '#F386A1')
  const title = config.formTitle || 'Send Feedback'
  const placeholder = config.messagePlaceholder || "What's on your mind?"
  const emailLabel = config.emailLabel || (config.requireEmail ? 'Email *' : 'Email (optional)')
  const preset = config.stylePreset || 'rounded'
  const isDark = preset === 'dark'
  const isSharp = preset === 'sharp' || preset === 'dark'
  const corner = isSharp ? 'rounded-none' : preset === 'minimal' ? 'rounded-md' : 'rounded-xl'
  const inputCorner = isSharp ? 'rounded-none' : preset === 'minimal' ? 'rounded' : 'rounded-lg'
  const submitFg = isLightHex(primary) ? '#111827' : '#ffffff'

  return (
    <div
      className={cn(
        'border shadow-sm',
        corner,
        isDark ? 'border-zinc-700 bg-[#1E1E1E] text-[#F8F8F2]' : 'bg-white text-zinc-950',
        isSharp && !isDark && 'border-[#1E1E1E]',
        compact ? 'p-4' : 'p-5',
      )}
      style={!isSharp && !isDark ? { borderColor: `${primary}30` } : undefined}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <PreviewHeaderArt config={config} />
          <div className="min-w-0">
            <p className="text-base font-semibold tracking-tight">{title}</p>
            <p className={cn('mt-1 text-xs leading-5', isDark ? 'text-zinc-400' : 'text-zinc-500')}>
              {config.formSubtitle || 'Tell the team what happened, what you expected, or what would help.'}
            </p>
          </div>
        </div>
        <span className={cn('shrink-0 border px-2 py-0.5 font-mono text-[10px] uppercase', isDark ? 'border-zinc-700 text-zinc-400' : 'border-zinc-200 text-zinc-500')}>
          Preview
        </span>
      </div>

      <div className="mt-4 space-y-3">
        {config.enableType !== false && (
          <div className="grid grid-cols-3 gap-2">
            {['Bug', 'Idea', 'Praise'].map((type, index) => (
              <div
                key={type}
                className={cn(
                  'border px-2.5 py-2 text-center text-xs font-medium',
                  inputCorner,
                  index === 1 ? '' : isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-300' : 'border-zinc-200 bg-zinc-50 text-zinc-600',
                )}
                style={index === 1 ? { backgroundColor: primary, borderColor: primary, color: submitFg } : undefined}
              >
                {type}
              </div>
            ))}
          </div>
        )}

        <div>
          <label className={cn('text-xs font-medium', isDark ? 'text-zinc-300' : 'text-zinc-700')}>
            {config.messageLabel || 'Your feedback'} *
          </label>
          <div className={cn(
            'mt-1.5 min-h-[80px] border px-3 py-2.5 text-sm leading-6',
            inputCorner,
            isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-400' : 'border-zinc-200 bg-zinc-50 text-zinc-500',
          )}>
            {placeholder}
          </div>
        </div>

        {(config.customFields || []).slice(0, 3).map((field) => (
          <div key={field.id}>
            {field.type === 'checkbox' ? (
              <div className={cn('flex items-center gap-2 text-xs', isDark ? 'text-zinc-300' : 'text-zinc-700')}>
                <span className={cn('h-3.5 w-3.5 border', isDark ? 'border-zinc-600 bg-zinc-900' : 'border-zinc-300 bg-white')} />
                <span>{field.label}{field.required ? ' *' : ''}</span>
              </div>
            ) : (
              <>
                <label className={cn('text-xs font-medium', isDark ? 'text-zinc-300' : 'text-zinc-700')}>
                  {field.label}{field.required ? ' *' : ''}
                </label>
                <div className={cn(
                  'mt-1 flex h-9 items-center justify-between border px-3 text-xs',
                  inputCorner,
                  isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-400' : 'border-zinc-200 bg-zinc-50 text-zinc-500',
                )}>
                  <span>
                    {field.type === 'select'
                      ? (field.options?.[0] || 'Select an option...')
                      : (field.placeholder || 'Custom response...')}
                  </span>
                  {field.type === 'select' ? <span>▾</span> : null}
                </div>
              </>
            )}
          </div>
        ))}

        <div>
          <label className={cn('text-xs font-medium', isDark ? 'text-zinc-300' : 'text-zinc-700')}>{emailLabel}</label>
          <div className={cn(
            'mt-1.5 flex h-9 items-center border px-3 text-sm',
            inputCorner,
            isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-500' : 'border-zinc-200 bg-zinc-50 text-zinc-400',
          )}>
            you@example.com
          </div>
        </div>

        {config.enableRating !== false && (
          <div className="flex items-center gap-1.5">
            {Array.from({ length: 5 }, (_, index) => (
              <Star
                key={index}
                className="h-4 w-4"
                fill={index < 4 ? primary : 'transparent'}
                color={index < 4 ? primary : isDark ? '#52525b' : '#d4d4d8'}
              />
            ))}
            <span className={cn('ml-2 text-xs', isDark ? 'text-zinc-400' : 'text-zinc-500')}>Great</span>
          </div>
        )}

        {config.enableScreenshot && (
          <div className={cn(
            'flex items-center gap-2 border border-dashed px-3 py-2 text-xs',
            inputCorner,
            isDark ? 'border-zinc-700 text-zinc-400' : 'border-zinc-300 text-zinc-500',
          )}>
            <Camera className="h-4 w-4" />
            Screenshot capture enabled
          </div>
        )}

        <button
          type="button"
          className={cn('h-10 w-full text-sm font-semibold', inputCorner)}
          style={{ backgroundColor: primary, color: submitFg }}
        >
          {config.submitButtonText || 'Send Feedback'}
        </button>

        {showPoweredBy && (
          <div className="pt-1 text-center">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px]',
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

export function WidgetFormPreview({ config, showPoweredBy = true, className }: WidgetFormPreviewProps) {
  const [isFormOpen, setIsFormOpen] = React.useState(true)
  const mode = config.embedMode || 'modal'
  const primary = colorOrDefault(config.primaryColor, '#F386A1')
  const buttonText = config.buttonText || 'Feedback'
  const buttonStyle = config.buttonStyle || 'pill'
  const position = config.position || 'bottom-right'
  const alignLauncher = position.endsWith('left') ? 'justify-start' : 'justify-end'
  const launcherIsTop = position.startsWith('top')
  const filledFg = isLightHex(primary) ? '#111827' : '#ffffff'

  React.useEffect(() => {
    setIsFormOpen(true)
  }, [mode])

  const launcherProps = (() => {
    switch (buttonStyle) {
      case 'rounded':
        return {
          className: 'inline-flex items-center gap-2 rounded-[10px] px-4 py-2 text-sm font-semibold shadow-sm transition-transform active:scale-[0.98]',
          style: { backgroundColor: primary, color: filledFg } as React.CSSProperties,
        }
      case 'sharp':
        return {
          className: 'inline-flex items-center gap-2 rounded-none border-[1.5px] border-[#1E1E1E] px-4 py-2 text-sm font-semibold shadow-[3px_3px_0_#1E1E1E] transition-transform active:scale-[0.98]',
          style: { backgroundColor: primary, color: filledFg } as React.CSSProperties,
        }
      case 'outline':
        return {
          className: 'inline-flex items-center gap-2 rounded-[10px] border-[1.5px] bg-white px-4 py-2 text-sm font-semibold shadow-sm transition-transform active:scale-[0.98] dark:bg-zinc-950',
          style: { borderColor: primary, color: primary } as React.CSSProperties,
        }
      case 'soft':
        return {
          className: 'inline-flex items-center gap-2 rounded-[10px] border px-4 py-2 text-sm font-semibold transition-transform active:scale-[0.98]',
          style: { backgroundColor: `${primary}22`, borderColor: `${primary}48`, color: primary } as React.CSSProperties,
        }
      case 'edge-tab':
        return {
          className: 'inline-flex items-center gap-1.5 rounded-t-md px-3.5 py-1.5 text-xs font-semibold shadow-sm transition-transform active:scale-[0.98]',
          style: { backgroundColor: primary, color: filledFg } as React.CSSProperties,
        }
      case 'icon':
        return {
          className: 'inline-flex h-11 w-11 items-center justify-center rounded-full shadow-md transition-transform active:scale-[0.96]',
          style: { backgroundColor: primary, color: filledFg } as React.CSSProperties,
        }
      default:
        return {
          className: 'inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold shadow-sm transition-transform active:scale-[0.98]',
          style: { backgroundColor: primary, color: filledFg } as React.CSSProperties,
        }
    }
  })()

  const launcher = (
    <button
      type="button"
      aria-pressed={isFormOpen}
      aria-label={buttonText}
      title={buttonStyle === 'icon' ? buttonText : undefined}
      onClick={() => setIsFormOpen((open) => !open)}
      className={launcherProps.className}
      style={launcherProps.style}
    >
      <MessageSquareText className="h-4 w-4" />
      {buttonStyle !== 'icon' ? <span>{buttonText}</span> : null}
      {buttonStyle === 'edge-tab' ? (
        <span className="ml-0.5 rounded bg-black/15 px-1 font-mono text-[9px] uppercase">Edge</span>
      ) : null}
    </button>
  )

  return (
    <div className={cn('widget-theme-preview border border-border bg-surface-soft p-4', className)}>
      {mode === 'inline' ? (
        <PreviewForm config={config} showPoweredBy={showPoweredBy} />
      ) : (
        <div className="space-y-4">
          {mode === 'trigger' && (
            <button
              type="button"
              aria-pressed={isFormOpen}
              onClick={() => setIsFormOpen((open) => !open)}
              className="inline-flex items-center gap-2 border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-transform active:scale-[0.98]"
            >
              <MousePointerClick className="h-4 w-4" />
              {isFormOpen ? 'Close feedback' : 'Open feedback'}
            </button>
          )}

          {mode === 'modal' && launcherIsTop && (
            <div className={cn('flex', alignLauncher)}>
              {launcher}
            </div>
          )}

          {isFormOpen ? (
            <PreviewForm config={config} showPoweredBy={showPoweredBy} compact />
          ) : (
            <div className="border border-dashed border-border bg-background/70 px-4 py-8 text-center text-xs text-muted-foreground">
              Click the launcher to preview the form.
            </div>
          )}

          {mode === 'modal' && !launcherIsTop && (
            <div className={cn('flex', alignLauncher)}>
              {launcher}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
