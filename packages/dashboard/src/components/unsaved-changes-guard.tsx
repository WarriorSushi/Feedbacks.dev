'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ModalPortal } from '@/components/ui/modal-portal'

interface UnsavedChangesGuardProps {
  isDirty: boolean
  saving?: boolean
  onSave: () => Promise<boolean | void> | boolean | void
  onDiscard: () => void
  title?: string
  description?: string
}

export function UnsavedChangesGuard({
  isDirty,
  saving = false,
  onSave,
  onDiscard,
  title = 'Unsaved changes',
  description = 'You have unsaved edits on this page. Save before leaving or discard them?',
}: UnsavedChangesGuardProps) {
  const router = useRouter()
  const [pendingHref, setPendingHref] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  const isDirtyRef = React.useRef(isDirty)
  isDirtyRef.current = isDirty

  React.useEffect(() => {
    if (!isDirty) return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])

  React.useEffect(() => {
    if (!isDirty) return

    const onClickCapture = (event: MouseEvent) => {
      if (!isDirtyRef.current) return
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

      const target = event.target as HTMLElement | null
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null
      if (!anchor) return
      if (anchor.target && anchor.target !== '_self') return
      if (anchor.hasAttribute('download')) return

      const rawHref = anchor.getAttribute('href') || ''
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:') || rawHref.startsWith('javascript:')) {
        return
      }

      let nextUrl: URL
      try {
        nextUrl = new URL(anchor.href, window.location.href)
      } catch {
        return
      }

      if (nextUrl.origin !== window.location.origin) return
      if (
        nextUrl.pathname === window.location.pathname
        && nextUrl.search === window.location.search
        && nextUrl.hash === window.location.hash
      ) {
        return
      }
      if (nextUrl.pathname === window.location.pathname && nextUrl.search === window.location.search && nextUrl.hash) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      setPendingHref(`${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`)
    }

    document.addEventListener('click', onClickCapture, true)
    return () => document.removeEventListener('click', onClickCapture, true)
  }, [isDirty])

  const keepEditingRef = React.useRef<HTMLButtonElement | null>(null)
  const previousFocusRef = React.useRef<HTMLElement | null>(null)

  React.useEffect(() => {
    if (!pendingHref) return
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const frame = window.requestAnimationFrame(() => {
      keepEditingRef.current?.focus()
    })
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy && !saving) setPendingHref(null)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('keydown', onKeyDown)
      previousFocusRef.current?.focus?.()
    }
  }, [busy, pendingHref, saving])

  if (!pendingHref) return null

  const handleDiscardAndLeave = () => {
    const dest = pendingHref
    setPendingHref(null)
    onDiscard()
    router.push(dest)
  }

  const handleSaveAndLeave = async () => {
    const dest = pendingHref
    setBusy(true)
    try {
      const ok = await onSave()
      if (ok === false) {
        setPendingHref(null)
        return
      }
      setPendingHref(null)
      router.push(dest)
    } finally {
      setBusy(false)
    }
  }

  const disabled = busy || saving

  return (
    <ModalPortal>
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unsaved-changes-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !disabled) setPendingHref(null)
      }}
    >
      <div className="w-full max-w-md border border-border bg-card p-5 shadow-[var(--shadow-float)]">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 id="unsaved-changes-title" className="text-sm font-semibold text-foreground">
              {title}
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {description}
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <Button ref={keepEditingRef} type="button" variant="outline" size="sm" disabled={disabled} onClick={() => setPendingHref(null)}>
            Keep editing
          </Button>
          <Button type="button" variant="destructive" size="sm" disabled={disabled} onClick={handleDiscardAndLeave}>
            Discard &amp; leave
          </Button>
          <Button type="button" size="sm" disabled={disabled} onClick={() => void handleSaveAndLeave()}>
            {disabled ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
            Save &amp; leave
          </Button>
        </div>
      </div>
    </div>
    </ModalPortal>
  )
}
