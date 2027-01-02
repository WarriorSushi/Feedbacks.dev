'use client'

import * as React from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  Palette,
  Pipette,
  Plus,
  Rocket,
  ShieldCheck,
  Smile,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { CustomSelect } from '@/components/ui/custom-select'
import { FieldError } from '@/components/ui/field-error'
import { InfoTip } from '@/components/ui/info-tip'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { BoardBrandMark, BoardCoverBanner, clampBrandGlyph } from '@/components/boards/BoardCoverBanner'
import { toast } from '@/hooks/use-toast'
import { BoardAdvancedSection } from './BoardAdvancedSection'
import { BoardLogoCropModal } from './BoardLogoCropModal'
import { BoardVisibilitySection } from './BoardVisibilitySection'
import { BoardProAccessCard } from './BoardProAccessCard'
import {
  BOARD_COVER_PRESETS,
  DEFAULT_BOARD_COVER_PRESET,
  type BoardAnnouncement,
  type BoardBranding,
  type BoardCardDensity,
  type BoardCoverType,
} from '@/lib/public-board'
import type { FieldErrors } from '@/lib/form-errors'
import type { BoardReport } from '@/lib/types'
import { cn } from '@/lib/utils'
import type { VisualBoardSection } from './BoardVisualCanvas'

const PRESET_CATEGORIES = [
  'Public Domain Art',
  'Notion Colors & Gradients',
  'Emoji Patterns',
] as const

const QUICK_COVER_EMOJIS = ['🚀', '✨', '💡', '🎨', '⚡', '🛠️', '🌿', '🔥', '🩷', '📌'] as const
const QUICK_ACCENT_SWATCHES = [
  '#346BCB', '#0F766E', '#D94D73', '#18181B', '#7C3AED',
  '#EA580C', '#0284C7', '#15803D', '#B45309', '#4F46E5',
] as const
const QUICK_SOLID_BG_SWATCHES = [
  '#346BCB', '#1E222A', '#0F766E', '#D94D73',
  '#7C3AED', '#B45309', '#F4F3EC', '#EAF0FA',
] as const
const QUICK_COVER_TEXT_SWATCHES = [
  '#FAF9F5', '#18181B', '#F2CA2C', '#F386A1', '#79AFFF', '#34D399',
] as const
const QUICK_EMOJI_OPACITY_STEPS = [20, 40, 70, 100] as const
const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
const HEX_COLOR_FULL_RE = /^#[0-9a-f]{6}$/i
const INITIAL_PRESET_COUNT = 8

const FEEDBACK_TYPES = [
  { value: 'idea', label: 'Feature requests' },
  { value: 'bug', label: 'Bugs' },
  { value: 'praise', label: 'Praise' },
  { value: 'question', label: 'Questions' },
] as const

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export interface BoardInspectorSettings {
  id?: string
  enabled: boolean
  slug: string
  display_name: string
  title: string
  description: string
  show_types: string[]
  allow_submissions: boolean
  require_email_to_vote: boolean
  custom_css: string
  branding: BoardBranding
  announcements: BoardAnnouncement[]
}

