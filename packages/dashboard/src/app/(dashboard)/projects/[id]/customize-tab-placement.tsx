'use client'

import * as React from 'react'
import { ArrowRight, MousePointerClick } from 'lucide-react'
import type { EmbedMode, SavedWidgetConfig, WidgetPosition } from '@feedbacks/shared'
import { CopyButton } from '@/components/copy-button'
import { Button } from '@/components/ui/button'
import { CustomSelect } from '@/components/ui/custom-select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface CustomizePlacementSectionProps {
  embedMode: EmbedMode
  config: SavedWidgetConfig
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
      className="relative h-[88px] w-full overflow-hidden border border-border bg-[#ECECE4] dark:bg-[#222630]"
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

  return (
    <section data-tour="widget-placement" className="overflow-hidden border border-border border-l-[3px] border-l-lapis bg-surface-soft/50">
      <header className="flex flex-col items-start justify-between gap-2.5 border-b border-border/70 bg-lapis-soft/25 px-4 py-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
          <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center bg-lapis-soft text-lapis sm:mt-0">
            <MousePointerClick className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-foreground">Choose how feedback appears on your site</h2>
            <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">Pick a placement style first, then customize colors and fields. Syncs remotely.</p>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onContinueToDesign} className="h-8 shrink-0 gap-1.5 whitespace-nowrap text-xs sm:h-7">
          Continue to Design
          <ArrowRight className="h-3 w-3" />
        </Button>
      </header>

      <div className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PLACEMENT_OPTIONS.map(({ mode, title, body, badge }) => {
            const active = embedMode === mode
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectMode(mode)}
                className={`group flex cursor-pointer flex-col overflow-hidden border p-2.5 text-left transition-all active:scale-[0.99] ${
                  active
                    ? 'border-lapis bg-lapis-soft/60 ring-1 ring-lapis/25'
                    : 'border-border bg-background hover:border-lapis/55 hover:bg-lapis-soft/20'
                }`}
              >
                <div className="relative">
                  <MiniWebpageMockup mode={mode} accent={accent} />
                  {badge ? (
                    <span className="absolute left-1.5 top-5 border border-lapis/40 bg-[#FAF9F5]/95 px-1.5 py-px font-mono text-[9px] font-semibold uppercase tracking-wide text-lapis shadow-sm dark:bg-[#1F232B]/95">
                      {badge}
                    </span>
                  ) : null}
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold leading-4 text-foreground">{title}</span>
                  <span
                    aria-hidden="true"
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      active ? 'border-lapis bg-lapis' : 'border-muted-foreground/45 bg-background group-hover:border-lapis/70'
                    }`}
                  >
                    {active ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{body}</p>
              </button>
            )
          })}
        </div>

        {isFloatingButton ? (
          <div className="grid gap-3 border border-border bg-surface-raised/50 p-4 sm:grid-cols-[1fr_200px] sm:items-center">
            <div>
              <p className="text-xs font-semibold text-foreground">No code change needed</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Save this placement and every installed embed updates remotely. Pick which corner or side edge the launcher anchors to.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="placement-position-select" className="text-xs">Corner / edge position</Label>
              <CustomSelect
                id="placement-position-select"
                ariaLabel="Widget corner or edge position"
                value={config.position || 'bottom-right'}
                onChange={(nextPosition) => onUpdateConfig('position', nextPosition as WidgetPosition)}
                triggerClassName="h-9"
                options={[
                  { value: 'bottom-right', label: 'Bottom right' },
                  { value: 'bottom-left', label: 'Bottom left' },
                  { value: 'top-right', label: 'Top right' },
                  { value: 'top-left', label: 'Top left' },
                ]}
              />
            </div>
          </div>
        ) : isInlineForm ? (
          <div className="border border-border bg-surface-raised/50 p-4">
            <p className="text-xs font-semibold text-foreground">The existing host becomes the inline form</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Save to switch remotely without replacing the script. Move only this host element wherever you want the inline form to appear:
            </p>
            <div className="mt-3 flex items-center gap-2 border border-border bg-surface-code p-2 text-surface-code-foreground">
              <code className="min-w-0 flex-1 overflow-x-auto px-1 text-xs">{inlineHostMarkup}</code>
              <CopyButton value={inlineHostMarkup} label="Copy host" copiedLabel="Copied" variant="secondary" size="sm" />
            </div>
          </div>
        ) : (
          <div className="space-y-3 border border-border bg-surface-raised/50 p-4">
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
            <div className="flex items-center gap-2 border border-border bg-surface-code p-2 text-surface-code-foreground">
              <code className="min-w-0 flex-1 overflow-x-auto px-1 text-xs">{triggerMarkup}</code>
              <CopyButton value={triggerMarkup} label="Copy button" copiedLabel="Copied" variant="secondary" size="sm" />
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
