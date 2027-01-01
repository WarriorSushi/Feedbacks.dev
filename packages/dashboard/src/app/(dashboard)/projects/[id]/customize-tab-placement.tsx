'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, MousePointerClick, Pin, PinOff, Play, X } from 'lucide-react'
import type { EmbedMode, SavedWidgetConfig, WidgetPosition } from '@feedbacks/shared'
import { CopyButton } from '@/components/copy-button'
import { Button } from '@/components/ui/button'
import { CustomSelect } from '@/components/ui/custom-select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PlacementMotionPreview } from './placement-motion-preview'
import type { PreviewBackdrop } from './widget-form-preview'

interface CustomizePlacementSectionProps {
  embedMode: EmbedMode
  config: SavedWidgetConfig
  previewBackdrop?: PreviewBackdrop
  isFloatingButton: boolean
  isInlineForm: boolean
  inlineHostMarkup: string
  triggerSelector: string
  triggerMarkup: string
  onSelectMode: (mode: EmbedMode) => void
  onUpdateConfig: <K extends keyof SavedWidgetConfig>(key: K, value: SavedWidgetConfig[K]) => void
  onContinueToDesign: () => void
}

const PLACEMENT_OPTIONS: ReadonlyArray<{
  mode: EmbedMode
  title: string
  body: string
  badge?: string
}> = [
  {
    mode: 'modal',
    title: 'Floating modal',
    body: 'Corner launcher pill opens a centered dialog over a dimmed page.',
    badge: 'Recommended',
  },
  {
    mode: 'popover',
    title: 'Corner popover',
    body: 'Lightweight card rises straight above the launcher without dimming.',
  },
  {
    mode: 'drawer',
    title: 'Side slide-over drawer',
    body: 'Full-height panel slides in cleanly from the left or right edge.',
  },
  {
    mode: 'sidebar-tab',
    title: 'Docked edge tab',
    body: 'Vertical feedback tab sits pinned on the screen edge and slides open.',
  },
  {
    mode: 'inline',
    title: 'Inline page section',
    body: 'Embeds the full form directly inside your page content column.',
  },
  {
    mode: 'trigger',
    title: 'Custom button trigger',
    body: 'Connect feedback to your own navbar, footer, or menu button.',
  },
]

