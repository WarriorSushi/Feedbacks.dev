'use client'

import * as React from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Bug,
  Code2,
  Lightbulb,
  Map,
  Megaphone,
  Pause,
  Play,
  ScanSearch,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const useCases = [
  {
    title: 'A user found a bug you cannot reproduce.',
    body: 'Page, browser, screenshot, and message arrive together.',
    icon: Bug,
    hue: 136,
  },
  {
    title: 'Three users asked for the same feature.',
    body: 'See every request before you decide what to build.',
    icon: Lightbulb,
    hue: 74,
  },
  {
    title: 'You fixed the problem they reported.',
    body: 'Tell affected users with one short in-app update.',
    icon: Megaphone,
    hue: 198,
  },
  {
    title: 'A beta tester got stuck on one screen.',
    body: 'See their screen before asking a follow-up question.',
    icon: ScanSearch,
    hue: 302,
  },
  {
    title: 'Your client wants one place for feedback.',
    body: 'Share one board for ideas, votes, replies, and status.',
    icon: Map,
    hue: 32,
  },
  {
    title: 'Your AI-built app changes every week.',
    body: 'Change forms and routing without reinstalling anything.',
    icon: Code2,
    hue: 158,
  },
] as const

type AuthUseCaseCarouselProps = {
  compact?: boolean
  displayMode?: 'desktop' | 'mobile'
}

const AUTO_ADVANCE_MS = 4_800

