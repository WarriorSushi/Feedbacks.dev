'use client'

import * as React from 'react'
import { Keyboard, X } from 'lucide-react'
import { ModalPortal } from '@/components/ui/modal-portal'
import { useDialogFocusTrap } from '@/hooks/use-dialog-focus-trap'
import { subscribeOpenShortcutsModal } from '@/lib/console-context-bridge'

const SHORTCUT_GROUPS = [
  {
    label: 'Global',
    items: [
      { keys: ['⌘', 'K'], description: 'Open command search & quick actions' },
      { keys: ['⌘', '.'], description: 'Toggle AI Copilot rail' },
      { keys: ['?'], description: 'Show keyboard shortcuts reference' },
      { keys: ['Esc'], description: 'Close active drawer, palette, or modal' },
    ],
  },
  {
    label: 'Feedbacks Inbox',
    items: [
      { keys: ['j', 'k'], description: 'Move selection down or up' },
      { keys: ['Enter'], description: 'Open triage drawer or full view' },
      { keys: ['/'], description: 'Focus search input' },
      { keys: ['x'], description: 'Toggle bulk selection checkbox' },
      { keys: ['c'], description: 'Copy Agent Fix Spec for selected item' },
      { keys: ['s'], description: 'Mark selected item Shipped' },
      { keys: ['p'], description: 'Mark selected item Planned' },
      { keys: ['r'], description: 'Mark selected new item Reviewed' },
    ],
  },
  {
    label: 'Top Issues (Signals)',
    items: [
      { keys: ['j', 'k'], description: 'Move signal selection down or up' },
      { keys: ['Enter'], description: 'Open Signal Inspector drawer' },
      { keys: ['c'], description: 'Copy Signal Agent Fix Spec' },
      { keys: ['s'], description: 'Ship signal & draft What\'s New note' },
    ],
  },
  {
    label: 'Feedbacks Detail',
    items: [
      { keys: ['1', '5'], description: 'Change status (New -> Closed)' },
    ],
  },
] as const

export function KeyboardShortcutsModal() {
  const [open, setOpen] = React.useState(false)
  const dialogRef = React.useRef<HTMLDivElement | null>(null)
  const closeModal = React.useCallback(() => setOpen(false), [])

  useDialogFocusTrap({
    open,
    containerRef: dialogRef,
    onClose: closeModal,
    lockBodyScroll: true,
  })

  React.useEffect(() => {
    const unsubscribe = subscribeOpenShortcutsModal(() => setOpen(true))
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (event.key === '?') {
        const hasOpenDialog = Boolean(
          document.querySelector('[role="dialog"][aria-modal="true"]:not([data-copilot-drawer="true"])'),
        )
        if (hasOpenDialog && !open) return
        event.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      unsubscribe()
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (!open) return null

  return (
    <ModalPortal>
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="keyboard-shortcuts-title"
      onClick={() => setOpen(false)}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-lg overflow-hidden border border-border bg-popover text-popover-foreground shadow-[var(--shadow-float)] focus:outline-none"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 border-b border-border bg-surface-raised/70 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-lapis" />
            <h2 id="keyboard-shortcuts-title" className="text-sm font-semibold text-foreground">
              Keyboard shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close keyboard shortcuts"
            className="flex h-8 w-8 cursor-pointer items-center justify-center border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-surface-soft hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="max-h-[70vh] space-y-5 overflow-y-auto p-5">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.label} className="space-y-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                {group.label}
              </p>
              <div className="divide-y divide-border/60 border border-border bg-card">
                {group.items.map((item) => (
                  <div
                    key={item.description}
                    className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-xs"
                  >
                    <span className="text-foreground">{item.description}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      {item.keys.length === 2 && item.keys[0] === '1' && item.keys[1] === '5' ? (
                        <kbd className="border border-border bg-surface-raised px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                          1 to 5
                        </kbd>
                      ) : item.keys.length === 2 && item.keys[0] === 'j' ? (
                        <>
                          <kbd className="border border-border bg-surface-raised px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                            j
                          </kbd>
                          <span className="text-muted-foreground">/</span>
                          <kbd className="border border-border bg-surface-raised px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                            k
                          </kbd>
                        </>
                      ) : (
                        item.keys.map((key) => (
                          <kbd
                            key={key}
                            className="border border-border bg-surface-raised px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground"
                          >
                            {key}
                          </kbd>
                        ))
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <footer className="flex items-center justify-between border-t border-border bg-surface-raised/60 px-5 py-2.5 font-mono text-[11px] text-muted-foreground">
          <span>Works anywhere outside text inputs</span>
          <span className="text-foreground">Esc to close</span>
        </footer>
      </div>
    </div>
    </ModalPortal>
  )
}