function MiniWebpageMockup({ mode, accent }: { mode: EmbedMode; accent: string }) {
  return (
    <div
      aria-hidden="true"
      className="relative h-[88px] w-full overflow-hidden rounded-[6px] border border-border bg-[#ECECE4] dark:bg-[#222630]"
    >
      {/* Browser chrome bar */}
      <div className="flex h-4 items-center gap-1 border-b border-border/70 bg-[#FAF9F5] px-2 dark:bg-[#2D323E]">
        <span className="h-1.5 w-1.5 rounded-full bg-zinc-300 dark:bg-zinc-600" />
        <span className="h-1.5 w-1.5 rounded-full bg-zinc-300 dark:bg-zinc-600" />
        <span className="h-1.5 w-1.5 rounded-full bg-zinc-300 dark:bg-zinc-600" />
        <span className="ml-1.5 h-1.5 w-16 bg-zinc-200 dark:bg-zinc-700" />
        {mode === 'trigger' ? (
          <span
            className="ml-auto h-2 w-7"
            style={{ backgroundColor: accent, borderRadius: '2px' }}
          />
        ) : (
          <span className="ml-auto h-1.5 w-6 bg-zinc-200 dark:bg-zinc-700" />
        )}
      </div>

      {/* Simulated page body lines */}
      <div className="space-y-1.5 p-2.5">
        <div className="h-1.5 w-14 bg-zinc-300/90 dark:bg-zinc-600/70" />
        <div className="h-1 w-24 bg-zinc-300/60 dark:bg-zinc-700/80" />
        <div className="grid grid-cols-3 gap-1.5 pt-1">
          <div className="h-8 border border-border/60 bg-[#FAF9F5]/80 dark:bg-[#2C313C]" />
          <div className="h-8 border border-border/60 bg-[#FAF9F5]/80 dark:bg-[#2C313C]" />
          <div className="h-8 border border-border/60 bg-[#FAF9F5]/80 dark:bg-[#2C313C]" />
        </div>
      </div>

      {/* Mode-specific overlay preview */}
      {mode === 'modal' ? (
        <>
          <div className="absolute inset-x-0 bottom-0 top-4 bg-black/25" />
          <div className="absolute left-1/2 top-[56%] w-[56%] -translate-x-1/2 -translate-y-1/2 border border-border bg-[#FAF9F5] p-1.5 shadow-md dark:bg-[#303540]" style={{ borderRadius: '3px' }}>
            <div className="h-1.5 w-10 bg-zinc-700 dark:bg-zinc-200" />
            <div className="mt-1 h-4 w-full border border-border/80 bg-black/[0.03] dark:bg-white/[0.04]" />
            <div className="mt-1 ml-auto h-2 w-7" style={{ backgroundColor: accent, borderRadius: '2px' }} />
          </div>
          <span
            className="absolute bottom-1.5 right-2 h-2.5 w-8 shadow-sm"
            style={{ backgroundColor: accent, borderRadius: '999px' }}
          />
        </>
      ) : null}

      {mode === 'popover' ? (
        <>
          <div className="absolute bottom-5 right-2 w-[48%] border border-border bg-[#FAF9F5] p-1.5 shadow-md dark:bg-[#303540]" style={{ borderRadius: '3px' }}>
            <div className="h-1.5 w-9 bg-zinc-700 dark:bg-zinc-200" />
            <div className="mt-1 h-3.5 w-full border border-border/80 bg-black/[0.03] dark:bg-white/[0.04]" />
            <div className="mt-1 ml-auto h-2 w-6" style={{ backgroundColor: accent, borderRadius: '2px' }} />
          </div>
          <span
            className="absolute bottom-1.5 right-2 h-2.5 w-8 shadow-sm"
            style={{ backgroundColor: accent, borderRadius: '999px' }}
          />
        </>
      ) : null}

      {mode === 'drawer' ? (
        <>
          <div className="absolute inset-x-0 bottom-0 top-4 bg-black/15" />
          <div className="absolute bottom-0 right-0 top-4 flex w-[40%] flex-col border-l border-border bg-[#FAF9F5] p-1.5 shadow-md dark:bg-[#303540]">
            <div className="h-1.5 w-8 bg-zinc-700 dark:bg-zinc-200" />
            <div className="mt-1.5 h-6 w-full border border-border/80 bg-black/[0.03] dark:bg-white/[0.04]" />
            <div className="mt-1.5 h-2 w-full bg-zinc-200 dark:bg-zinc-600" />
            <div className="mt-auto h-2.5 w-full" style={{ backgroundColor: accent, borderRadius: '2px' }} />
          </div>
        </>
      ) : null}

      {mode === 'sidebar-tab' ? (
        <>
          <div className="absolute bottom-0 right-0 top-4 w-[28%] border-l border-dashed border-lapis/55 bg-[#FAF9F5]/85 p-1.5 dark:bg-[#303540]/90">
            <div className="h-1 w-6 bg-zinc-400" />
            <div className="mt-1 h-4 w-full border border-border/70" />
            <div className="mt-1 h-2 w-6" style={{ backgroundColor: accent, borderRadius: '2px' }} />
          </div>
          <span
            className="absolute right-0 top-1/2 -translate-y-1/2 px-0.5 py-2.5 shadow-sm"
            style={{ backgroundColor: accent, borderRadius: '3px 0 0 3px', width: '9px' }}
          />
        </>
      ) : null}

      {mode === 'inline' ? (
        <div
          className="absolute inset-x-4 bottom-2 top-8 border bg-[#FAF9F5] p-1.5 shadow-sm dark:bg-[#303540]"
          style={{ borderColor: accent, borderRadius: '3px' }}
        >
          <div className="flex items-center justify-between">
            <div className="h-1.5 w-12 bg-zinc-700 dark:bg-zinc-200" />
            <div className="h-1.5 w-6 bg-zinc-300 dark:bg-zinc-600" />
          </div>
          <div className="mt-1 h-4 w-full border border-border/80 bg-black/[0.03] dark:bg-white/[0.04]" />
          <div className="mt-1 ml-auto h-2 w-9" style={{ backgroundColor: accent, borderRadius: '2px' }} />
        </div>
      ) : null}

      {mode === 'trigger' ? (
        <>
          <div className="absolute right-2 top-5 w-[44%] border border-border bg-[#FAF9F5] p-1.5 shadow-md dark:bg-[#303540]" style={{ borderRadius: '3px' }}>
            <div className="h-1.5 w-8 bg-zinc-700 dark:bg-zinc-200" />
            <div className="mt-1 h-3.5 w-full border border-border/80 bg-black/[0.03] dark:bg-white/[0.04]" />
            <div className="mt-1 ml-auto h-2 w-6" style={{ backgroundColor: accent, borderRadius: '2px' }} />
          </div>
          <span
            className="absolute right-3 top-3.5 h-1.5 w-0.5"
            style={{ backgroundColor: accent }}
          />
        </>
      ) : null}
    </div>
  )
}

