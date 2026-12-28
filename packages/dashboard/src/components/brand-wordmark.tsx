'use client'

import { cn } from '@/lib/utils'
import { FeedbacksMascot } from '@/components/feedbacks-mascot'

interface BrandWordmarkProps {
  className?: string
  markClassName?: string
  textClassName?: string
  dotClassName?: string
  markSrc?: string
  markAnchor?: boolean
  priority?: boolean
  intro?: boolean
  hideMark?: boolean
  uppercase?: boolean
  animated?: boolean
}

export function BrandWordmark({
  className,
  markClassName,
  textClassName,
  dotClassName,
  markSrc,
  markAnchor = false,
  intro = false,
  hideMark = false,
  uppercase = false,
  animated = true,
}: BrandWordmarkProps) {
  const isPro = Boolean(markSrc && markSrc.includes('pro'))

  return (
    <span className={cn('group/brand inline-flex items-center gap-2 font-logo font-bold tracking-[-0.03em]', className)}>
      {!hideMark && (
        <span
          data-pro-brand-anchor={markAnchor ? '' : undefined}
          className={cn(
            'inline-flex h-5 w-5 shrink-0 items-center justify-center',
            intro && 'animate-fade-in',
            markClassName,
          )}
        >
          <FeedbacksMascot
            mood="idle"
            hoverMood={animated ? 'wink' : undefined}
            showHands={false}
            pro={isPro}
            size={22}
            className="h-full w-full"
          />
        </span>
      )}
      <span className={cn(uppercase ? 'uppercase tracking-[0.04em]' : 'tracking-[-0.03em]', intro && 'animate-fade-in', textClassName)}>
        {uppercase ? 'FEEDBACKS' : 'feedbacks'}
        <span className={cn('text-foreground', dotClassName)}>{uppercase ? '.DEV' : '.dev'}</span>
      </span>
    </span>
  )
}
