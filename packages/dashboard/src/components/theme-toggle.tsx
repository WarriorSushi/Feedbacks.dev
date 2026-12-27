'use client'

import * as React from 'react'
import { flushSync } from 'react-dom'
import { Laptop, Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { normalizeAppearanceTheme, persistSharedAppearance, type AppearanceTheme } from '@/lib/appearance'
import { cn } from '@/lib/utils'

type ViewTransition = { ready: Promise<void> }
type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => ViewTransition
}

interface ThemeToggleProps {
  collapsed?: boolean
  className?: string
  landing?: boolean
}

const APPEARANCE_OPTIONS = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'Device', icon: Laptop },
] as const

function getMaxRadius(x: number, y: number) {
  return Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  ) + 96
}

export function ThemeToggle({ collapsed = false, className, landing = false }: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    const raw = window.localStorage.getItem('theme')
    const normalized = normalizeAppearanceTheme(raw)
    if (raw === 'windows98') {
      setTheme('light')
    }
    if (normalized) persistSharedAppearance(normalized)
    setMounted(true)
  }, [setTheme])

  const currentTheme = mounted ? (normalizeAppearanceTheme(theme) || (resolvedTheme === 'dark' ? 'dark' : 'light')) : 'light'
  const selectedTheme = currentTheme === 'system' ? (resolvedTheme || 'light') : currentTheme
  const currentIndex = Math.max(0, APPEARANCE_OPTIONS.findIndex((o) => o.value === currentTheme))
  const currentOption = APPEARANCE_OPTIONS[currentIndex]
  const nextOption = APPEARANCE_OPTIONS[(currentIndex + 1) % APPEARANCE_OPTIONS.length]

  const changeTheme = async (nextTheme: AppearanceTheme, target: HTMLElement) => {
    if (nextTheme === currentTheme) return
    persistSharedAppearance(nextTheme)

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const viewTransitionDocument = document as ViewTransitionDocument

    if (!viewTransitionDocument.startViewTransition || prefersReducedMotion) {
      setTheme(nextTheme)
      return
    }

    const rect = target.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    const maxRadius = getMaxRadius(x, y)

    const transition = viewTransitionDocument.startViewTransition(() => {
      flushSync(() => setTheme(nextTheme))
    })

    await transition.ready
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${maxRadius}px at ${x}px ${y}px)`] },
      { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', pseudoElement: '::view-transition-new(root)' },
    )
  }

  if (landing) {
    const landingOptions = APPEARANCE_OPTIONS.filter((o) => o.value !== 'system')
    return (
      <div
        role="radiogroup"
        aria-label="Theme"
        className={cn(
          'inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-border/80 bg-background/80 p-0.5',
          className,
        )}
      >
        {landingOptions.map((option) => {
          const Icon = option.icon
          const selected = selectedTheme === option.value
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${option.label} mode`}
              title={option.label}
              onClick={(e) => void changeTheme(option.value, e.currentTarget)}
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors',
                selected ? 'bg-card text-foreground shadow-sm' : 'hover:bg-accent hover:text-foreground',
              )}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          )
        })}
      </div>
    )
  }

  if (collapsed) {
    const CurrentIcon = currentOption.icon
    return (
      <button
        type="button"
        aria-label={`Appearance: ${currentOption.label}. Switch to ${nextOption.label}`}
        title={`${currentOption.label} - click to switch`}
        onClick={(e) => void changeTheme(nextOption.value, e.currentTarget)}
        className={cn(
          'flex h-10 w-full items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
          className,
        )}
      >
        <CurrentIcon className="h-[17px] w-[17px]" />
      </button>
    )
  }

  return (
    <div
      role="radiogroup"
      aria-label="Appearance"
      className={cn(
        'grid grid-cols-3 gap-0.5 rounded-md border border-border/90 bg-surface-raised p-0.5',
        className,
      )}
    >
      {APPEARANCE_OPTIONS.map((option) => {
        const Icon = option.icon
        const selected = currentTheme === option.value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.label}
            title={option.label}
            onClick={(e) => void changeTheme(option.value, e.currentTarget)}
            className={cn(
              'flex h-7 items-center justify-center gap-1 rounded-sm border border-transparent text-[11px] font-medium transition-colors',
              selected
                ? 'border-border/80 bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
          </button>
        )
      })}
    </div>
  )
}
