'use client'

import * as React from 'react'
import { useToast } from '@/hooks/use-toast'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Toaster() {
  const { toasts, dismiss } = useToast()

  return (
    <div
      data-toast-viewport
      className="pointer-events-none fixed left-1/2 top-3 z-[90] mt-9 flex w-[min(92vw,360px)] -translate-x-1/2 flex-col items-center gap-1.5"
      aria-atomic="true"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.variant === 'destructive' ? 'alert' : 'status'}
          aria-live={t.variant === 'destructive' ? 'assertive' : 'polite'}
          className={cn(
            'animate-toast-in pointer-events-auto w-full rounded-md border px-3 py-2 text-xs shadow-[var(--shadow-float)] backdrop-blur-md',
            t.variant === 'destructive'
              ? 'border-destructive/50 bg-destructive text-destructive-foreground'
              : 'border-border bg-card/95 text-foreground',
          )}
        >
          <div className="flex items-start gap-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold leading-4">{t.title}</p>
              {t.description ? (
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 opacity-80">{t.description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="-mr-1.5 -mt-1 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded opacity-65 transition-[opacity,background-color] hover:bg-foreground/10 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
