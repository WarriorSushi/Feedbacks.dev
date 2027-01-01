'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { dispatchRightDrawerState } from '@/lib/console-context-bridge'

export type RightDrawerSize = 'sm' | 'md' | 'lg'

const WIDTH_CLASSES: Record<RightDrawerSize, string> = {
  sm: 'w-full sm:w-[400px]',
  md: 'w-full sm:w-[480px]',
  lg: 'w-full sm:w-[560px]',
}

export interface RightDrawerProps {
  open: boolean
  onClose: () => void
  title: string
  eyebrow?: string
  description?: string
  headerAction?: React.ReactNode
  footer?: React.ReactNode
  size?: RightDrawerSize
  disableScrimClose?: boolean
  drawerKind?: 'triage' | 'modal'
  children: React.ReactNode
  className?: string
}

/**
 * Shared Supabase/Linear-style right slide-over sheet primitive.
 * Keeps center canvases calm and wide while secondary creation, editing,
 * configuration, and record-inspection flows open smoothly on the right.
 */
export function RightDrawer({
  open,
  onClose,
  title,
  eyebrow,
  description,
  headerAction,
  footer,
  size = 'md',
  disableScrimClose = false,
  drawerKind,
  children,
  className,
}: RightDrawerProps) {
  const [mounted, setMounted] = React.useState(false)
  const titleId = React.useId()
  const descId = React.useId()
  const panelRef = React.useRef<HTMLDivElement | null>(null)
  const previousFocusRef = React.useRef<HTMLElement | null>(null)
  const onCloseRef = React.useRef(onClose)
  onCloseRef.current = onClose

  React.useEffect(() => {
    setMounted(true)
  }, [])

  React.useEffect(() => {
    if (!open) return
    previousFocusRef.current = document.activeElement as HTMLElement | null
    const main = document.querySelector<HTMLElement>('main')
    if (main) {
      const currentLocks = Number(main.dataset.drawerLockCount || '0')
      if (currentLocks === 0) {
        main.dataset.prevOverflow = main.style.overflow || ''
        main.style.overflow = 'hidden'
      }
      main.dataset.drawerLockCount = String(currentLocks + 1)
    }

    const getFocusables = () =>
      Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) || [],
      )

    const frame = window.requestAnimationFrame(() => {
      const panel = panelRef.current
      if (!panel) return
      const firstFocusable = getFocusables()[0]
      ;(firstFocusable || panel).focus()
    })

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key === 'Tab') {
        const items = getFocusables()
        if (items.length === 0) {
          event.preventDefault()
          panelRef.current?.focus()
          return
        }
        const first = items[0]
        const last = items[items.length - 1]
        if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    dispatchRightDrawerState(1)
    return () => {
      dispatchRightDrawerState(-1)
      window.cancelAnimationFrame(frame)
      document.removeEventListener('keydown', handleKeyDown)
      if (main) {
        const nextLocks = Math.max(0, Number(main.dataset.drawerLockCount || '1') - 1)
        if (nextLocks === 0) {
          main.style.overflow = main.dataset.prevOverflow || ''
          delete main.dataset.drawerLockCount
          delete main.dataset.prevOverflow
        } else {
          main.dataset.drawerLockCount = String(nextLocks)
        }
      }
      previousFocusRef.current?.focus?.()
    }
  }, [open])

  if (!open || !mounted) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Semi-transparent scrim */}
      <div
        aria-hidden="true"
        onClick={disableScrimClose ? undefined : onClose}
        className="animate-fade-in fixed inset-0 bg-black/45 backdrop-blur-[1px]"
      />

      {/* Slide-over drawer shell */}
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        data-triage-drawer={drawerKind === 'triage' ? 'true' : undefined}
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cn(
          'animate-drawer-in relative z-10 flex h-dvh max-w-[96vw] flex-col rounded-none border-l border-border bg-card text-card-foreground shadow-[var(--shadow-float)] focus:outline-none',
          WIDTH_CLASSES[size],
          className,
        )}
      >
        {/* Pinned Header */}
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border bg-surface-raised/85 px-5 py-4">
          <div className="min-w-0 flex-1">
            {eyebrow ? (
              <p className="mb-1 inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                <span aria-hidden="true" className="h-1.5 w-1.5 bg-flamingo" />
                {eyebrow}
              </p>
            ) : null}
            <h2
              id={titleId}
              className="truncate font-display text-base font-semibold tracking-[-0.02em] text-foreground"
            >
              {title}
            </h2>
            {description ? (
              <p id={descId} className="mt-1 text-xs leading-5 text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {headerAction}
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${title}`}
              className="flex h-10 w-10 cursor-pointer items-center justify-center border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-surface-soft hover:text-foreground sm:h-8 sm:w-8"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          {children}
        </div>

        {/* Pinned Footer */}
        {footer ? (
          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-surface-raised/60 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            {footer}
          </footer>
        ) : null}
      </aside>
    </div>,
    document.body,
  )
}
