'use client'

import * as React from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

export interface UseDialogFocusTrapOptions {
  open: boolean
  containerRef: React.RefObject<HTMLElement | null>
  onClose?: () => void
  initialFocusRef?: React.RefObject<HTMLElement | null>
  lockBodyScroll?: boolean
  closeOnEscape?: boolean
}

export function useDialogFocusTrap({
  open,
  containerRef,
  onClose,
  initialFocusRef,
  lockBodyScroll = false,
  closeOnEscape = true,
}: UseDialogFocusTrapOptions) {
  const onCloseRef = React.useRef(onClose)
  onCloseRef.current = onClose
  const previousFocusRef = React.useRef<HTMLElement | null>(null)

  React.useEffect(() => {
    if (!open) return

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null

    const prevOverflow = lockBodyScroll ? document.body.style.overflow : ''
    if (lockBodyScroll) {
      document.body.style.overflow = 'hidden'
    }

    const getFocusables = () =>
      Array.from(containerRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) || []).filter(
        (el) => !el.hasAttribute('hidden') && el.offsetParent !== null,
      )

    const frame = window.requestAnimationFrame(() => {
      if (initialFocusRef?.current) {
        initialFocusRef.current.focus()
        return
      }
      const first = getFocusables()[0]
      if (first) {
        first.focus()
      } else {
        containerRef.current?.focus()
      }
    })

    const handleKeyDown = (event: KeyboardEvent) => {
      if (closeOnEscape && event.key === 'Escape' && onCloseRef.current) {
        event.preventDefault()
        event.stopPropagation()
        onCloseRef.current()
        return
      }

      if (event.key !== 'Tab') return
      const items = getFocusables()
      const container = containerRef.current
      if (!container) return

      if (items.length === 0) {
        event.preventDefault()
        container.focus()
        return
      }

      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement

      if (!container.contains(active)) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
        return
      }

      if (event.shiftKey && (active === first || active === container)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('keydown', handleKeyDown)
      if (lockBodyScroll) {
        document.body.style.overflow = prevOverflow
      }
      const prev = previousFocusRef.current
      if (prev && prev.isConnected) {
        prev.focus()
      }
    }
  }, [open, containerRef, initialFocusRef, lockBodyScroll, closeOnEscape])
}
