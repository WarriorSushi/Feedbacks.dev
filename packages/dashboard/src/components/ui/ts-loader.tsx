import { cn } from '@/lib/utils'
import { FeedbacksMascot } from '@/components/feedbacks-mascot'

/**
 * Living Logo Orbital Spinner: morphs the feedbacks.dev bar + two dots into a crisp pixel loader.
 */
export function TsSpinner({
  className,
  label = 'Loading',
}: {
  className?: string
  label?: string
}) {
  return (
    <span role="status" aria-label={label} className={cn('inline-flex items-center justify-center', className)}>
      <FeedbacksMascot mood="loading" showHands={false} size={22} className="h-full w-full" />
    </span>
  )
}

/**
 * TypeSafe Console 0px-radius rectangular pulse skeleton bar.
 */
export function TsSkeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('skeleton h-4 w-full', className)} />
}
