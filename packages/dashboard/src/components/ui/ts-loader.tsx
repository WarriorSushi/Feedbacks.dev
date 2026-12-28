import { cn } from '@/lib/utils'

/**
 * TypeSafe Console partial-ring SVG spinner (clean 16px-24px async indicator).
 */
export function TsSpinner({
  className,
  label = 'Loading',
}: {
  className?: string
  label?: string
}) {
  return (
    <span role="status" aria-label={label} className="inline-flex items-center justify-center">
      <svg
        className={cn('h-5 w-5 animate-spin text-muted-foreground', className)}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeWidth="2"
          strokeOpacity="0.18"
        />
        <path
          d="M21 12a9 9 0 0 0-9-9"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="square"
        />
      </svg>
    </span>
  )
}

/**
 * TypeSafe Console 0px-radius rectangular pulse skeleton bar.
 */
export function TsSkeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('skeleton h-4 w-full', className)} />
}
