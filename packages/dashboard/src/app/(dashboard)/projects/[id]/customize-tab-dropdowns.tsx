'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import {
  Bug,
  Check,
  ChevronDown,
  Compass,
  Heart,
  HelpCircle,
  Layers,
  Lightbulb,
  Megaphone,
  MessageSquareText,
  Palette,
  Rocket,
  Shield,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react'
import type { WidgetButtonIcon, WidgetHeaderArt } from '@feedbacks/shared'
import type { WidgetConfig } from '@/lib/types'

export const QUICK_COLOR_SWATCHES = [
  '#346BCB',
  '#2563EB',
  '#18181B',
  '#03AA5C',
  '#4F46E5',
  '#8B6ECD',
  '#0F766E',
  '#EA580C',
  '#DC2626',
  '#F386A1',
] as const

export const TRACKED_WIDGET_FIELDS: Array<[keyof WidgetConfig, string]> = [
  ['embedMode', 'Embed mode'],
  ['target', 'Placement target'],
  ['primaryColor', 'Primary color'],
  ['buttonText', 'Button text'],
  ['buttonStyle', 'Button style'],
  ['buttonIcon', 'Launcher icon'],
  ['position', 'Launcher position'],
  ['formTitle', 'Form title'],
  ['formSubtitle', 'Form subtitle'],
  ['messageLabel', 'Message label'],
  ['messagePlaceholder', 'Message placeholder'],
  ['submitButtonText', 'Submit button'],
  ['successTitle', 'Success title'],
  ['successDescription', 'Success description'],
  ['enableRating', 'Rating stars'],
  ['enableType', 'Feedback type picker'],
  ['enableScreenshot', 'Screenshot capture'],
  ['requireEmail', 'Require email'],
  ['requireCaptcha', 'Human verification'],
  ['captchaProvider', 'Captcha provider'],
  ['turnstileSiteKey', 'Turnstile site key'],
  ['hcaptchaSiteKey', 'hCaptcha site key'],
  ['templateId', 'Form template'],
  ['stylePreset', 'Visual style preset'],
  ['headerArt', 'Header artwork'],
  ['headerArtUrl', 'Custom header image'],
  ['customFields', 'Custom fields'],
]

export const HEX_COLOR_RE = /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i

export function renderLauncherIconGlyph(id: WidgetButtonIcon, className = 'h-4 w-4') {
  switch (id) {
    case 'none': return <span className="font-mono text-[10px] text-muted-foreground">&empty;</span>
    case 'bug': return <Bug className={className} />
    case 'spark': return <Sparkles className={className} />
    case 'megaphone': return <Megaphone className={className} />
    case 'heart': return <Heart className={className} />
    case 'help': return <HelpCircle className={className} />
    case 'bolt': return <Zap className={className} />
    case 'lightbulb': return <Lightbulb className={className} />
    default: return <MessageSquareText className={className} />
  }
}

export function renderHeaderArtGlyph(id: WidgetHeaderArt, className = 'h-4 w-4') {
  switch (id) {
    case 'terminal': return <Terminal className={className} />
    case 'bug-radar': return <Bug className={`${className} text-lapis`} />
    case 'spark': return <Sparkles className={`${className} text-[#346BCB]`} />
    case 'roadmap': return <Layers className={`${className} text-[#09AEA1]`} />
    case 'megaphone': return <Megaphone className={`${className} text-[#8B6ECD]`} />
    case 'shield': return <Shield className={`${className} text-[#03AA5C]`} />
    case 'rocket': return <Rocket className={`${className} text-[#EA580C]`} />
    case 'heart': return <Heart className={`${className} text-[#E11D48]`} />
    case 'bolt': return <Zap className={`${className} text-[#D97706]`} />
    case 'layers': return <Layers className={`${className} text-[#346BCB]`} />
    case 'compass': return <Compass className={`${className} text-[#0F766E]`} />
    case 'custom': return <Palette className={`${className} text-muted-foreground`} />
    default: return <span className="font-mono text-[10px] text-muted-foreground">&empty;</span>
  }
}

