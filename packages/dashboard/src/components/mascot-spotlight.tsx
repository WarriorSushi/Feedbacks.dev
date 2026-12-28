'use client'

import { cn } from '@/lib/utils'
import { FeedbacksMascot, type MascotMood } from '@/components/feedbacks-mascot'

export type MascotVariant =
  | 'early-adopter'
  | 'docs'
  | 'settings'
  | 'tour'
  | 'pro-for-free'
  | 'billing'

const VARIANT_TO_MOOD: Record<MascotVariant, MascotMood> = {
  'early-adopter': 'host',
  docs: 'librarian',
  settings: 'mechanic',
  tour: 'navigator',
  'pro-for-free': 'gift',
  billing: 'billing',
}

export function MascotSpotlight({
  variant,
  mood,
  className,
}: {
  variant?: MascotVariant
  mood?: MascotMood
  src?: string
  className?: string
  sizes?: string
  priority?: boolean
}) {
  const resolvedMood = mood || VARIANT_TO_MOOD[variant || 'docs'] || 'hello'

  return (
    <span
      className={cn(
        'mascot-spotlight relative isolate inline-flex shrink-0 items-center justify-center',
        className,
      )}
      aria-hidden="true"
    >
      <span className="mascot-spotlight-glow pointer-events-none absolute inset-[18%] -z-10 rounded-full bg-flamingo/20 blur-xl" />
      <FeedbacksMascot
        mood={resolvedMood}
        interactive
        size={96}
        className="h-full w-full"
      />
    </span>
  )
}
