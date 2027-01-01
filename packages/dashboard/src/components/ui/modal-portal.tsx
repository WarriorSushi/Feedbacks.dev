'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

/**
 * Renders overlays directly under document.body after hydration so ancestor
 * transform, backdrop-filter, overflow, or z-index stacking contexts can never
 * clip or trap modals behind sibling panes.
 */
export function ModalPortal({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted || typeof document === 'undefined') return null
  return createPortal(children, document.body)
}
