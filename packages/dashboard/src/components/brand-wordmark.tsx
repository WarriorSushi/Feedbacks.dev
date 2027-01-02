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
  uppercase?: boolean
  pinkBrand?: boolean
  onDark?: boolean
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
  uppercase = false,
  pinkBrand = false,
  onDark = false,
}: BrandWordmarkProps) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-logo font-bold tracking-[-0.03em]', className)}>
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
      <span className={cn(uppercase ? 'uppercase tracking-[0.04em]' : 'tracking-[-0.03em]', intro && 'animate-fade-in', textClassName)}>
        {pinkBrand ? (
          <>
            <span className={onDark ? 'text-[#F7A1B7]' : 'text-[#B82552] dark:text-[#F7A1B7]'}>
              {uppercase ? 'FEEDBACKS.' : 'feedbacks.'}
            </span>
            <span className={cn(onDark ? 'text-[#FAF9F5]' : 'text-foreground', dotClassName)}>
              {uppercase ? 'DEV' : 'dev'}
            </span>
          </>
        ) : (
          <>
            {uppercase ? 'FEEDBACKS' : 'feedbacks'}
            <span className={cn(onDark ? 'text-[#FAF9F5]' : 'text-foreground', dotClassName)}>
              {uppercase ? '.DEV' : '.dev'}
            </span>
          </>
        )}
      </span>
    </span>
  )
}
