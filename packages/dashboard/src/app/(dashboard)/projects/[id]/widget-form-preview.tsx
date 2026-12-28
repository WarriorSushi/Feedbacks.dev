'use client'

import * as React from 'react'
import { Bug, Camera, Compass, MessageSquareText, MousePointerClick, Sparkles, Star, Terminal } from 'lucide-react'
import type { SavedWidgetConfig } from '@feedbacks/shared'
import { cn } from '@/lib/utils'
import { FeedbacksMascot } from '@/components/feedbacks-mascot'

interface WidgetFormPreviewProps {
  config: SavedWidgetConfig
  className?: string
}

function colorOrDefault(value: string | undefined, fallback: string) {
  return value && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ? value : fallback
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

  if (art === 'mascot') {
    return <FeedbacksMascot mood="hello" showHands={false} size={40} className="shrink-0" />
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

function PreviewForm({ config, compact = false }: { config: SavedWidgetConfig; compact?: boolean }) {
  const primary = colorOrDefault(config.primaryColor, '#F386A1')
  const title = config.formTitle || 'Send Feedback'
  const placeholder = config.messagePlaceholder || "What's on your mind?"
  const emailLabel = config.emailLabel || (config.requireEmail ? 'Email *' : 'Email (optional)')
  const preset = config.stylePreset || 'rounded'
  const isDark = preset === 'dark'
  const isSharp = preset === 'sharp' || preset === 'dark'
  const corner = isSharp ? 'rounded-none' : preset === 'minimal' ? 'rounded-md' : 'rounded-xl'
  const inputCorner = isSharp ? 'rounded-none' : preset === 'minimal' ? 'rounded' : 'rounded-lg'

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
                  index === 1 ? 'text-white' : isDark ? 'border-zinc-700 bg-zinc-900 text-zinc-300' : 'border-zinc-200 bg-zinc-50 text-zinc-600',
                )}
                style={index === 1 ? { backgroundColor: primary, borderColor: primary } : undefined}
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
            'mt-1.5 min-h-[86px] border px-3 py-2.5 text-sm leading-6',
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
          className={cn('h-10 w-full text-sm font-semibold text-white', inputCorner)}
          style={{ backgroundColor: primary }}
        >
          {config.submitButtonText || 'Send Feedback'}
        </button>
      </div>
    </div>
  )
}

export function WidgetFormPreview({ config, className }: WidgetFormPreviewProps) {
  const [isFormOpen, setIsFormOpen] = React.useState(true)
  const mode = config.embedMode || 'modal'
  const primary = colorOrDefault(config.primaryColor, '#F386A1')
  const buttonText = config.buttonText || 'Feedback'
  const position = config.position || 'bottom-right'
  const alignLauncher = position.endsWith('left') ? 'justify-start' : 'justify-end'
  const launcherIsTop = position.startsWith('top')

  React.useEffect(() => {
    setIsFormOpen(true)
  }, [mode])

  const launcher = (
    <button
      type="button"
      aria-pressed={isFormOpen}
      onClick={() => setIsFormOpen((open) => !open)}
      className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-white shadow-sm transition-transform active:scale-[0.98]"
      style={{ backgroundColor: primary }}
    >
      <MessageSquareText className="h-4 w-4" />
      {buttonText}
    </button>
  )

  return (
    <div className={cn('widget-theme-preview border border-border bg-surface-soft p-4', className)}>
      {mode === 'inline' ? (
        <PreviewForm config={config} />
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
            <PreviewForm config={config} compact />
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
