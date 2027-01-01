'use client'

import * as React from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { CustomSelect } from '@/components/ui/custom-select'
import { WorkspaceSection } from '@/components/ui/workspace-section'
import {
  BOARD_COVER_PRESETS,
  DEFAULT_BOARD_COVER_PRESET,
  type BoardBranding,
  type BoardCardDensity,
  type BoardCoverType,
} from '@/lib/public-board'
import { FieldError } from '@/components/ui/field-error'
import type { FieldErrors } from '@/lib/form-errors'
import { BoardBrandMark, BoardCoverBanner } from '@/components/boards/BoardCoverBanner'
import { InfoTip } from '@/components/ui/info-tip'

interface BoardSettingsSlice {
  display_name: string
  slug: string
}

interface BoardIdentitySectionProps {
  projectId: string
  boardUrl: string
  settings: BoardSettingsSlice & { branding: BoardBranding }
  onSettingsChange: (patch: Partial<BoardSettingsSlice>) => void
  onBrandingChange: (patch: Partial<BoardBranding>) => void
  slugManuallyEdited: React.RefObject<boolean>
  fieldErrors?: FieldErrors
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const PRESET_CATEGORIES = [
  'Public Domain Art',
  'Notion Colors & Gradients',
  'Emoji Patterns',
] as const

const QUICK_COVER_EMOJIS = ['🚀', '✨', '💡', '🎨', '⚡', '🛠️', '🌿', '🔥', '🩷', '📌'] as const

export function BoardIdentitySection({
  projectId,
  boardUrl,
  settings,
  onSettingsChange,
  onBrandingChange,
  slugManuallyEdited,
  fieldErrors = {},
}: BoardIdentitySectionProps) {
  const [slugStatus, setSlugStatus] = React.useState<'idle' | 'checking' | 'available' | 'taken' | 'error'>('idle')
  const [coverCategory, setCoverCategory] = React.useState<(typeof PRESET_CATEGORIES)[number]>('Public Domain Art')

  const handleDisplayNameChange = (value: string) => {
    const clamped = value.slice(0, 60)
    onSettingsChange({ display_name: clamped })

    if (!slugManuallyEdited.current) {
      onSettingsChange({ display_name: clamped, slug: slugify(clamped) })
    }
  }

  const handleSlugChange = (value: string) => {
    slugManuallyEdited.current = true
    onSettingsChange({ slug: slugify(value) })
  }

  React.useEffect(() => {
    if (!settings.slug) {
      setSlugStatus('idle')
      return
    }
    const controller = new AbortController()
    setSlugStatus('checking')
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/projects/${projectId}/board?checkSlug=${encodeURIComponent(settings.slug)}`,
          { cache: 'no-store', signal: controller.signal },
        )
        const payload = await response.json().catch(() => null)
        if (!response.ok) throw new Error('check failed')
        setSlugStatus(payload?.available ? 'available' : 'taken')
      } catch {
        if (!controller.signal.aborted) setSlugStatus('error')
      }
    }, 350)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [projectId, settings.slug])

  const activeCoverType: BoardCoverType = settings.branding.coverType || 'preset'
  const activePresetId = settings.branding.coverPreset || DEFAULT_BOARD_COVER_PRESET
  const filteredPresets = BOARD_COVER_PRESETS.filter((p) => p.category === coverCategory)

  return (
    <div className="space-y-5">
      <WorkspaceSection title="Brand identity & logo" description="Set the large brand name, public URL, logo image or monogram, and accent color.">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="board-display-name">Brand / product name</Label>
            <Input
              id="board-display-name"
              value={settings.display_name}
              onChange={(e) => handleDisplayNameChange(e.target.value)}
              placeholder="My Product"
              maxLength={60}
              aria-invalid={Boolean(fieldErrors.display_name)}
              aria-describedby={fieldErrors.display_name ? 'board-display-name-error' : 'board-display-name-help'}
            />
            <p id="board-display-name-help" className="text-xs text-muted-foreground">
              Displayed prominently beside your logo on /p/{settings.slug || 'your-slug'} and /boards.
            </p>
            <FieldError id="board-display-name-error">{fieldErrors.display_name}</FieldError>
          </div>

          <div className="space-y-2">
            <Label htmlFor="board-slug">Public board slug</Label>
            <div className="flex gap-2">
              <div className="flex items-center border border-border bg-muted px-3 font-mono text-xs text-muted-foreground">
                /p/
              </div>
              <Input
                id="board-slug"
                value={settings.slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                placeholder="my-product"
                aria-invalid={Boolean(fieldErrors.slug || slugStatus === 'taken')}
                aria-describedby={fieldErrors.slug ? 'board-slug-error' : 'board-slug-status'}
              />
            </div>
            <p
              id="board-slug-status"
              role="status"
              aria-live="polite"
              className={slugStatus === 'taken' ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}
            >
              {slugStatus === 'checking' && 'Checking availability…'}
              {slugStatus === 'available' && 'This public link is available.'}
              {slugStatus === 'taken' && 'That link is already in use. Choose another slug.'}
              {slugStatus === 'error' && 'Availability could not be checked. It will be checked again when you save.'}
            </p>
            <FieldError id="board-slug-error">{fieldErrors.slug}</FieldError>
          </div>
        </div>

        <div className="grid gap-4 border-t border-border pt-4 md:grid-cols-[minmax(0,1fr)_140px_190px]">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5">
              <Label htmlFor="board-logo-url">Brand logo URL (HTTPS)</Label>
              <InfoTip
                label="Explain brand logo URL"
                title="Display your real brand mark"
                description="Paste any HTTPS PNG, SVG, or WebP logo URL. If left blank, we render a crisp monogram or emoji tile automatically."
                useCase="Use your site's /logo.png or /apple-touch-icon.png so your public roadmap matches your product."
              />
            </div>
            <div className="flex items-center gap-3">
              <BoardBrandMark
                branding={settings.branding}
                name={settings.display_name || 'Product'}
                size="md"
              />
              <Input
                id="board-logo-url"
                value={settings.branding.logoUrl || ''}
                onChange={(e) => onBrandingChange({ logoUrl: e.target.value || undefined })}
                placeholder="https://yourapp.com/logo.svg"
                inputMode="url"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="board-logo-mark">Fallback glyph</Label>
            <Input
              id="board-logo-mark"
              value={settings.branding.logoEmoji || ''}
              onChange={(e) => onBrandingChange({ logoEmoji: e.target.value })}
              placeholder="◦"
              maxLength={8}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="board-accent-color">Accent color</Label>
            <div className="flex gap-2">
              <input
                type="color"
                id="board-accent-color"
                value={settings.branding.accentColor || '#346BCB'}
                onChange={(e) => onBrandingChange({ accentColor: e.target.value })}
                className="h-10 w-10 shrink-0 cursor-pointer border border-border bg-card"
              />
              <Input
                id="board-accent-color-hex"
                value={settings.branding.accentColor || ''}
                onChange={(e) => onBrandingChange({ accentColor: e.target.value })}
                placeholder="#346BCB"
                aria-label="Accent color hex value"
                aria-invalid={Boolean(fieldErrors.accentColor)}
                aria-describedby={fieldErrors.accentColor ? 'board-accent-color-error' : undefined}
                className="font-mono text-xs"
              />
            </div>
            <FieldError id="board-accent-color-error">{fieldErrors.accentColor}</FieldError>
          </div>
        </div>

        <div className="grid gap-4 border-t border-border pt-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="board-website-url">Website URL</Label>
            <Input
              id="board-website-url"
              value={settings.branding.websiteUrl || ''}
              onChange={(e) => onBrandingChange({ websiteUrl: e.target.value })}
              placeholder="https://example.com"
              inputMode="url"
              aria-invalid={Boolean(fieldErrors.websiteUrl)}
              aria-describedby={fieldErrors.websiteUrl ? 'board-website-url-error' : undefined}
            />
            <FieldError id="board-website-url-error">{fieldErrors.websiteUrl}</FieldError>
          </div>

          <div className="space-y-2">
            <Label htmlFor="board-card-density">Request card density</Label>
            <CustomSelect<BoardCardDensity>
              id="board-card-density"
              ariaLabel="Request card density"
              value={settings.branding.cardDensity || 'compact'}
              onChange={(val) => onBrandingChange({ cardDensity: val })}
              triggerClassName="h-10"
              options={[
                { value: 'compact', label: 'Compact (conserve screen space)' },
                { value: 'comfortable', label: 'Comfortable' },
              ]}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="board-changelog-toggle">Public Changelog tab</Label>
            <label className="flex h-10 cursor-pointer items-center gap-2.5 border border-border bg-surface-raised/60 px-3 text-xs font-medium">
              <input
                id="board-changelog-toggle"
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={settings.branding.showChangelogTab !== false}
                onChange={(e) => onBrandingChange({ showChangelogTab: e.target.checked })}
              />
              <span>Show shipped Updates tab</span>
            </label>
          </div>
        </div>
      </WorkspaceSection>

      {/* Notion-Style Cover Banner & Artwork Studio */}
      <WorkspaceSection
        title="Cover banner & artwork studio"
        description="Mix and match Notion-style public-domain art, editorial colors & gradients, repeating emoji patterns, custom headline text, or your own cover image."
      >
        {/* Live Preview Banner + Overlapping Brand Identity */}
        <div className="overflow-hidden border border-border bg-surface-canvas">
          {activeCoverType !== 'none' && (
            <BoardCoverBanner branding={{ ...settings.branding, coverType: activeCoverType, coverPreset: activePresetId }} />
          )}
          <div className="flex items-center gap-3 bg-card px-4 py-3">
            <BoardBrandMark
              branding={settings.branding}
              name={settings.display_name || 'Your Product'}
              size="md"
              className={activeCoverType !== 'none' ? '-mt-8' : undefined}
            />
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-bold tracking-tight text-foreground">
                {settings.display_name || 'Your Product'}
              </p>
              <p className="truncate font-mono text-[11px] text-muted-foreground">{boardUrl}</p>
            </div>
          </div>
        </div>

        {/* Cover Mode Selector */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Cover banner mode">
          {([
            ['preset', `Notion Gallery (${BOARD_COVER_PRESETS.length})`],
            ['emoji', 'Custom Emoji + Color'],
            ['solid', 'Custom Solid + Text'],
            ['image', 'Custom Cover Image'],
            ['none', 'No Cover (Ultra-Compact)'],
          ] as const).map(([mode, label]) => {
            const active = activeCoverType === mode
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onBrandingChange({
                    coverType: mode,
                    ...(mode === 'preset' && !settings.branding.coverPreset ? { coverPreset: DEFAULT_BOARD_COVER_PRESET } : {}),
                    ...(mode === 'emoji' && !settings.branding.coverEmoji ? { coverEmoji: '🚀', coverColor: settings.branding.coverColor || '#EAF0FA' } : {}),
                  })
                }
                className={`border px-3 py-1.5 font-mono text-xs font-medium transition-colors ${
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:border-lapis/50 hover:text-foreground'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>

        {activeCoverType === 'emoji' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="board-cover-emoji">Pattern emoji</Label>
              <Input
                id="board-cover-emoji"
                value={settings.branding.coverEmoji || ''}
                onChange={(e) => onBrandingChange({ coverEmoji: e.target.value || '🚀' })}
                placeholder="🚀"
                maxLength={12}
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {QUICK_COVER_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => onBrandingChange({ coverType: 'emoji', coverEmoji: em })}
                    aria-label={`Use ${em} emoji pattern`}
                    className={`flex h-8 w-8 items-center justify-center border text-base transition-colors ${
                      (settings.branding.coverEmoji || '🚀') === em
                        ? 'border-lapis bg-lapis-soft'
                        : 'border-border bg-card hover:border-lapis/50'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="board-emoji-bg">Backdrop color</Label>
              <div className="flex gap-2">
                <input
                  type="color"
                  id="board-emoji-bg"
                  value={settings.branding.coverColor || '#EAF0FA'}
                  onChange={(e) => onBrandingChange({ coverColor: e.target.value })}
                  className="h-10 w-10 shrink-0 cursor-pointer border border-border bg-card"
                />
                <Input
                  value={settings.branding.coverColor || ''}
                  onChange={(e) => onBrandingChange({ coverColor: e.target.value || undefined })}
                  placeholder="#EAF0FA"
                  className="font-mono text-xs"
                />
              </div>
            </div>
          </div>
        )}

        {activeCoverType === 'preset' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5 border-b border-border pb-2">
              {PRESET_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCoverCategory(cat)}
                  className={`px-2.5 py-1 text-xs font-semibold transition-colors ${
                    coverCategory === cat
                      ? 'bg-lapis-soft text-lapis'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {filteredPresets.map((preset) => {
                const selected = activePresetId === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onBrandingChange({ coverType: 'preset', coverPreset: preset.id })}
                    className={`overflow-hidden border text-left transition-all ${
                      selected
                        ? 'border-lapis ring-1 ring-lapis/35'
                        : 'border-border bg-card hover:border-lapis/50'
                    }`}
                  >
                    <BoardCoverBanner branding={settings.branding} presetOverride={preset.id} height="mini" />
                    <div className="px-3 py-2">
                      <p className="text-xs font-semibold text-foreground">{preset.label}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{preset.description}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {activeCoverType === 'solid' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="board-cover-color">Banner background color</Label>
              <div className="flex gap-2">
                <input
                  type="color"
                  id="board-cover-color"
                  value={settings.branding.coverColor || settings.branding.accentColor || '#346BCB'}
                  onChange={(e) => onBrandingChange({ coverColor: e.target.value })}
                  className="h-10 w-10 shrink-0 cursor-pointer border border-border bg-card"
                />
                <Input
                  value={settings.branding.coverColor || ''}
                  onChange={(e) => onBrandingChange({ coverColor: e.target.value || undefined })}
                  placeholder="#346BCB"
                  className="font-mono text-xs"
                />
              </div>
            </div>
          </div>
        )}

        {activeCoverType === 'image' && (
          <div className="space-y-2">
            <Label htmlFor="board-cover-image-url">Custom cover image URL (HTTPS)</Label>
            <Input
              id="board-cover-image-url"
              value={settings.branding.coverImageUrl || ''}
              onChange={(e) => onBrandingChange({ coverImageUrl: e.target.value || undefined })}
              placeholder="https://yourapp.com/roadmap-cover.jpg"
              inputMode="url"
            />
            <p className="text-xs text-muted-foreground">
              Recommended aspect ratio: wide banner (e.g. 1600 x 320 px).
            </p>
          </div>
        )}

        {activeCoverType !== 'none' && (
          <div className="space-y-2 border-t border-border pt-3">
            <Label htmlFor="board-cover-text">Optional banner headline text overlay</Label>
            <Input
              id="board-cover-text"
              value={settings.branding.coverText || ''}
              onChange={(e) => onBrandingChange({ coverText: e.target.value || undefined })}
              placeholder="e.g. Building the 2027 roadmap in public with our community"
              maxLength={90}
            />
          </div>
        )}
      </WorkspaceSection>
    </div>
  )
}