export function CustomizePlacementSection({
  embedMode,
  config,
  previewBackdrop = 'light',
  isFloatingButton,
  isInlineForm,
  inlineHostMarkup,
  triggerSelector,
  triggerMarkup,
  onSelectMode,
  onUpdateConfig,
  onContinueToDesign,
}: CustomizePlacementSectionProps) {
  const accent = /^#[0-9a-f]{6}$/i.test(config.primaryColor || '') ? config.primaryColor! : '#346BCB'

  const cardRefs = React.useRef<Partial<Record<EmbedMode, HTMLButtonElement | null>>>({})
  const bubbleRef = React.useRef<HTMLDivElement | null>(null)
  const [bubbleOpen, setBubbleOpen] = React.useState(false)
  const [bubblePinned, setBubblePinned] = React.useState(false)
  const [bubbleLayout, setBubbleLayout] = React.useState<{
    style: React.CSSProperties
    tailLeft: number
    side: 'below' | 'above'
  } | null>(null)

  const updateBubblePosition = React.useCallback(() => {
    const anchor = cardRefs.current[embedMode]
    if (!anchor || typeof window === 'undefined') return
    const rect = anchor.getBoundingClientRect()
    if (!bubblePinned && (rect.bottom < 0 || rect.top > window.innerHeight)) {
      setBubbleOpen(false)
      return
    }

    const vw = window.innerWidth
    const vh = window.innerHeight
    const bubbleWidth = Math.min(352, vw - 24)
    const estimatedHeight = 296
    const spaceBelow = vh - rect.bottom - 12
    const spaceAbove = rect.top - 12
    const side: 'below' | 'above' = spaceBelow >= estimatedHeight || spaceBelow >= spaceAbove ? 'below' : 'above'

    const idealLeft = rect.left + rect.width / 2 - bubbleWidth / 2
    const left = Math.max(12, Math.min(idealLeft, vw - bubbleWidth - 12))
    const rawTailLeft = rect.left + rect.width / 2 - left
    const tailLeft = Math.max(22, Math.min(rawTailLeft, bubbleWidth - 22))

    setBubbleLayout({
      side,
      tailLeft,
      style: {
        position: 'fixed',
        left,
        width: bubbleWidth,
        zIndex: 70,
        ...(side === 'below'
          ? { top: Math.min(rect.bottom + 10, vh - estimatedHeight - 12) }
          : { bottom: Math.min(vh - rect.top + 10, vh - estimatedHeight - 12) }),
      },
    })
  }, [bubblePinned, embedMode])

  React.useEffect(() => {
    if (!bubbleOpen) return
    updateBubblePosition()
    const raf = window.requestAnimationFrame(updateBubblePosition)

    const onPointerDown = (event: MouseEvent) => {
      if (bubblePinned) return
      const target = event.target as Node
      if (bubbleRef.current?.contains(target)) return
      const insideCard = Object.values(cardRefs.current).some((el) => el?.contains(target))
      if (insideCard) return
      setBubbleOpen(false)
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setBubbleOpen(false)
      }
    }

    const onViewportChange = () => updateBubblePosition()

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onViewportChange)
    window.addEventListener('scroll', onViewportChange, true)
    return () => {
      window.cancelAnimationFrame(raf)
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onViewportChange)
      window.removeEventListener('scroll', onViewportChange, true)
    }
  }, [bubbleOpen, bubblePinned, updateBubblePosition])

  const activeModeTitle = PLACEMENT_OPTIONS.find((opt) => opt.mode === embedMode)?.title || 'Floating modal'

  const isEdgeTab = embedMode === 'sidebar-tab'
  const isDrawer = embedMode === 'drawer'
  const positionValue: WidgetPosition = isEdgeTab
    ? (config.position?.endsWith('left') ? 'bottom-left' : 'bottom-right')
    : (config.position || 'bottom-right')
  const positionOptions = isEdgeTab
    ? [
        { value: 'bottom-right', label: 'Right edge' },
        { value: 'bottom-left', label: 'Left edge' },
      ]
    : isDrawer
      ? [
          { value: 'bottom-right', label: 'Bottom right (right drawer)' },
          { value: 'bottom-left', label: 'Bottom left (left drawer)' },
          { value: 'top-right', label: 'Top right (right drawer)' },
          { value: 'top-left', label: 'Top left (left drawer)' },
        ]
      : [
          { value: 'bottom-right', label: 'Bottom right' },
          { value: 'bottom-left', label: 'Bottom left' },
          { value: 'top-right', label: 'Top right' },
          { value: 'top-left', label: 'Top left' },
        ]

  return (
    <section data-tour="widget-placement" className="space-y-4">
      <header className="flex flex-col items-start justify-between gap-2.5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
          <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-surface-inset text-lapis sm:mt-0">
            <MousePointerClick className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-foreground">Choose how feedback appears on your site</h2>
            <p className="mt-0.5 text-xs leading-4 text-muted-foreground">Click any option to see a live animated callout right next to it.</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setBubbleOpen(true)}
            className="h-8 gap-1.5 whitespace-nowrap text-xs"
          >
            <Play className="h-3 w-3 text-lapis" />
            Preview animation
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={onContinueToDesign} className="h-8 gap-1.5 whitespace-nowrap text-xs">
            Continue to Design
            <ArrowRight className="h-3 w-3" />
          </Button>
        </div>
      </header>

      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {PLACEMENT_OPTIONS.map(({ mode, title, body, badge }) => {
            const active = embedMode === mode
            return (
              <button
                key={mode}
                ref={(el) => {
                  cardRefs.current[mode] = el
                }}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onSelectMode(mode)
                  setBubbleOpen(true)
                }}
                className={`group flex cursor-pointer flex-col overflow-hidden rounded-lg border p-2.5 text-left transition-[background-color,border-color,color,box-shadow,transform] active:scale-[0.99] ${
                  active
                    ? 'border-lapis bg-lapis-soft/55 shadow-[0_1px_2px_rgba(23,25,35,0.06)] ring-1 ring-lapis/30'
                    : 'border-border bg-card hover:border-lapis/50 hover:bg-surface-raised/60'
                }`}
              >
                <div className="relative">
                  <MiniWebpageMockup mode={mode} accent={accent} />
                  {badge ? (
                    <span className="absolute left-1.5 top-5 rounded-[4px] border border-lapis/35 bg-[#FAF9F5]/95 px-1.5 py-px font-mono text-[9px] font-semibold uppercase tracking-wide text-lapis shadow-sm dark:bg-[#1F232B]/95">
                      {badge}
                    </span>
                  ) : null}
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold leading-4 text-foreground">{title}</span>
                  <span
                    aria-hidden="true"
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      active ? 'border-lapis bg-lapis' : 'border-muted-foreground/45 bg-card group-hover:border-lapis/70'
                    }`}
                  >
                    {active ? <span className="h-1.5 w-1.5 rounded-full bg-[#FAF9F5]" /> : null}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{body}</p>
              </button>
            )
          })}
        </div>

        {isFloatingButton ? (
          <div className="grid gap-3 rounded-lg bg-surface-soft p-4 sm:grid-cols-[1fr_230px] sm:items-center">
            <div>
              <p className="text-xs font-semibold text-foreground">No code change needed</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Save this placement and every installed embed updates remotely. Pick which {isEdgeTab ? 'edge' : 'corner or side edge'} the launcher anchors to.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="placement-position-select" className="text-xs">
                {isEdgeTab ? 'Docked edge' : isDrawer ? 'Slide-over edge & launcher' : 'Corner position'}
              </Label>
              <CustomSelect
                id="placement-position-select"
                ariaLabel="Widget corner or edge position"
                value={positionValue}
                onChange={(nextPosition) => {
                  onUpdateConfig('position', nextPosition as WidgetPosition)
                  setBubbleOpen(true)
                }}
                triggerClassName="h-9"
                options={positionOptions}
              />
            </div>
          </div>
        ) : isInlineForm ? (
          <div className="rounded-lg bg-surface-soft p-4">
            <p className="text-xs font-semibold text-foreground">The existing host becomes the inline form</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Save to switch remotely without replacing the script. Move only this host element wherever you want the inline form to appear:
            </p>
            <div className="mt-3 flex items-center gap-2 rounded-md border border-border bg-surface-code p-2 text-surface-code-foreground">
              <code className="min-w-0 flex-1 overflow-x-auto px-1 text-xs">{inlineHostMarkup}</code>
              <CopyButton value={inlineHostMarkup} label="Copy host" copiedLabel="Copied" variant="secondary" size="sm" />
            </div>
          </div>
        ) : (
          <div className="space-y-3 rounded-lg bg-surface-soft p-4">
            <div>
              <p className="text-xs font-semibold text-foreground">Attach to your own trigger button</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Keep the shared host and script installed, and add an element matching this CSS selector wherever you want users to open the form. (No floating button is rendered in custom-trigger mode.)
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="trigger-selector">Trigger selector</Label>
              <Input
                id="trigger-selector"
                value={config.target || triggerSelector}
                onChange={(event) => onUpdateConfig('target', event.target.value)}
                placeholder="#feedback-button"
                maxLength={120}
                className="font-mono text-xs"
              />
            </div>
            <div className="flex items-center gap-2 rounded-md border border-border bg-surface-code p-2 text-surface-code-foreground">
              <code className="min-w-0 flex-1 overflow-x-auto px-1 text-xs">{triggerMarkup}</code>
              <CopyButton value={triggerMarkup} label="Copy button" copiedLabel="Copied" variant="secondary" size="sm" />
            </div>
          </div>
        )}
      </div>

      {bubbleOpen && bubbleLayout && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={bubbleRef}
              role="dialog"
              aria-label={`Live placement preview for ${activeModeTitle}`}
              style={bubbleLayout.style}
              className="rounded-xl border-[1.5px] border-lapis bg-card p-3 text-card-foreground shadow-[var(--shadow-float)] transition-[top,bottom,left] duration-200"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute h-3 w-3 rotate-45 bg-card ${
                  bubbleLayout.side === 'below'
                    ? '-top-[7px] border-l-[1.5px] border-t-[1.5px] border-lapis'
                    : '-bottom-[7px] border-b-[1.5px] border-r-[1.5px] border-lapis'
                }`}
                style={{ left: bubbleLayout.tailLeft - 6 }}
              />
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-lapis" />
                  <span className="truncate text-xs font-semibold text-foreground">{activeModeTitle}</span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-pressed={bubblePinned}
                    onClick={() => setBubblePinned((p) => !p)}
                    title={bubblePinned ? 'Unpin preview bubble' : 'Pin preview bubble open'}
                    className={`inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] border px-1.5 text-[10.5px] font-medium transition-colors ${
                      bubblePinned
                        ? 'border-lapis bg-lapis-soft text-lapis'
                        : 'border-border bg-surface-raised text-muted-foreground hover:border-input hover:text-foreground'
                    }`}
                  >
                    {bubblePinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                    <span>{bubblePinned ? 'Pinned' : 'Pin'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBubbleOpen(false)}
                    aria-label="Close placement preview"
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-surface-raised hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <PlacementMotionPreview config={config} backdrop={previewBackdrop} compact />
            </div>,
            document.body,
          )
        : null}
    </section>
  )
}
