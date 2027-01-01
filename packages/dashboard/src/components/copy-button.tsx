'use client'

import * as React from 'react'
import { Check, Copy } from 'lucide-react'
import { Button, type ButtonProps } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface CopyButtonProps extends Omit<ButtonProps, 'onClick'> {
  value: string
  label?: string
  copiedLabel?: string
  iconOnly?: boolean
  onCopied?: () => void
}

export function CopyButton({
  value,
  label = 'Copy',
  copiedLabel = 'Copied',
  iconOnly = false,
  onCopied,
  className,
  disabled,
  ...props
}: CopyButtonProps) {
  const [copied, setCopied] = React.useState(false)
  const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  React.useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      onCopied?.()
      setCopied(true)
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      timeoutRef.current = setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard API may fail if document lost focus or permissions were denied.
    }
  }

  const visibleLabel = copied ? copiedLabel : label

  const { variant, ...buttonProps } = props
  const checkColorClass =
    !variant || variant === 'default' ? 'text-primary-foreground' : 'text-emerald-700 dark:text-live'

  return (
    <Button
      type="button"
      variant={variant}
      onClick={() => void handleCopy()}
      disabled={disabled || !value}
      aria-label={iconOnly ? visibleLabel : undefined}
      className={cn('transition-colors', className)}
      {...buttonProps}
    >
      <span
        aria-hidden="true"
        className={cn('inline-grid items-center justify-items-center [&>*]:[grid-area:1/1]', !iconOnly && 'mr-2')}
      >
        <Copy
          className={cn(
            'h-4 w-4 transition-[transform,opacity] duration-150 ease-out',
            copied ? 'scale-50 opacity-0' : 'scale-100 opacity-100',
          )}
        />
        <Check
          className={cn(
            'h-4 w-4 transition-[transform,opacity] duration-150 ease-out',
            checkColorClass,
            copied ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
          )}
        />
      </span>
      {iconOnly ? <span className="sr-only" aria-live="polite">{visibleLabel}</span> : <span aria-live="polite">{visibleLabel}</span>}
    </Button>
  )
}