export interface VisualDropdownOption<T extends string> {
  id: T
  label: string
  description: string
  preview: React.ReactNode
}

export function VisualDropdown<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  columns = 1,
}: {
  id: string
  label: string
  value: T
  options: VisualDropdownOption<T>[]
  onChange: (next: T) => void
  columns?: 1 | 2
}) {
  const [open, setOpen] = React.useState(false)
  const [menuStyle, setMenuStyle] = React.useState<React.CSSProperties | null>(null)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const menuRef = React.useRef<HTMLDivElement>(null)
  const selected = options.find((opt) => opt.id === value) ?? options[0]

  const updatePosition = React.useCallback(() => {
    const btn = triggerRef.current
    if (!btn) return
    const rect = btn.getBoundingClientRect()
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      setOpen(false)
      return
    }
    const spaceBelow = window.innerHeight - rect.bottom - 12
    const spaceAbove = rect.top - 12
    const openUp = spaceBelow < 240 && spaceAbove > spaceBelow
    const maxHeight = Math.max(140, Math.min(288, openUp ? spaceAbove : spaceBelow))
    const desiredWidth = columns === 2 ? Math.max(rect.width, Math.min(440, window.innerWidth - 24)) : rect.width
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - desiredWidth - 12))

    setMenuStyle({
      position: 'fixed',
      left,
      width: desiredWidth,
      maxHeight,
      zIndex: 80,
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    })
  }, [columns])

  React.useEffect(() => {
    if (!open) return
    updatePosition()
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (!triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, updatePosition])

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-11 w-full cursor-pointer items-center justify-between gap-2.5 border border-border bg-background px-3 text-left transition-colors hover:border-lapis/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-border/70 bg-surface-raised">
            {selected.preview}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold text-foreground">{selected.label}</span>
            <span className="block truncate text-[10.5px] text-muted-foreground">{selected.description}</span>
          </span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && menuStyle && typeof document !== 'undefined'
        ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={label}
            style={menuStyle}
            className={`overflow-y-auto border border-border bg-popover p-1.5 shadow-[var(--shadow-float)] ${
              columns === 2 ? 'grid gap-1 sm:grid-cols-2' : 'space-y-1'
            }`}
          >
            {options.map((opt) => {
              const active = opt.id === value
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(opt.id)
                    setOpen(false)
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 border px-2.5 py-2 text-left transition-colors ${
                    active
                      ? 'border-lapis bg-lapis-soft/70 text-foreground'
                      : 'border-transparent bg-transparent hover:border-border hover:bg-surface-raised'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-border/70 bg-background">
                      {opt.preview}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-foreground">{opt.label}</span>
                      <span className="line-clamp-1 text-[10.5px] text-muted-foreground">{opt.description}</span>
                    </span>
                  </span>
                  {active ? <Check className="h-3.5 w-3.5 shrink-0 text-lapis" /> : null}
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

export function triggerMarkupForSelector(selector: string): string {
  const trimmed = selector.trim()
  const id = trimmed.match(/^#([a-zA-Z][\w:-]*)$/)?.[1]
  if (id) return `<button id="${id}" type="button">Send feedback</button>`
  const className = trimmed.match(/^\.([a-zA-Z][\w-]*)$/)?.[1]
  if (className) return `<button class="${className}" type="button">Send feedback</button>`
  const attribute = trimmed.match(/^\[([a-zA-Z][\w-]*)\]$/)?.[1]
  if (attribute) return `<button ${attribute} type="button">Send feedback</button>`
  return `<!-- Make an existing button match this selector: ${trimmed || '#feedback-button'} -->`
}

export function fieldValueEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if ((a == null || a === '') && (b == null || b === '')) return true
  return JSON.stringify(a) === JSON.stringify(b)
}