export function AuthUseCaseCarousel({
  compact = false,
  displayMode = 'desktop',
}: AuthUseCaseCarouselProps) {
  const [activeIndex, setActiveIndex] = React.useState(0)
  const [rotationEnabled, setRotationEnabled] = React.useState(true)
  const [pageVisible, setPageVisible] = React.useState(true)
  const [reducedMotion, setReducedMotion] = React.useState(false)
  const [viewportActive, setViewportActive] = React.useState(true)

  React.useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updateMotionPreference = () => setReducedMotion(media.matches)
    updateMotionPreference()
    media.addEventListener('change', updateMotionPreference)
    return () => media.removeEventListener('change', updateMotionPreference)
  }, [])

  React.useEffect(() => {
    const updateVisibility = () => setPageVisible(document.visibilityState === 'visible')
    updateVisibility()
    document.addEventListener('visibilitychange', updateVisibility)
    return () => document.removeEventListener('visibilitychange', updateVisibility)
  }, [])

  React.useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)')
    const updateViewport = () => setViewportActive(displayMode === 'desktop' ? media.matches : !media.matches)
    updateViewport()
    media.addEventListener('change', updateViewport)
    return () => media.removeEventListener('change', updateViewport)
  }, [displayMode])

  const rotating = rotationEnabled && viewportActive && pageVisible && !reducedMotion

  React.useEffect(() => {
    if (!rotating) return
    const timer = window.setTimeout(
      () => setActiveIndex((current) => (current + 1) % useCases.length),
      AUTO_ADVANCE_MS,
    )
    return () => window.clearTimeout(timer)
  }, [activeIndex, rotating])

  const showPrevious = () => {
    setActiveIndex((current) => (current - 1 + useCases.length) % useCases.length)
  }

  const showNext = () => {
    setActiveIndex((current) => (current + 1) % useCases.length)
  }

  return (
    <div
      className={cn('auth-use-case-carousel w-full min-w-0', compact ? 'py-4' : 'py-2')}
      data-compact={compact ? 'true' : 'false'}
      data-display-mode={displayMode}
      role="region"
      aria-roledescription="carousel"
      aria-label="Ways to use feedbacks.dev"
      onClickCapture={(event) => {
        if (!(event.target as Element).closest('[data-rotation-control]')) setRotationEnabled(false)
      }}
      onFocusCapture={(event) => {
        if (!(event.target as Element).closest('[data-rotation-control]')) setRotationEnabled(false)
      }}
    >
      <div className="auth-use-case-viewport">
        <div
          className="auth-use-case-track"
          style={{ transform: `translate3d(-${activeIndex * 100}%, 0, 0)` }}
          aria-live={rotating ? 'off' : 'polite'}
          aria-atomic="false"
        >
          {useCases.map((useCase, index) => {
            const Icon = useCase.icon
            const active = activeIndex === index
            return (
              <article
                key={useCase.title}
                className="auth-use-case-card"
                aria-hidden={!active}
                aria-label={`${index + 1} of ${useCases.length}: ${useCase.title}`}
                aria-roledescription="slide"
                role="group"
                data-active={active}
                style={{ '--auth-card-hue': useCase.hue } as React.CSSProperties}
              >
                {!compact && (
                  <>
                    <span aria-hidden="true" className="pointer-events-none absolute top-0 left-0 h-[7px] w-[7px] border-t border-l border-flamingo/45" />
                    <span aria-hidden="true" className="pointer-events-none absolute top-0 right-0 h-[7px] w-[7px] border-t border-r border-white/20" />
                    <span aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 h-[7px] w-[7px] border-b border-l border-white/20" />
                    <span aria-hidden="true" className="pointer-events-none absolute right-0 bottom-0 h-[7px] w-[7px] border-r border-b border-flamingo/45" />
                  </>
                )}
                <div className="auth-use-case-copy relative z-[1] flex h-full flex-col justify-between">
                  <div className="flex items-start justify-between gap-5">
                    <div className="min-w-0 flex-1">
                      <p className={cn(
                        'mb-2.5 inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em]',
                        compact ? 'text-muted-foreground' : 'text-[#B4B4C2]',
                      )}>
                        <span aria-hidden="true" className="h-1.5 w-1.5 bg-flamingo/85" />
                        <span>
                          {compact
                            ? `${String(index + 1).padStart(2, '0')} / ${String(useCases.length).padStart(2, '0')}`
                            : `[ ${String(index + 1).padStart(2, '0')} / ${String(useCases.length).padStart(2, '0')} ]`}
                        </span>
                      </p>
                      <h2 className={cn(
                        'auth-use-case-title max-w-md font-display text-[1.45rem] font-semibold leading-[1.12] tracking-[-0.03em] xl:text-[1.6rem]',
                        compact ? 'text-foreground' : 'text-[#ECECF1]',
                      )}>
                        {useCase.title}
                      </h2>
                      <p className={cn(
                        'auth-use-case-body mt-2.5 max-w-md text-[13.5px] leading-6',
                        compact ? 'text-muted-foreground' : 'text-[#9696A4]',
                      )}>
                        {useCase.body}
                      </p>
                    </div>
                    <div className="auth-card-signal shrink-0" aria-hidden="true">
                      <span className="auth-card-signal-disc">
                        <span className="auth-card-signal-core"><Icon className="h-5 w-5" /></span>
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-5">
        <div
          className={cn(
            'flex items-center gap-0.5 px-2 py-1',
            !compact && 'border border-white/12 bg-[#0E0E13]/80 backdrop-blur-md',
          )}
          aria-label="Choose a use case"
        >
          {useCases.map((useCase, index) => (
            <button
              key={useCase.title}
              type="button"
              aria-label={`Show slide ${index + 1}: ${useCase.title}`}
              aria-pressed={activeIndex === index}
              onClick={() => setActiveIndex(index)}
              className="group flex min-h-7 min-w-6 items-center justify-center px-1"
            >
              <span
                className={cn(
                  'auth-carousel-dot relative block h-1.5 overflow-hidden rounded-full transition-all',
                  compact
                    ? activeIndex === index
                      ? 'w-8 bg-foreground/20'
                      : 'w-2.5 bg-foreground/15 group-hover:bg-foreground/30'
                    : activeIndex === index
                      ? 'w-9 bg-white/20'
                      : 'w-2.5 bg-white/15 group-hover:bg-white/40',
                )}
              >
                {activeIndex === index && (
                  <span
                    key={`${activeIndex}-${rotationEnabled}`}
                    className="auth-carousel-dot-progress absolute inset-y-0 left-0 w-full origin-left bg-flamingo/85"
                    style={{ animationPlayState: rotating ? 'running' : 'paused' }}
                  />
                )}
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-rotation-control
            disabled={reducedMotion}
            onClick={() => setRotationEnabled((enabled) => !enabled)}
            aria-label={reducedMotion
              ? 'Automatic story rotation is unavailable while reduced motion is enabled'
              : rotationEnabled
                ? 'Stop automatic story rotation'
                : 'Start automatic story rotation'}
            title={reducedMotion ? 'Motion reduced' : rotationEnabled ? 'Pause stories' : 'Play stories'}
            className={cn(
              'auth-rotation-control inline-flex h-9 w-9 items-center justify-center border transition-colors disabled:cursor-default disabled:opacity-50',
              compact
                ? 'border-border bg-card text-foreground hover:bg-surface-raised'
                : 'border-white/12 bg-[#0E0E13]/80 text-[#D4D4DC] backdrop-blur-md hover:border-flamingo/60 hover:bg-[#16161E] hover:text-white',
            )}
          >
            {rotationEnabled && !reducedMotion ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={showPrevious}
            aria-label="Show previous use case"
            className={cn(
              'inline-flex h-9 w-9 items-center justify-center border transition-colors',
              compact
                ? 'border-border bg-card text-foreground hover:bg-surface-raised'
                : 'border-white/12 bg-[#0E0E13]/80 text-[#D4D4DC] backdrop-blur-md hover:border-flamingo/60 hover:bg-[#16161E] hover:text-white',
            )}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={showNext}
            aria-label="Show next use case"
            className={cn(
              'inline-flex h-9 w-9 items-center justify-center border transition-colors',
              compact
                ? 'border-border bg-card text-foreground hover:bg-surface-raised'
                : 'border-white/12 bg-[#0E0E13]/80 text-[#D4D4DC] backdrop-blur-md hover:border-flamingo/60 hover:bg-[#16161E] hover:text-white',
            )}
          >
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
