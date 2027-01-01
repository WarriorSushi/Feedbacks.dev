'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface CustomSelectOption<T extends string = string> {
  value: T
  label: string
}

interface CustomSelectProps<T extends string = string> {
  id?: string
  value: T
  onChange: (value: T) => void
  options: CustomSelectOption<T>[]
  ariaLabel?: string
  placeholder?: string
  disabled?: boolean
  leadingIcon?: React.ReactNode
  className?: string
  triggerClassName?: string
  size?: 'sm' | 'md' | 'lg'
  mono?: boolean
}

export function CustomSelect<T extends string = string>({
  id,
  value,
  onChange,
  options,
  ariaLabel,
  placeholder = 'Select...',
  disabled = false,
  leadingIcon,
  className,
  triggerClassName,
  size = 'md',
  mono = false,
}: CustomSelectProps<T>) {
  const listboxId = React.useId()
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const menuRef = React.useRef<HTMLDivElement>(null)
  const [open, setOpen] = React.useState(false)
  const [highlightedIndex, setHighlightedIndex] = React.useState(() =>
    Math.max(0, options.findIndex((option) => option.value === value)),
  )
  const [menuStyle, setMenuStyle] = React.useState<React.CSSProperties>({})

  const selectedOption = options.find((option) => option.value === value)

  const updateMenuPosition = React.useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const estimatedHeight = Math.min(options.length * 36 + 8, 280)
    const spaceBelow = window.innerHeight - rect.bottom
    const openUpward = spaceBelow < estimatedHeight + 12 && rect.top > estimatedHeight + 12
    const minWidth = Math.max(rect.width, 120)
    const maxWidth = Math.max(rect.width, Math.min(440, window.innerWidth - 16))
    const maxLeft = Math.max(8, window.innerWidth - minWidth - 8)
    const left = Math.min(Math.max(8, rect.left), maxLeft)

    setMenuStyle({
      position: 'fixed',
      left,
      minWidth,
      maxWidth,
      zIndex: 110,
      ...(openUpward
        ? { bottom: window.innerHeight - rect.top + 4 }
        : { top: rect.bottom + 4 }),
    })
  }, [options.length])

  React.useEffect(() => {
    if (!open) return
    const selectedIndex = options.findIndex((option) => option.value === value)
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0)
    updateMenuPosition()

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return
      setOpen(false)
    }
    const handleResize = () => setOpen(false)
    const handleScroll = (event: Event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return
      setOpen(false)
    }
    const handleKeyDownGlobal = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        event.stopImmediatePropagation()
        setOpen(false)
        triggerRef.current?.focus()
      } else if (event.key === 'Tab') {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDownGlobal, true)
    window.addEventListener('resize', handleResize)
    window.addEventListener('scroll', handleScroll, true)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDownGlobal, true)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('scroll', handleScroll, true)
    }
  }, [open, options, updateMenuPosition, value])

  React.useEffect(() => {
    if (!open) return
    const activeEl = menuRef.current?.querySelector<HTMLElement>(`[data-option-index="${highlightedIndex}"]`)
    activeEl?.scrollIntoView({ block: 'nearest' })
  }, [highlightedIndex, open])

  const commitIndex = (index: number) => {
    const next = options[index]
    if (!next) return
    onChange(next.value)
    setOpen(false)
    triggerRef.current?.focus()
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!open) {
        setOpen(true)
      } else {
        setHighlightedIndex((current) => Math.min(options.length - 1, current + 1))
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        setOpen(true)
      } else {
        setHighlightedIndex((current) => Math.max(0, current - 1))
      }
    } else if (event.key === 'Home' && open) {
      event.preventDefault()
      setHighlightedIndex(0)
    } else if (event.key === 'End' && open) {
      event.preventDefault()
      setHighlightedIndex(Math.max(0, options.length - 1))
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (open) {
        commitIndex(highlightedIndex)
      } else {
        setOpen(true)
      }
    }
  }

  const activeOptionId = open && options[highlightedIndex] ? `${listboxId}-opt-${highlightedIndex}` : undefined

  return (
    <div className={cn('relative inline-flex w-full', className)}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={activeOptionId}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => {
          if (!disabled) setOpen((current) => !current)
        }}
        onKeyDown={handleKeyDown}
        className={cn(
          'flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-input bg-surface-overlay text-left text-foreground shadow-[inset_0_1px_2px_rgba(23,25,35,0.04)] transition-colors hover:border-foreground/40 focus-visible:border-lapis focus-visible:outline focus-visible:outline-2 focus-visible:outline-transparent focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-surface-inset',
          size === 'sm' ? 'h-8 px-2.5 text-xs' : size === 'lg' ? 'h-10 px-3 text-sm' : 'h-9 px-3 text-sm',
          mono && 'font-mono text-xs',
          open && 'border-lapis ring-2 ring-ring/25',
          triggerClassName,
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {leadingIcon ? <span className="shrink-0">{leadingIcon}</span> : null}
          <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-150',
            open && 'rotate-180 text-lapis',
          )}
        />
      </button>

      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={menuRef}
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel}
              style={menuStyle}
              className="max-h-[280px] overflow-y-auto rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-[var(--shadow-float)]"
            >
              {options.map((option, index) => {
                const selected = option.value === value
                const active = index === highlightedIndex
                return (
                  <button
                    key={option.value || `__empty_${index}`}
                    id={`${listboxId}-opt-${index}`}
                    data-option-index={index}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => commitIndex(index)}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors',
                      mono && 'font-mono',
                      selected || active
                        ? 'bg-lapis-soft text-lapis'
                        : 'text-foreground hover:bg-surface-raised',
                      selected && 'font-semibold',
                    )}
                  >
                    <span className="truncate">{option.label}</span>
                    {selected ? <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-lapis" /> : null}
                  </button>
                )
              })}
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
