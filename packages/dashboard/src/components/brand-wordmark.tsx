import Image from 'next/image'
import { cn } from '@/lib/utils'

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
}

export function BrandWordmark({
  className,
  markClassName,
  textClassName,
  dotClassName,
  markSrc = '/new_logo_feedbacks.dev.svg',
  markAnchor = false,
  priority = false,
  intro = false,
  hideMark = false,
}: BrandWordmarkProps) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-display font-bold tracking-[-0.04em]', className)}>
      {!hideMark && (
        <Image
          data-pro-brand-anchor={markAnchor ? '' : undefined}
          src={markSrc}
          alt=""
          width={24}
          height={24}
          priority={priority}
          aria-hidden="true"
          className={cn(
            'h-5 w-5 shrink-0 rounded-none object-contain',
            intro && 'animate-fade-in',
            markClassName,
          )}
        />
      )}
      <span className={cn('tracking-[-0.04em]', intro && 'animate-fade-in', textClassName)}>
        feedbacks<span className={cn('text-foreground', dotClassName)}>.dev</span>
      </span>
    </span>
  )
}
