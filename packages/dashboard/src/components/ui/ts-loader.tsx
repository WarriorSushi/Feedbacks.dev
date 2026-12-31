'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'

const ASCII_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'] as const

/**
 * Terminal-native ASCII spinner matching the feedbacks.dev console craft.
 */
export function TsSpinner({
  className,
  label = 'Loading',
}: {
  className?: string
  label?: string
}) {
  const [frame, setFrame] = React.useState(0)

  React.useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) return undefined
    const timer = window.setInterval(() => {
      setFrame((current) => (current + 1) % ASCII_FRAMES.length)
    }, 85)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <span
      role="status"
      aria-label={label}
      className={cn('inline-flex items-center justify-center font-mono text-sm leading-none text-lapis', className)}
    >
      <span aria-hidden="true">{ASCII_FRAMES[frame]}</span>
    </span>
  )
}

/**
 * TypeSafe Console 0px-radius rectangular pulse skeleton bar.
 */
export function TsSkeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('skeleton h-4 w-full', className)} />
}