export function BoardVisualInspector({
  projectId,
  activeSection,
  onSelectSection,
  settings,
  onSettingsChange,
  onBrandingChange,
  onAnnouncementUpdate,
  onAnnouncementAdd,
  onAnnouncementRemove,
  slugManuallyEdited,
  reports,
  reportBusyId,
  openReportCount,
  onReportStatusUpdate,
  fieldErrors = {},
  isDirty = false,
  saving = false,
  canOpenBoard = false,
  onSaveAndContinue,
  onPublishFinal,
  onAccessSaved,
}: {
  projectId: string
  activeSection: VisualBoardSection
  onSelectSection: (section: VisualBoardSection) => void
  settings: BoardInspectorSettings
  onSettingsChange: (patch: Partial<BoardInspectorSettings>) => void
  onBrandingChange: (patch: Partial<BoardBranding>) => void
  onAnnouncementUpdate: (index: number, patch: Partial<BoardAnnouncement>) => void
  onAnnouncementAdd: () => void
  onAnnouncementRemove: (index: number) => void
  slugManuallyEdited: React.RefObject<boolean>
  reports: BoardReport[]
  reportBusyId: string | null
  openReportCount: number
  onReportStatusUpdate: (reportId: string, status: BoardReport['status']) => void
  fieldErrors?: FieldErrors
  isDirty?: boolean
  saving?: boolean
  canOpenBoard?: boolean
  onSaveAndContinue?: (nextSection: VisualBoardSection) => void
  onPublishFinal?: () => void
  onAccessSaved?: () => void
}) {
  const [slugStatus, setSlugStatus] = React.useState<'idle' | 'checking' | 'available' | 'taken' | 'error'>('idle')
  const [coverCategory, setCoverCategory] = React.useState<(typeof PRESET_CATEGORIES)[number]>('Public Domain Art')
  const [showAllPresets, setShowAllPresets] = React.useState(false)
  const [logoUploading, setLogoUploading] = React.useState(false)
  const [logoUploadError, setLogoUploadError] = React.useState('')
  const [pendingLogoFile, setPendingLogoFile] = React.useState<File | null>(null)
  const logoFileInputRef = React.useRef<HTMLInputElement>(null)
  const hasLogo = Boolean(settings.branding.logoUrl?.trim())

  const handleLogoUpload = async (file: File) => {
    if (file.size > 4 * 1024 * 1024) {
      setLogoUploadError('Please pick a logo under 4 MB.')
      return
    }
    setLogoUploading(true)
    setLogoUploadError('')
    try {
      const response = await fetch(`/api/projects/${projectId}/board/logo`, {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        body: file,
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok || !payload?.logoUrl) {
        throw new Error(payload?.error || 'Could not upload brand logo.')
      }
      onBrandingChange({ logoUrl: payload.logoUrl })
      const kb = typeof payload.size === 'number' ? Math.max(1, Math.round(payload.size / 1024)) : null
      const format = payload.mimeType === 'image/webp' ? 'WebP' : 'PNG'
      toast({
        title: 'Brand logo uploaded',
        description: kb ? `Resized and compressed to ${format} (${kb} KB). Save to publish.` : 'Resized and compressed. Save to publish.',
      })
    } catch (error) {
      setLogoUploadError(error instanceof Error ? error.message : 'Could not upload brand logo.')
    } finally {
      setLogoUploading(false)
      setPendingLogoFile(null)
      if (logoFileInputRef.current) logoFileInputRef.current.value = ''
    }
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

  const handleDisplayNameChange = (value: string) => {
    const clamped = value.slice(0, 60)
    if (!slugManuallyEdited.current) {
      onSettingsChange({ display_name: clamped, slug: slugify(clamped) })
    } else {
      onSettingsChange({ display_name: clamped })
    }
  }

  const toggleType = (type: string) => {
    const next = settings.show_types.includes(type)
      ? settings.show_types.filter((entry) => entry !== type)
      : [...settings.show_types, type]
    onSettingsChange({ show_types: next })
  }

  const activeCoverType: BoardCoverType = settings.branding.coverType || 'preset'
  const activePresetId = settings.branding.coverPreset || DEFAULT_BOARD_COVER_PRESET
  const filteredPresets = BOARD_COVER_PRESETS.filter((p) => p.category === coverCategory)
  const visiblePresets = showAllPresets ? filteredPresets : filteredPresets.slice(0, INITIAL_PRESET_COUNT)
  const remainingPresetCount = Math.max(0, filteredPresets.length - visiblePresets.length)

  const INSPECTOR_TABS: Array<{
    id: VisualBoardSection
    step: number
    label: string
    icon: React.ComponentType<{ className?: string }>
    badge?: number
  }> = [
    { id: 'blocks', step: 1, label: 'Blocks', icon: Layers, badge: settings.announcements.length || undefined },
    { id: 'hero', step: 2, label: 'Hero', icon: Sparkles },
    { id: 'cover', step: 3, label: 'Cover', icon: ImageIcon },
    { id: 'access', step: 4, label: 'Access', icon: ShieldCheck, badge: openReportCount || undefined },
  ]
  const currentStepIndex = Math.max(0, INSPECTOR_TABS.findIndex((tab) => tab.id === activeSection))
  const prevTab = currentStepIndex > 0 ? INSPECTOR_TABS[currentStepIndex - 1] : null
  const nextTab = currentStepIndex < INSPECTOR_TABS.length - 1 ? INSPECTOR_TABS[currentStepIndex + 1] : null

  return (
    <aside className="flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-[var(--shadow-card)] lg:sticky lg:top-16 lg:max-h-[calc(100dvh-9.5rem)]">
      {/* Inspector Section Tabs */}
      <div className="border-b border-border bg-surface-raised/85 p-2">
        <div
          role="tablist"
          aria-label="Public board settings sections"
          className="segmented-track grid w-full grid-cols-4"
        >
          {INSPECTOR_TABS.map((tab) => {
            const TabIcon = tab.icon
            const selected = activeSection === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onSelectSection(tab.id)}
                className="segmented-item flex-col gap-0.5 px-1.5 py-2 text-[11px]"
              >
                <span className="inline-flex items-center gap-1">
                  <TabIcon className={cn('h-3.5 w-3.5', selected ? 'text-lapis' : 'text-muted-foreground')} />
                  {tab.badge ? (
                    <Badge variant="secondary" className="h-4 px-1 text-[9.5px]">
                      {tab.badge}
                    </Badge>
                  ) : null}
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <span className={cn('font-mono text-[9.5px]', selected ? 'text-lapis' : 'text-muted-foreground/65')}>
                    {tab.step}.
                  </span>
                  <span>{tab.label}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        {/* SECTION 1: BRAND & HERO */}
        {activeSection === 'hero' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-foreground">
                  Brand &amp; Hero
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Logo, large brand name, hero headline, and accent color.
                </p>
              </div>
              <InfoTip
                label="Explain Brand and Hero block"
                title="First impression on your public page"
                description="Everything you edit here updates the live page on the right immediately: your brand logo, large brand name, hero headline, description, and accent buttons."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="board-display-name" className="text-xs">Brand / product name</Label>
              <Input
                id="board-display-name"
                value={settings.display_name}
                onChange={(e) => handleDisplayNameChange(e.target.value)}
                placeholder="My Product"
                maxLength={60}
                aria-invalid={Boolean(fieldErrors.display_name)}
                aria-describedby={fieldErrors.display_name ? 'board-display-name-error' : undefined}
                className="h-9 text-xs"
              />
              <FieldError id="board-display-name-error">{fieldErrors.display_name}</FieldError>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="board-slug" className="text-xs">Public URL slug</Label>
              <div className="flex">
                <span className="inline-flex items-center border border-r-0 border-border bg-surface-raised px-2.5 font-mono text-[11px] text-muted-foreground">
                  /p/
                </span>
                <Input
                  id="board-slug"
                  value={settings.slug}
                  onChange={(e) => {
                    slugManuallyEdited.current = true
                    onSettingsChange({ slug: slugify(e.target.value) })
                  }}
                  placeholder="my-product"
                  aria-invalid={Boolean(fieldErrors.slug || slugStatus === 'taken')}
                  aria-describedby={fieldErrors.slug ? 'board-slug-error' : 'board-slug-status'}
                  className="h-9 font-mono text-xs"
                />
              </div>
              <p
                id="board-slug-status"
                role="status"
                aria-live="polite"
                className={slugStatus === 'taken' ? 'text-[11px] text-destructive' : 'text-[11px] text-muted-foreground'}
              >
                {slugStatus === 'checking' && 'Checking availability...'}
                {slugStatus === 'available' && 'Available'}
                {slugStatus === 'taken' && 'Already taken - choose another slug.'}
              </p>
              <FieldError id="board-slug-error">{fieldErrors.slug}</FieldError>
            </div>

            <div className="space-y-2.5 border-t border-border pt-3">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="board-logo-url" className="text-xs">Brand logo</Label>
                <span className="font-mono text-[10px] text-muted-foreground">Auto-resized to WebP</span>
              </div>
              <div className="flex items-center gap-2.5">
                <BoardBrandMark
                  branding={settings.branding}
                  name={settings.display_name || 'Product'}
                  size="md"
                />
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                  <input
                    ref={logoFileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                    className="sr-only"
                    aria-label="Upload brand logo image"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      if (file.size > 4 * 1024 * 1024) {
                        setLogoUploadError('Please pick a logo under 4 MB.')
                        e.target.value = ''
                        return
                      }
                      setLogoUploadError('')
                      setPendingLogoFile(file)
                      e.target.value = ''
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={logoUploading}
                    onClick={() => logoFileInputRef.current?.click()}
                    className="h-8 text-xs"
                  >
                    {logoUploading ? (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    {logoUploading ? 'Optimizing...' : 'Upload logo'}
                  </Button>
                  {settings.branding.logoUrl ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => onBrandingChange({ logoUrl: undefined })}
                      className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
                    >
                      <X className="mr-1 h-3 w-3" />
                      Remove
                    </Button>
                  ) : null}
                </div>
              </div>
              {logoUploadError ? (
                <p role="alert" className="text-[11px] text-destructive">{logoUploadError}</p>
              ) : null}
              {hasLogo ? (
                <div className="space-y-1">
                  <Label htmlFor="board-logo-url" className="text-[11px] text-muted-foreground">
                    Logo URL
                  </Label>
                  <Input
                    id="board-logo-url"
                    value={settings.branding.logoUrl || ''}
                    onChange={(e) => onBrandingChange({ logoUrl: e.target.value || undefined })}
                    placeholder="https://.../logo.png"
                    inputMode="url"
                    className="h-8 text-xs"
                  />
                  <p className="text-[10.5px] text-muted-foreground">
                    Remove logo to use a text or emoji glyph.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-[minmax(0,1fr)_84px] gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="board-logo-url" className="text-[11px] text-muted-foreground">
                      Or paste HTTPS logo URL
                    </Label>
                    <Input
                      id="board-logo-url"
                      value={settings.branding.logoUrl || ''}
                      onChange={(e) => onBrandingChange({ logoUrl: e.target.value || undefined })}
                      placeholder="https://.../logo.png"
                      inputMode="url"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="board-logo-mark" className="text-[11px] text-muted-foreground">
                      Glyph (1-2)
                    </Label>
                    <Input
                      id="board-logo-mark"
                      value={clampBrandGlyph(settings.branding.logoEmoji)}
                      onChange={(e) => onBrandingChange({ logoEmoji: clampBrandGlyph(e.target.value) })}
                      placeholder="AC"
                      maxLength={2}
                      className="h-8 text-center text-xs"
                    />
                  </div>
                </div>
              )}
              <BoardLogoCropModal
                file={pendingLogoFile}
                busy={logoUploading}
                onCancel={() => {
                  if (!logoUploading) setPendingLogoFile(null)
                }}
                onConfirm={(croppedFile) => {
                  void handleLogoUpload(croppedFile)
                }}
              />
            </div>

            <div className="space-y-2 border-t border-border pt-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="board-accent-color" className="text-xs">Accent color</Label>
                <span className="font-mono text-[10px] text-muted-foreground">Swatches or any color</span>
              </div>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="board-accent-color"
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 border border-border bg-surface-raised px-2.5 text-xs font-medium text-foreground transition-colors hover:border-lapis/60"
                >
                  <span
                    className="h-4 w-4 border border-foreground/20"
                    style={{ backgroundColor: /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(settings.branding.accentColor || '') ? settings.branding.accentColor : '#346BCB' }}
                    aria-hidden="true"
                  />
                  <Pipette className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Pick</span>
                  <input
                    type="color"
                    id="board-accent-color"
                    value={/^#[0-9a-f]{6}$/i.test(settings.branding.accentColor || '') ? settings.branding.accentColor : '#346BCB'}
                    onChange={(e) => onBrandingChange({ accentColor: e.target.value })}
                    className="sr-only"
                  />
                </label>
                <Input
                  id="board-accent-color-hex"
                  value={settings.branding.accentColor || ''}
                  onChange={(e) => onBrandingChange({ accentColor: e.target.value })}
                  placeholder="#346BCB"
                  aria-label="Accent color hex value"
                  aria-invalid={Boolean(fieldErrors.accentColor)}
                  aria-describedby={fieldErrors.accentColor ? 'board-accent-color-error' : undefined}
                  className="h-9 font-mono text-xs"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {QUICK_ACCENT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Use accent ${hex}`}
                    onClick={() => onBrandingChange({ accentColor: hex })}
                    className={cn(
                      'h-5 w-5 border transition-transform hover:scale-110',
                      (settings.branding.accentColor || '').toLowerCase() === hex.toLowerCase()
                        ? 'border-foreground ring-1 ring-ring'
                        : 'border-foreground/20',
                    )}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <FieldError id="board-accent-color-error">{fieldErrors.accentColor}</FieldError>
            </div>

            {/* Hero Copy Fields: Right Where Users Expect Them */}
            <div className="space-y-3 border-t border-border pt-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-lapis">
                Hero copy
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="board-hero-eyebrow" className="text-xs">Hero eyebrow</Label>
                <Input
                  id="board-hero-eyebrow"
                  value={settings.branding.heroEyebrow || ''}
                  onChange={(e) => onBrandingChange({ heroEyebrow: e.target.value })}
                  placeholder="Public roadmap"
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="board-hero-title" className="text-xs">Hero headline</Label>
                <Input
                  id="board-hero-title"
                  value={settings.branding.heroTitle || ''}
                  onChange={(e) => onBrandingChange({ heroTitle: e.target.value })}
                  placeholder="Help shape our next release"
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="board-hero-description" className="text-xs">Hero description</Label>
                <textarea
                  id="board-hero-description"
                  value={settings.branding.heroDescription || ''}
                  onChange={(e) => onBrandingChange({ heroDescription: e.target.value })}
                  rows={2}
                  placeholder="Vote on requests, suggest ideas, and see what ships next."
                  className="w-full border border-border bg-surface-overlay px-2.5 py-2 text-xs leading-5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="board-tagline" className="text-xs">Short tagline (used on /boards directory)</Label>
                <Input
                  id="board-tagline"
                  value={settings.branding.tagline || ''}
                  onChange={(e) => onBrandingChange({ tagline: e.target.value })}
                  placeholder="Your ideas help us build better."
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="board-website-url" className="text-xs">Website URL</Label>
                <Input
                  id="board-website-url"
                  value={settings.branding.websiteUrl || ''}
                  onChange={(e) => onBrandingChange({ websiteUrl: e.target.value })}
                  placeholder="https://example.com"
                  inputMode="url"
                  aria-invalid={Boolean(fieldErrors.websiteUrl)}
                  aria-describedby={fieldErrors.websiteUrl ? 'board-website-url-error' : undefined}
                  className="h-9 text-xs"
                />
                <FieldError id="board-website-url-error">{fieldErrors.websiteUrl}</FieldError>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 2: NOTION-STYLE COVER STUDIO */}
        {activeSection === 'cover' && (
          <div className="space-y-4">
            <div className="border-b border-border pb-2">
              <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-foreground">
                Notion Cover Studio
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Public-domain art, Notion colors, repeating emoji patterns, or your own image.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Cover banner mode">
              {([
                ['preset', `Gallery (${BOARD_COVER_PRESETS.length})`, ImageIcon],
                ['emoji', 'Emoji', Smile],
                ['solid', 'Solid + Text', Palette],
                ['image', 'Image URL', Link2],
                ['none', 'None', EyeOff],
              ] as const).map(([mode, label, ModeIcon]) => {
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
                        ...(mode === 'solid' && !settings.branding.coverColor ? { coverColor: settings.branding.accentColor || '#346BCB' } : {}),
                      })
                    }
                    className={cn(
                      'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 border px-2.5 text-xs transition-[background-color,border-color,color,box-shadow]',
                      mode === 'none' && 'col-span-2 h-8 font-mono text-[11px]',
                      active
                        ? 'border-primary bg-primary font-semibold text-primary-foreground shadow-sm ring-2 ring-lapis/30'
                        : 'border-foreground/25 bg-surface-overlay font-medium text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.12)] hover:border-lapis hover:bg-lapis-soft/45',
                    )}
                  >
                    <ModeIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                )
              })}
            </div>

            {activeCoverType === 'preset' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5 border-b border-border pb-2.5">
                  {PRESET_CATEGORIES.map((cat) => {
                    const count = BOARD_COVER_PRESETS.filter((p) => p.category === cat).length
                    const selectedCat = coverCategory === cat
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setCoverCategory(cat)
                          setShowAllPresets(false)
                        }}
                        className={cn(
                          'border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                          selectedCat
                            ? 'border-lapis bg-lapis-soft text-lapis'
                            : 'border-border bg-surface-overlay text-foreground hover:border-lapis/55 hover:text-lapis',
                        )}
                      >
                        {cat} ({count})
                      </button>
                    )
                  })}
                </div>
                <div
                  className={cn(
                    'grid grid-cols-2 gap-2',
                    showAllPresets && 'max-h-[420px] overflow-y-auto pr-1',
                  )}
                >
                  {visiblePresets.map((preset) => {
                    const selected = activePresetId === preset.id
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onBrandingChange({ coverType: 'preset', coverPreset: preset.id })}
                        className={cn(
                          'cursor-pointer overflow-hidden border text-left transition-[border-color,background-color,box-shadow]',
                          selected
                            ? 'border-lapis ring-1 ring-lapis/40'
                            : 'border-border bg-card hover:border-lapis/55',
                        )}
                      >
                        <BoardCoverBanner branding={settings.branding} presetOverride={preset.id} height="mini" />
                        <div className="px-2 py-1.5">
                          <p className="truncate text-[11px] font-semibold text-foreground">{preset.label}</p>
                          {preset.artist ? (
                            <p className="truncate text-[10px] text-muted-foreground">{preset.artist}</p>
                          ) : null}
                        </div>
                      </button>
                    )
                  })}
                </div>
                {filteredPresets.length > INITIAL_PRESET_COUNT ? (
                  <button
                    type="button"
                    onClick={() => setShowAllPresets((prev) => !prev)}
                    className="flex w-full items-center justify-center gap-1.5 border border-border bg-surface-raised/80 py-2 font-mono text-[11px] font-medium text-foreground transition-colors hover:border-lapis/60 hover:bg-lapis-soft/50 hover:text-lapis"
                  >
                    {showAllPresets ? (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" />
                        Show fewer
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3.5 w-3.5" />
                        More options (+{remainingPresetCount} more · scroll to browse all {filteredPresets.length})
                      </>
                    )}
                  </button>
                ) : null}
              </div>
            )}

            {activeCoverType === 'emoji' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="board-cover-emoji" className="text-xs">Pattern emoji</Label>
                  <Input
                    id="board-cover-emoji"
                    value={settings.branding.coverEmoji || ''}
                    onChange={(e) => onBrandingChange({ coverEmoji: e.target.value || '🚀' })}
                    placeholder="🚀"
                    maxLength={12}
                    className="h-9 text-sm"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {QUICK_COVER_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => onBrandingChange({ coverType: 'emoji', coverEmoji: em })}
                        aria-label={`Use ${em} emoji pattern`}
                        className={cn(
                          'flex h-8 w-8 items-center justify-center border text-base transition-colors',
                          (settings.branding.coverEmoji || '🚀') === em
                            ? 'border-lapis bg-lapis-soft'
                            : 'border-border bg-card hover:border-lapis/50',
                        )}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2 border-t border-border pt-3">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="board-emoji-bg" className="text-xs">Backdrop color</Label>
                    <span className="font-mono text-[10px] text-muted-foreground">Swatches or any color</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="board-emoji-bg"
                      className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 border border-foreground/25 bg-surface-overlay px-2.5 text-xs font-medium text-foreground transition-colors hover:border-lapis"
                    >
                      <span
                        className="h-4 w-4 border border-foreground/25"
                        style={{ backgroundColor: HEX_COLOR_RE.test(settings.branding.coverColor || '') ? settings.branding.coverColor : '#EAF0FA' }}
                        aria-hidden="true"
                      />
                      <Pipette className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>Pick</span>
                      <input
                        type="color"
                        id="board-emoji-bg"
                        value={HEX_COLOR_FULL_RE.test(settings.branding.coverColor || '') ? settings.branding.coverColor : '#EAF0FA'}
                        onChange={(e) => onBrandingChange({ coverColor: e.target.value })}
                        className="sr-only"
                      />
                    </label>
                    <Input
                      value={settings.branding.coverColor || ''}
                      onChange={(e) => onBrandingChange({ coverColor: e.target.value || undefined })}
                      placeholder="#EAF0FA"
                      aria-label="Emoji backdrop hex color"
                      className="h-9 font-mono text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {QUICK_SOLID_BG_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Use emoji backdrop ${hex}`}
                        onClick={() => onBrandingChange({ coverColor: hex })}
                        className={cn(
                          'h-5 w-5 border transition-transform hover:scale-110',
                          (settings.branding.coverColor || '').toLowerCase() === hex.toLowerCase()
                            ? 'border-foreground ring-1 ring-ring'
                            : 'border-foreground/25',
                        )}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {(activeCoverType === 'emoji' ||
              (activeCoverType === 'preset' && BOARD_COVER_PRESETS.find((p) => p.id === activePresetId)?.kind === 'emoji')) && (
              <div className="space-y-2 border-t border-border pt-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="board-cover-emoji-opacity" className="text-xs">
                    Emoji opacity
                  </Label>
                  <span className="font-mono text-[10.5px] font-medium text-foreground">
                    {typeof settings.branding.coverEmojiOpacity === 'number' ? settings.branding.coverEmojiOpacity : 42}%
                  </span>
                </div>
                <input
                  id="board-cover-emoji-opacity"
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={typeof settings.branding.coverEmojiOpacity === 'number' ? settings.branding.coverEmojiOpacity : 42}
                  onChange={(e) => onBrandingChange({ coverEmojiOpacity: Number(e.target.value) })}
                  className="h-2 w-full cursor-pointer accent-[#346BCB]"
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {QUICK_EMOJI_OPACITY_STEPS.map((step) => {
                    const currentOpacity = typeof settings.branding.coverEmojiOpacity === 'number' ? settings.branding.coverEmojiOpacity : 42
                    const isSelectedStep = currentOpacity === step
                    return (
                      <button
                        key={step}
                        type="button"
                        aria-pressed={isSelectedStep}
                        onClick={() => onBrandingChange({ coverEmojiOpacity: step })}
                        className={cn(
                          'border py-1 font-mono text-[10.5px] transition-colors',
                          isSelectedStep
                            ? 'border-primary bg-primary font-semibold text-primary-foreground'
                            : 'border-foreground/20 bg-surface-overlay text-foreground hover:border-lapis/60',
                        )}
                      >
                        {step}%
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {activeCoverType === 'solid' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="board-cover-color" className="text-xs">Banner background color</Label>
                    <span className="font-mono text-[10px] text-muted-foreground">Swatches or any color</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="board-cover-color"
                      className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 border border-foreground/25 bg-surface-overlay px-2.5 text-xs font-medium text-foreground transition-colors hover:border-lapis"
                    >
                      <span
                        className="h-4 w-4 border border-foreground/25"
                        style={{
                          backgroundColor: HEX_COLOR_RE.test(settings.branding.coverColor || '')
                            ? settings.branding.coverColor
                            : (HEX_COLOR_RE.test(settings.branding.accentColor || '') ? settings.branding.accentColor : '#346BCB'),
                        }}
                        aria-hidden="true"
                      />
                      <Pipette className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>Pick</span>
                      <input
                        type="color"
                        id="board-cover-color"
                        value={
                          HEX_COLOR_FULL_RE.test(settings.branding.coverColor || '')
                            ? settings.branding.coverColor
                            : (HEX_COLOR_FULL_RE.test(settings.branding.accentColor || '') ? settings.branding.accentColor : '#346BCB')
                        }
                        onChange={(e) => onBrandingChange({ coverColor: e.target.value })}
                        className="sr-only"
                      />
                    </label>
                    <Input
                      value={settings.branding.coverColor || ''}
                      onChange={(e) => onBrandingChange({ coverColor: e.target.value || undefined })}
                      placeholder="#346BCB"
                      aria-label="Banner background hex color"
                      className="h-9 font-mono text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {QUICK_SOLID_BG_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Use banner background ${hex}`}
                        onClick={() => onBrandingChange({ coverColor: hex })}
                        className={cn(
                          'h-5 w-5 border transition-transform hover:scale-110',
                          (settings.branding.coverColor || '').toLowerCase() === hex.toLowerCase()
                            ? 'border-foreground ring-1 ring-ring'
                            : 'border-foreground/25',
                        )}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-border pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="board-cover-text-color" className="text-xs">Banner text color</Label>
                    <button
                      type="button"
                      onClick={() => onBrandingChange({ coverTextColor: undefined })}
                      className={cn(
                        'font-mono text-[10.5px] font-medium transition-colors',
                        !settings.branding.coverTextColor
                          ? 'text-lapis'
                          : 'text-muted-foreground hover:text-foreground hover:underline',
                      )}
                    >
                      {settings.branding.coverTextColor ? 'Reset to Auto' : 'Auto contrast'}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="board-cover-text-color"
                      className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 border border-foreground/25 bg-surface-overlay px-2.5 text-xs font-medium text-foreground transition-colors hover:border-lapis"
                    >
                      <span
                        className="h-4 w-4 border border-foreground/25"
                        style={{
                          backgroundColor: HEX_COLOR_RE.test(settings.branding.coverTextColor || '')
                            ? settings.branding.coverTextColor
                            : '#FAF9F5',
                        }}
                        aria-hidden="true"
                      />
                      <Pipette className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>Pick</span>
                      <input
                        type="color"
                        id="board-cover-text-color"
                        value={
                          HEX_COLOR_FULL_RE.test(settings.branding.coverTextColor || '')
                            ? settings.branding.coverTextColor
                            : '#FAF9F5'
                        }
                        onChange={(e) => onBrandingChange({ coverTextColor: e.target.value })}
                        className="sr-only"
                      />
                    </label>
                    <Input
                      value={settings.branding.coverTextColor || ''}
                      onChange={(e) => onBrandingChange({ coverTextColor: e.target.value || undefined })}
                      placeholder="Auto"
                      aria-label="Banner text hex color"
                      className="h-9 font-mono text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {QUICK_COVER_TEXT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Use banner text color ${hex}`}
                        onClick={() => onBrandingChange({ coverTextColor: hex })}
                        className={cn(
                          'h-5 w-5 border transition-transform hover:scale-110',
                          (settings.branding.coverTextColor || '').toLowerCase() === hex.toLowerCase()
                            ? 'border-foreground ring-1 ring-ring'
                            : 'border-foreground/25',
                        )}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeCoverType === 'image' && (
              <div className="space-y-1.5">
                <Label htmlFor="board-cover-image-url" className="text-xs">Custom cover image URL (HTTPS)</Label>
                <Input
                  id="board-cover-image-url"
                  value={settings.branding.coverImageUrl || ''}
                  onChange={(e) => onBrandingChange({ coverImageUrl: e.target.value || undefined })}
                  placeholder="https://yourapp.com/cover.jpg"
                  inputMode="url"
                  className="h-9 text-xs"
                />
              </div>
            )}

            {((activeCoverType === 'preset' && BOARD_COVER_PRESETS.find((p) => p.id === activePresetId)?.kind === 'art') ||
              (activeCoverType === 'image' && Boolean(settings.branding.coverImageUrl))) && (
              <div className="space-y-1.5 border-t border-border pt-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="board-cover-pos-y" className="text-xs">
                    Vertical crop position
                  </Label>
                  <span className="font-mono text-[10.5px] text-muted-foreground">
                    {typeof settings.branding.coverPositionY === 'number' ? settings.branding.coverPositionY : 45}% · or drag on cover
                  </span>
                </div>
                <input
                  id="board-cover-pos-y"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={typeof settings.branding.coverPositionY === 'number' ? settings.branding.coverPositionY : 45}
                  onChange={(e) => onBrandingChange({ coverPositionY: Number(e.target.value) })}
                  className="h-2 w-full cursor-pointer accent-[#346BCB]"
                />
              </div>
            )}

            {activeCoverType !== 'none' && (
              <div className="space-y-1.5 border-t border-border pt-3">
                <Label htmlFor="board-cover-text" className="text-xs">Banner headline overlay (optional)</Label>
                <Input
                  id="board-cover-text"
                  value={settings.branding.coverText || ''}
                  onChange={(e) => onBrandingChange({ coverText: e.target.value || undefined })}
                  placeholder="Building in public with our users"
                  maxLength={90}
                  className="h-9 text-xs"
                />
                {settings.branding.coverText?.trim() ? (
                  <div className="space-y-2.5 pt-0.5">
                    <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] text-muted-foreground">
                      <span>
                        Grab &amp; drag text on banner (X {settings.branding.coverTextX ?? 50}% · Y {settings.branding.coverTextY ?? 50}%)
                      </span>
                      <button
                        type="button"
                        onClick={() => onBrandingChange({ coverTextX: 50, coverTextY: 50 })}
                        className="shrink-0 font-semibold text-lapis hover:underline"
                      >
                        Center
                      </button>
                    </div>
                    {activeCoverType !== 'solid' && (
                      <div className="space-y-1.5 border-t border-border/70 pt-2">
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor="board-cover-headline-color" className="text-xs">Headline text color</Label>
                          <button
                            type="button"
                            onClick={() => onBrandingChange({ coverTextColor: undefined })}
                            className="font-mono text-[10.5px] font-medium text-muted-foreground hover:text-foreground hover:underline"
                          >
                            {settings.branding.coverTextColor ? 'Reset to Auto' : 'Auto contrast'}
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          <label
                            htmlFor="board-cover-headline-color"
                            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 border border-foreground/25 bg-surface-overlay px-2 text-xs font-medium text-foreground transition-colors hover:border-lapis"
                          >
                            <span
                              className="h-3.5 w-3.5 border border-foreground/25"
                              style={{
                                backgroundColor: HEX_COLOR_RE.test(settings.branding.coverTextColor || '')
                                  ? settings.branding.coverTextColor
                                  : '#FAF9F5',
                              }}
                              aria-hidden="true"
                            />
                            <Pipette className="h-3 w-3 text-muted-foreground" />
                            <span>Pick</span>
                            <input
                              type="color"
                              id="board-cover-headline-color"
                              value={
                                HEX_COLOR_FULL_RE.test(settings.branding.coverTextColor || '')
                                  ? settings.branding.coverTextColor
                                  : '#FAF9F5'
                              }
                              onChange={(e) => onBrandingChange({ coverTextColor: e.target.value })}
                              className="sr-only"
                            />
                          </label>
                          <Input
                            value={settings.branding.coverTextColor || ''}
                            onChange={(e) => onBrandingChange({ coverTextColor: e.target.value || undefined })}
                            placeholder="Auto"
                            aria-label="Headline text hex color"
                            className="h-8 font-mono text-xs"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}

        {/* SECTION 3: PAGE BLOCKS, REQUESTS & ANNOUNCEMENTS */}
        {activeSection === 'blocks' && (
          <div className="space-y-4">
            <div className="border-b border-border pb-2">
              <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-foreground">
                Page Blocks &amp; Feed
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Toggle sections on your public page, choose card density, and pin updates.
              </p>
            </div>

            {/* Component Toggle Switches */}
            <div className="divide-y border border-border bg-surface-raised/50 text-xs">
              <label className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5">
                <span>
                  <span className="block font-medium text-foreground">Cover banner</span>
                  <span className="text-[11px] text-muted-foreground">Show Notion art/color/emoji header</span>
                </span>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  checked={activeCoverType !== 'none'}
                  onChange={(e) =>
                    onBrandingChange({
                      coverType: e.target.checked ? 'preset' : 'none',
                      ...(e.target.checked && !settings.branding.coverPreset ? { coverPreset: DEFAULT_BOARD_COVER_PRESET } : {}),
                    })
                  }
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5">
                <span>
                  <span className="block font-medium text-foreground">Public submissions</span>
                  <span className="text-[11px] text-muted-foreground">Allow visitors to submit new ideas</span>
                </span>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  checked={settings.allow_submissions}
                  onChange={(e) => onSettingsChange({ allow_submissions: e.target.checked })}
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5">
                <span>
                  <span className="block font-medium text-foreground">Quick email verification</span>
                  <span className="text-[11px] text-muted-foreground">Require 6-digit code to vote or post (enables verified MRR)</span>
                </span>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  checked={settings.require_email_to_vote}
                  onChange={(e) => onSettingsChange({ require_email_to_vote: e.target.checked })}
                />
              </label>
              {settings.allow_submissions && !settings.require_email_to_vote && (
                <label className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5">
                  <span>
                    <span className="block font-medium text-foreground">Hold anonymous posts</span>
                    <span className="text-[11px] text-muted-foreground">Approve unverified submissions in inbox before showing</span>
                  </span>
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    checked={settings.branding.moderateAnonymousPosts === true}
                    onChange={(e) => onBrandingChange({ moderateAnonymousPosts: e.target.checked })}
                  />
                </label>
              )}
              <label className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5">
                <span>
                  <span className="block font-medium text-foreground">Public Changelog tab</span>
                  <span className="text-[11px] text-muted-foreground">Sync shipped Updates onto this board</span>
                </span>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  checked={settings.branding.showChangelogTab !== false}
                  onChange={(e) => onBrandingChange({ showChangelogTab: e.target.checked })}
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="board-card-density" className="text-xs">Request card density</Label>
              <CustomSelect<BoardCardDensity>
                id="board-card-density"
                ariaLabel="Request card density"
                value={settings.branding.cardDensity || 'compact'}
                onChange={(val) => onBrandingChange({ cardDensity: val })}
                triggerClassName="h-9 text-xs"
                options={[
                  { value: 'compact', label: 'Compact (conserve screen space)' },
                  { value: 'comfortable', label: 'Comfortable' },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Visible feedback types</Label>
              <div className="grid grid-cols-2 gap-1.5">
                {FEEDBACK_TYPES.map((type) => (
                  <label
                    key={type.value}
                    className="flex cursor-pointer items-center gap-2 border border-border bg-card px-2.5 py-2 text-xs hover:border-lapis/50"
                  >
                    <input
                      type="checkbox"
                      checked={settings.show_types.includes(type.value)}
                      onChange={() => toggleType(type.value)}
                      className="h-3.5 w-3.5 accent-primary"
                    />
                    <span>{type.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Pinned Announcements */}
            <div className="space-y-2.5 border-t border-border pt-3">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-lapis">
                  Pinned announcements
                </p>
                <Button type="button" variant="outline" size="sm" onClick={onAnnouncementAdd} className="h-7 px-2 text-xs">
                  <Plus className="mr-1 h-3 w-3" />
                  Add
                </Button>
              </div>
              {settings.announcements.length === 0 ? (
                <p className="border border-dashed border-border bg-surface-raised/40 p-2.5 text-[11px] text-muted-foreground">
                  No pinned announcements yet. Click Add to highlight a release or note above requests.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {settings.announcements.map((announcement, index) => (
                    <div key={announcement.id} className="space-y-2 border border-border bg-surface-raised/40 p-2.5">
                      <div className="flex items-center gap-1.5">
                        <Input
                          value={announcement.title}
                          onChange={(e) => onAnnouncementUpdate(index, { title: e.target.value })}
                          placeholder="Announcement title"
                          className="h-8 text-xs"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label="Remove announcement"
                          onClick={() => onAnnouncementRemove(index)}
                          className="h-8 w-8 shrink-0 p-0 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <textarea
                        value={announcement.body}
                        onChange={(e) => onAnnouncementUpdate(index, { body: e.target.value })}
                        rows={2}
                        placeholder="Short update for visitors..."
                        className="w-full border border-border bg-card px-2 py-1.5 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <Input
                          type="date"
                          value={announcement.publishedAt.slice(0, 10)}
                          onChange={(e) => onAnnouncementUpdate(index, { publishedAt: e.target.value })}
                          className="h-8 text-[11px]"
                        />
                        <Input
                          value={announcement.href || ''}
                          onChange={(e) => onAnnouncementUpdate(index, { href: e.target.value })}
                          placeholder="Optional URL"
                          className="h-8 text-[11px]"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Empty State Copy */}
            <div className="space-y-2 border-t border-border pt-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Empty state copy
              </p>
              <Input
                id="board-empty-title"
                value={settings.branding.emptyStateTitle || ''}
                onChange={(e) => onBrandingChange({ emptyStateTitle: e.target.value })}
                placeholder="No requests yet"
                className="h-8 text-xs"
              />
              <Input
                id="board-empty-description"
                value={settings.branding.emptyStateDescription || ''}
                onChange={(e) => onBrandingChange({ emptyStateDescription: e.target.value })}
                placeholder="Be the first to share an idea or bug."
                className="h-8 text-xs"
              />
            </div>
          </div>
        )}

        {/* SECTION 4: VISIBILITY, DIRECTORY, CUSTOM CSS & REPORTS */}
        {activeSection === 'access' && (
          <div className="space-y-4">
            <BoardVisibilitySection
              settings={settings}
              onSettingsChange={onSettingsChange}
              onBrandingChange={onBrandingChange}
            />
            <BoardProAccessCard
              projectId={projectId}
              liveSettings={settings}
              onAccessSaved={onAccessSaved}
            />
            <BoardAdvancedSection
              settings={settings}
              onSettingsChange={onSettingsChange}
              reports={reports}
              reportBusyId={reportBusyId}
              onReportStatusUpdate={onReportStatusUpdate}
              fieldErrors={fieldErrors}
            />
          </div>
        )}
      </div>

      {/* Guided Step Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-border bg-surface-raised/85 px-3.5 py-2.5">
        {prevTab ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={saving}
            onClick={() => onSelectSection(prevTab.id)}
            className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="mr-1 h-3.5 w-3.5" />
            {prevTab.label}
          </Button>
        ) : (
          <span className="font-mono text-[10.5px] text-muted-foreground">
            Step {currentStepIndex + 1} of {INSPECTOR_TABS.length}
          </span>
        )}

        {nextTab ? (
          <Button
            type="button"
            size="sm"
            disabled={saving}
            onClick={() => {
              if (onSaveAndContinue) onSaveAndContinue(nextTab.id)
              else onSelectSection(nextTab.id)
            }}
            className="h-8 text-xs"
          >
            {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            {isDirty ? `Save & next: ${nextTab.label}` : `Next: ${nextTab.label}`}
            <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            disabled={saving || (canOpenBoard && !isDirty)}
            onClick={() => onPublishFinal?.()}
            className="h-8 text-xs"
          >
            {saving ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Rocket className="mr-1.5 h-3.5 w-3.5" />
            )}
            {canOpenBoard ? (isDirty ? 'Save & publish' : 'Published') : 'Save & publish'}
          </Button>
        )}
      </div>
    </aside>
  )
}
