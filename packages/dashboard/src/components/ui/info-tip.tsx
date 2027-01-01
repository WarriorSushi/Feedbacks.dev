'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Copy, Info, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface InfoTipProps {
  label?: string
  title: string
  description: string
  useCase?: string
  agentPrompt?: string
  className?: string
  align?: 'start' | 'center' | 'end'
}

export function InfoTip({
  label,
  title,
  description,
  useCase,
  agentPrompt,
  className,
}: InfoTipProps) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [coords, setCoords] = useState<{ top: number; left: number; placement: 'bottom' | 'top' }>({
    top: 0,
    left: 0,
    placement: 'bottom',
  })
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const popoverRef = useRef<HTMLDivElement | null>(null)
  const popoverId = useId()

  useEffect(() => {
    if (!open) return

    const updatePosition = () => {
      const btn = triggerRef.current
      if (!btn) return
      const rect = btn.getBoundingClientRect()
      const width = Math.min(316, window.innerWidth - 24)
      const estimatedHeight = agentPrompt ? 215 : useCase ? 165 : 120
      const spaceBelow = window.innerHeight - rect.bottom
      const placement: 'bottom' | 'top' =
        spaceBelow < estimatedHeight + 16 && rect.top > estimatedHeight + 16 ? 'top' : 'bottom'
      const rawLeft = rect.left + rect.width / 2 - width / 2
      const clampedLeft = Math.max(12, Math.min(rawLeft, window.innerWidth - width - 12))
      const top = placement === 'bottom' ? rect.bottom + 8 : Math.max(12, rect.top - estimatedHeight - 8)
      setCoords({ top, left: clampedLeft, placement })
    }

    updatePosition()

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null
      if (!target) return
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return
      setOpen(false)
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [open, agentPrompt, useCase])

  const handleCopyPrompt = async () => {
    if (!agentPrompt) return
    try {
      await navigator.clipboard.writeText(agentPrompt)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label || `Learn about ${title}`}
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setOpen((prev) => !prev)
        }}
        className={cn(
          'inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground/75 transition-colors hover:bg-surface-raised hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          open && 'bg-lapis-soft text-lapis',
          className,
        )}
      >
        <Info className="h-3.5 w-3.5" />
      </button>

      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={popoverRef}
              id={popoverId}
              role="dialog"
              aria-label={title}
              style={{
                position: 'fixed',
                top: coords.top,
                left: coords.left,
                width: 'min(316px, calc(100vw - 24px))',
              }}
              className="z-[110] rounded-sm border border-border bg-card p-3.5 text-left text-card-foreground shadow-[0_14px_34px_rgba(15,23,42,0.16)] animate-in fade-in-0 zoom-in-95 duration-150"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold tracking-tight text-foreground">{title}</p>
                <span className="rounded-sm bg-lapis-soft/80 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-lapis">
                  Guide
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{description}</p>

              {useCase ? (
                <div className="mt-2.5 rounded-sm border border-border/80 bg-surface-raised/70 px-2.5 py-2">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-foreground/80">
                    Real use case
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">{useCase}</p>
                </div>
              ) : null}

              {agentPrompt ? (
                <div className="mt-2.5 border-t border-border/70 pt-2.5">
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className="inline-flex w-full items-center justify-between gap-2 rounded-sm border border-lapis/30 bg-lapis-soft/50 px-2.5 py-1.5 text-left text-[11px] font-medium text-lapis transition-colors hover:bg-lapis-soft"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Sparkles className="h-3 w-3 shrink-0" />
                      <span className="truncate">{copied ? 'Copied AI prompt' : 'Copy prompt for your AI'}</span>
                    </span>
                    {copied ? <Check className="h-3 w-3 shrink-0" /> : <Copy className="h-3 w-3 shrink-0" />}
                  </button>
                </div>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
