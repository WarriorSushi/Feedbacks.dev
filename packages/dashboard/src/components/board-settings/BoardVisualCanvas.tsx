'use client'

import * as React from 'react'
import {
  ArrowUp,
  Check,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Mail,
  Megaphone,
  MessageSquarePlus,
  Monitor,
  Moon,
  MoveVertical,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
} from 'lucide-react'
import { BoardBrandMark, BoardCoverBanner } from '@/components/boards/BoardCoverBanner'
import { BrandWordmark } from '@/components/brand-wordmark'
import { BOARD_COVER_PRESETS, DEFAULT_BOARD_COVER_PRESET, type BoardAnnouncement, type BoardBranding } from '@/lib/public-board'
import { cn } from '@/lib/utils'

export type VisualBoardSection = 'hero' | 'cover' | 'blocks' | 'access'

export interface BoardBuilderPreviewState {
  enabled: boolean
  slug: string
  display_name: string
  title: string
  description: string
  show_types: string[]
  allow_submissions: boolean
  branding: BoardBranding
  announcements: BoardAnnouncement[]
}

const SAMPLE_REQUESTS = [
  {
    id: 'sample-1',
    title: 'Export feedback clusters directly to Linear & GitHub',
    preview: 'Sync high-MRR feature requests automatically with linked issue status.',
    type: 'idea',
    typeLabel: 'Feature request',
    statusLabel: 'Planned',
    statusTone: 'border-lapis/35 bg-lapis-soft text-lapis',
    votes: 42,
    replies: 2,
    date: '2d ago',
  },
  {
    id: 'sample-2',
    title: 'Safari mobile screenshot capture clips bottom toolbar',
    preview: 'Happens when the bottom safe-area inset is visible on iOS 18.',
    type: 'bug',
    typeLabel: 'Bug',
    statusLabel: 'In progress',
    statusTone: 'border-orange-500/35 bg-orange-500/12 text-orange-800 dark:text-orange-300',
    votes: 19,
    replies: 1,
    date: '5h ago',
  },
  {
    id: 'sample-3',
    title: 'Love the <20 KB widget footprint & instant MCP setup',
    preview: 'Installed in 90 seconds with zero impact on Lighthouse scores.',
    type: 'praise',
    typeLabel: 'Praise',
    statusLabel: 'Shipped',
    statusTone: 'border-live/40 bg-live/15 text-emerald-800 dark:text-live',
    votes: 14,
    replies: 0,
    date: '1w ago',
  },
] as const

const TYPE_LABELS: Record<string, string> = {
  idea: 'Feature request',
  bug: 'Bug',
  praise: 'Praise',
  question: 'Question',
}

function getWebsiteHost(url: string | undefined) {
  if (!url) return null
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return null
  }
}

export function BoardVisualCanvas({
  settings,
  boardUrl,
  activeSection,
  onSelectSection,
  onQuickAddCover,
  onQuickAddAnnouncement,
  onRepositionCover,
  onMoveHeadline,
}: {
  settings: BoardBuilderPreviewState
  boardUrl: string
  activeSection: VisualBoardSection
  onSelectSection: (section: VisualBoardSection) => void
  onQuickAddCover: () => void
  onQuickAddAnnouncement: () => void
  onRepositionCover?: (posY: number) => void
  onMoveHeadline?: (x: number, y: number) => void
}) {
  const [viewport, setViewport] = React.useState<'desktop' | 'mobile'>('desktop')
  const [themeMode, setThemeMode] = React.useState<'light' | 'dark'>('light')
  const [previewTab, setPreviewTab] = React.useState<'requests' | 'changelog'>('requests')
  const [showEmptyPreview, setShowEmptyPreview] = React.useState(false)
  const [repositioning, setRepositioning] = React.useState(false)
  const dragStateRef = React.useRef<{ startY: number; startPos: number } | null>(null)

  const activePreset = BOARD_COVER_PRESETS.find(
    (item) => item.id === (settings.branding.coverPreset || DEFAULT_BOARD_COVER_PRESET),
  )
  const coverSupportsReposition =
    (settings.branding.coverType === 'image' && Boolean(settings.branding.coverImageUrl)) ||
    ((settings.branding.coverType || 'preset') === 'preset' && activePreset?.kind === 'art')
  const currentCoverPosY = typeof settings.branding.coverPositionY === 'number'
    ? settings.branding.coverPositionY
    : 45

  React.useEffect(() => {
    if (!coverSupportsReposition) setRepositioning(false)
  }, [coverSupportsReposition])

  const brandName = settings.display_name?.trim() || settings.title?.trim() || 'Your Product'
  const heroEyebrow = settings.branding.heroEyebrow?.trim() || 'Public roadmap'
  const heroTitle = settings.branding.heroTitle?.trim()
  const showDistinctHeroTitle = Boolean(heroTitle && heroTitle.toLowerCase() !== brandName.toLowerCase())
  const heroDescription =
    settings.branding.heroDescription?.trim() ||
    settings.branding.tagline?.trim() ||
    settings.description?.trim() ||
    'Vote on requests, share ideas, and follow what ships next.'
  const websiteHost = getWebsiteHost(settings.branding.websiteUrl)
  const hasCover = settings.branding.coverType !== 'none'
  const density = settings.branding.cardDensity || 'compact'
  const showChangelog = settings.branding.showChangelogTab !== false
  const accentColor =
    settings.branding.accentColor && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(settings.branding.accentColor)
      ? settings.branding.accentColor
      : '#346BCB'
  const categories = settings.branding.categories?.slice(0, 4) || []
  const visibleSampleRequests = SAMPLE_REQUESTS.filter(
    (item) => settings.show_types.length === 0 || settings.show_types.includes(item.type),
  )

  const isDarkPreview = themeMode === 'dark'

  const zoneRing = (zone: VisualBoardSection) =>
    cn(
      'group/zone relative cursor-pointer transition-all outline-none',
      activeSection === zone
        ? 'ring-2 ring-lapis ring-inset'
        : 'hover:ring-2 hover:ring-lapis/50 hover:ring-inset',
    )

  const zoneBadge = (zone: VisualBoardSection, label: string, Icon: React.ComponentType<{ className?: string }>) => (
    <span
      className={cn(
        'pointer-events-none absolute right-2.5 top-2.5 z-20 inline-flex items-center gap-1 border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] shadow-sm transition-opacity',
        activeSection === zone
          ? 'border-lapis bg-lapis text-white opacity-100'
          : 'border-border bg-card/95 text-foreground opacity-0 group-hover/zone:opacity-100',
      )}
    >
      <Icon className="h-3 w-3" />
      {label}
    </span>
  )

  return (
    <div
      className={cn(
        'overflow-hidden',
        viewport === 'desktop'
          ? 'border border-border bg-card shadow-[0_20px_56px_rgba(0,0,0,0.48)]'
          : 'border border-white/10 bg-transparent',
      )}
    >
      {/* Live Canvas Chrome Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex items-center gap-1" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-border" />
            <span className="h-2.5 w-2.5 rounded-full bg-border" />
            <span className="h-2.5 w-2.5 rounded-full bg-border" />
          </span>
          <span className="truncate border border-border bg-card px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
            {boardUrl.replace(/^https?:\/\//, '')}
          </span>
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.06em] text-lapis md:inline">
            Click any block to edit
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <div className="inline-flex border border-border bg-card p-0.5" role="group" aria-label="Preview viewport">
            <button
              type="button"
              aria-pressed={viewport === 'desktop'}
              onClick={() => setViewport('desktop')}
              title="Desktop preview"
              className={cn(
                'inline-flex h-6 items-center gap-1 px-2 font-mono text-[10px] font-medium transition-colors',
                viewport === 'desktop' ? 'bg-lapis text-[#FAF9F5]' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Monitor className="h-3 w-3" />
              <span className="hidden sm:inline">Desktop</span>
            </button>
            <button
              type="button"
              aria-pressed={viewport === 'mobile'}
              onClick={() => setViewport('mobile')}
              title="Mobile preview (390px)"
              className={cn(
                'inline-flex h-6 items-center gap-1 px-2 font-mono text-[10px] font-medium transition-colors',
                viewport === 'mobile' ? 'bg-lapis text-[#FAF9F5]' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Smartphone className="h-3 w-3" />
              <span className="hidden sm:inline">Mobile</span>
            </button>
          </div>

          <div className="inline-flex border border-border bg-card p-0.5" role="group" aria-label="Preview theme">
            <button
              type="button"
              aria-pressed={themeMode === 'light'}
              onClick={() => setThemeMode('light')}
              title="Light mode preview"
              className={cn(
                'inline-flex h-6 w-6 items-center justify-center transition-colors',
                themeMode === 'light' ? 'bg-lapis text-[#FAF9F5]' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Sun className="h-3 w-3" />
            </button>
            <button
              type="button"
              aria-pressed={themeMode === 'dark'}
              onClick={() => setThemeMode('dark')}
              title="Dark mode preview"
              className={cn(
                'inline-flex h-6 w-6 items-center justify-center transition-colors',
                themeMode === 'dark' ? 'bg-lapis text-[#FAF9F5]' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Moon className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Live Canvas Stage: Desktop fills 100% flush edge-to-edge; Mobile floats centered over dark page grid */}
      <div className={viewport === 'mobile' ? 'px-4 py-6 sm:px-8 sm:py-8' : 'p-0'}>
        <div
          className={cn(
            'mx-auto overflow-hidden transition-all duration-200',
            viewport === 'mobile'
              ? 'max-w-[404px] border-2 border-border shadow-[0_18px_48px_rgba(23,25,35,0.18)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.45)]'
              : 'w-full',
            isDarkPreview ? 'dark bg-[#242830] text-[#F5F4EE]' : 'bg-[#F7F6F2] text-[#18181B]',
          )}
        >
          {/* Slim Top Breadcrumb */}
          <div
            className={cn(
              'flex items-center justify-between border-b px-4 py-2 font-mono text-[10.5px]',
              isDarkPreview
                ? 'border-[#3B4250] bg-[#1F232B] text-[#A9B1C2]'
                : 'border-[#E2E1D9] bg-[#F2F1EC] text-[#5E5F59]',
            )}
          >
            <span className="truncate">
              &larr; All boards <span className="opacity-50">/</span>{' '}
              <span className="uppercase tracking-[0.06em]">{heroEyebrow}</span>
            </span>
            {websiteHost ? (
              <span className="inline-flex shrink-0 items-center gap-1">
                {websiteHost}
                <ExternalLink className="h-2.5 w-2.5" />
              </span>
            ) : null}
          </div>

          {/* CLICKABLE ZONE 1: COVER BANNER (with Notion-style vertical drag reposition) */}
          {hasCover ? (
            <div
              role="button"
              tabIndex={0}
              aria-label={repositioning ? 'Drag up or down to reposition cover artwork' : 'Edit cover banner'}
              onClick={() => {
                if (!repositioning) onSelectSection('cover')
              }}
              onKeyDown={(e) => {
                if (repositioning) {
                  if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    onRepositionCover?.(Math.max(0, currentCoverPosY - 5))
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    onRepositionCover?.(Math.min(100, currentCoverPosY + 5))
                  } else if (e.key === 'Escape' || e.key === 'Enter') {
                    e.preventDefault()
                    setRepositioning(false)
                  }
                  return
                }
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelectSection('cover')
                }
              }}
              onPointerDown={(e) => {
                if (!repositioning || !onRepositionCover) return
                if ((e.target as HTMLElement).closest('button')) return
                e.preventDefault()
                e.currentTarget.setPointerCapture(e.pointerId)
                dragStateRef.current = { startY: e.clientY, startPos: currentCoverPosY }
              }}
              onPointerMove={(e) => {
                if (!repositioning || !dragStateRef.current || !onRepositionCover) return
                const deltaY = e.clientY - dragStateRef.current.startY
                const nextPos = Math.max(0, Math.min(100, Math.round(dragStateRef.current.startPos - deltaY * 0.55)))
                onRepositionCover(nextPos)
              }}
              onPointerUp={(e) => {
                if (dragStateRef.current) {
                  dragStateRef.current = null
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId)
                  }
                }
              }}
              onPointerCancel={() => {
                dragStateRef.current = null
              }}
              className={cn(
                'relative z-10',
                zoneRing('cover'),
                repositioning && 'cursor-ns-resize touch-none select-none ring-2 ring-lapis ring-inset',
              )}
            >
              {!repositioning ? zoneBadge('cover', 'Cover artwork', ImageIcon) : null}
              <BoardCoverBanner
                branding={settings.branding}
                onMoveHeadline={repositioning ? undefined : onMoveHeadline}
              />

              {coverSupportsReposition && onRepositionCover ? (
                repositioning ? (
                  <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/15">
                    <div className="flex items-center gap-1.5 border border-white/25 bg-[#171B22]/88 px-2.5 py-1.5 font-mono text-[11px] font-medium text-[#FAF9F5] shadow-lg backdrop-blur-sm">
                      <MoveVertical className="h-3.5 w-3.5 text-[#7CA7F8]" />
                      <span>Drag up or down · {currentCoverPosY}%</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onRepositionCover(45)
                        }}
                        title="Reset position"
                        className="ml-1 inline-flex h-6 items-center gap-1 border border-white/20 bg-white/10 px-1.5 text-[10px] text-[#FAF9F5] transition-colors hover:bg-white/20"
                      >
                        <RotateCcw className="h-2.5 w-2.5" />
                        Reset
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setRepositioning(false)
                        }}
                        className="inline-flex h-6 items-center gap-1 bg-lapis px-2 text-[10px] font-semibold text-[#FAF9F5] transition-opacity hover:opacity-90"
                      >
                        <Check className="h-3 w-3" />
                        Done
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className={cn(
                      'pointer-events-none absolute z-30 flex transition-opacity',
                      settings.branding.coverText?.trim()
                        ? 'bottom-2.5 right-2.5'
                        : 'inset-0 items-center justify-center',
                      activeSection === 'cover' ? 'opacity-100' : 'opacity-0 group-hover/zone:opacity-100',
                    )}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onSelectSection('cover')
                        setRepositioning(true)
                      }}
                      className="pointer-events-auto inline-flex items-center gap-1.5 border border-white/25 bg-[#171B22]/82 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#FAF9F5] shadow-md backdrop-blur-sm transition-all hover:bg-[#171B22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lapis"
                    >
                      <MoveVertical className="h-3.5 w-3.5" />
                      Reposition
                    </button>
                  </div>
                )
              ) : null}
            </div>
          ) : (
            <button
              type="button"
              onClick={onQuickAddCover}
              className={cn(
                'flex w-full items-center justify-center gap-1.5 border-b border-dashed py-2 font-mono text-[10.5px] font-medium transition-colors',
                isDarkPreview
                  ? 'border-[#454D5E] bg-[#1F232B]/70 text-[#A9B1C2] hover:border-lapis hover:text-[#F5F4EE]'
                  : 'border-[#CFCDC1] bg-[#F4F3EC]/80 text-[#66665E] hover:border-lapis hover:text-lapis',
              )}
            >
              <Plus className="h-3 w-3" />
              Add Notion cover banner (Public Domain Art, Colors, or Emoji Pattern)
            </button>
          )}

          {/* CLICKABLE ZONE 2: BRAND & HERO */}
          <div
            role="button"
            tabIndex={0}
            aria-label="Edit brand and hero"
            onClick={() => onSelectSection('hero')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelectSection('hero')
              }
            }}
            className={cn(
              zoneRing('hero'),
              'relative z-20 border-b px-5 pb-5 pt-4 sm:px-6',
              isDarkPreview ? 'border-[#3B4250] bg-[#303540]' : 'border-[#E2E1D9] bg-[#FCFCFA]',
            )}
          >
            {zoneBadge('hero', 'Brand & Hero', Sparkles)}

            <div className={cn('flex flex-col gap-3', viewport === 'desktop' && 'sm:flex-row sm:items-end sm:justify-between')}>
              <div className="flex min-w-0 items-start gap-3.5">
                <BoardBrandMark
                  branding={settings.branding}
                  name={brandName}
                  size={viewport === 'mobile' ? 'md' : 'lg'}
                  className={hasCover ? 'relative z-30 -mt-10 sm:-mt-12' : 'relative z-30'}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-display text-2xl font-bold leading-tight tracking-[-0.03em] sm:text-[28px]">
                      {brandName}
                    </h2>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 border px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.06em]',
                        isDarkPreview
                          ? 'border-[#454D5E] bg-[#242830] text-[#B8C0D0]'
                          : 'border-[#DDDCD2] bg-[#F4F3EC] text-[#5C5C55]',
                      )}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-live" />
                      {settings.allow_submissions ? 'Open for ideas' : 'Roadmap'}
                    </span>
                  </div>
                  {showDistinctHeroTitle ? (
                    <p className="mt-1 text-sm font-semibold leading-snug">{heroTitle}</p>
                  ) : null}
                  <p
                    className={cn(
                      'mt-0.5 line-clamp-2 max-w-xl text-xs leading-5',
                      isDarkPreview ? 'text-[#B8C0D0]' : 'text-[#5C5C55]',
                    )}
                  >
                    {heroDescription}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                {settings.allow_submissions ? (
                  <span
                    className="inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold text-[#FAF9F5]"
                    style={{ backgroundColor: accentColor }}
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    Submit idea
                  </span>
                ) : null}
                <span
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 border px-2.5 text-xs font-medium',
                    isDarkPreview
                      ? 'border-[#454D5E] bg-[#242830] text-[#F5F4EE]'
                      : 'border-[#D6D4C9] bg-[#F4F3EC] text-[#18181B]',
                  )}
                >
                  <Mail className="h-3 w-3" />
                  Subscribe
                </span>
              </div>
            </div>

            <div
              className={cn(
                'mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2 font-mono text-[10.5px]',
                isDarkPreview ? 'border-[#3B4250] text-[#A9B1C2]' : 'border-[#E5E4DC] text-[#66665E]',
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  <strong className={isDarkPreview ? 'text-[#F5F4EE]' : 'text-[#18181B]'}>
                    {showEmptyPreview ? 0 : visibleSampleRequests.length}
                  </strong>{' '}
                  requests
                </span>
                <span>·</span>
                <span>
                  <strong className={isDarkPreview ? 'text-[#F5F4EE]' : 'text-[#18181B]'}>
                    {showEmptyPreview ? 0 : 75}
                  </strong>{' '}
                  votes
                </span>
                {categories.map((cat) => (
                  <span
                    key={cat}
                    className={cn(
                      'border px-1.5 py-0.5 text-[9.5px] uppercase',
                      isDarkPreview
                        ? 'border-[#454D5E] bg-[#242830]'
                        : 'border-[#DDDCD2] bg-[#F4F3EC]',
                    )}
                  >
                    {cat}
                  </span>
                ))}
              </div>
              {settings.branding.tagline && showDistinctHeroTitle ? (
                <span className="truncate opacity-80">{settings.branding.tagline}</span>
              ) : null}
            </div>
          </div>

          {/* Main Body Area */}
          <div className="space-y-3 p-3.5 sm:p-5">
            {/* CLICKABLE ZONE 3: PINNED ANNOUNCEMENTS */}
            {settings.announcements.length > 0 ? (
              <div
                role="button"
                tabIndex={0}
                aria-label="Edit announcements"
                onClick={() => onSelectSection('blocks')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelectSection('blocks')
                  }
                }}
                className={cn(
                  zoneRing('blocks'),
                  'border p-3.5',
                  isDarkPreview ? 'border-[#3B4250] bg-[#303540]' : 'border-[#E2E1D9] bg-[#FCFCFA]',
                )}
              >
                {zoneBadge('blocks', 'Announcements', Megaphone)}
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-lapis">
                  Pinned update
                </p>
                <p className="mt-1 text-xs font-semibold">
                  {settings.announcements[0].title || 'Untitled announcement'}
                </p>
                <p
                  className={cn(
                    'mt-0.5 line-clamp-2 text-xs',
                    isDarkPreview ? 'text-[#B8C0D0]' : 'text-[#5C5C55]',
                  )}
                >
                  {settings.announcements[0].body || 'Write a short update about what shipped recently.'}
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={onQuickAddAnnouncement}
                className={cn(
                  'flex w-full items-center justify-between gap-2 border border-dashed px-3 py-2 text-left font-mono text-[10.5px] transition-colors',
                  isDarkPreview
                    ? 'border-[#454D5E] bg-[#303540]/50 text-[#A9B1C2] hover:border-lapis hover:text-[#F5F4EE]'
                    : 'border-[#CFCDC1] bg-[#FAF9F5]/75 text-[#66665E] hover:border-lapis hover:text-lapis',
                )}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Megaphone className="h-3 w-3" />
                  Pin a product announcement above requests
                </span>
                <span className="inline-flex items-center gap-0.5 font-semibold">
                  <Plus className="h-3 w-3" /> Add
                </span>
              </button>
            )}

            {/* CLICKABLE ZONE 4: REQUEST FEED, TABS & EMPTY STATE */}
            <section
              aria-label="Request feed and page blocks preview"
              onClick={() => onSelectSection('blocks')}
              className={cn(zoneRing('blocks'), 'space-y-2.5 px-1.5 pb-1.5 pt-3')}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectSection('blocks')
                }}
                className={cn(
                  'absolute -top-2.5 right-2 z-20 inline-flex items-center gap-1 border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em] transition-opacity focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lapis',
                  activeSection === 'blocks'
                    ? 'border-lapis bg-lapis text-[#FAF9F5] opacity-100'
                    : 'border-border bg-card/95 text-foreground opacity-0 shadow-sm group-hover/zone:opacity-100',
                )}
              >
                <Layers className="h-2.5 w-2.5" />
                Feed &amp; Blocks
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-1.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setPreviewTab('requests')
                    }}
                    className={cn(
                      'border-b-2 px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em]',
                      previewTab === 'requests'
                        ? 'border-lapis text-current'
                        : 'border-transparent opacity-60 hover:opacity-100',
                    )}
                  >
                    Ideas &amp; Bugs ({showEmptyPreview ? 0 : visibleSampleRequests.length})
                  </button>
                  {showChangelog ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setPreviewTab('changelog')
                      }}
                      className={cn(
                        'border-b-2 px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em]',
                        previewTab === 'changelog'
                          ? 'border-lapis text-current'
                          : 'border-transparent opacity-60 hover:opacity-100',
                      )}
                    >
                      Changelog (2)
                    </button>
                  ) : null}
                </div>
                {previewTab === 'requests' ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setShowEmptyPreview((v) => !v)
                    }}
                    className="font-mono text-[10px] text-lapis hover:underline"
                  >
                    {showEmptyPreview ? 'Show sample cards' : 'Preview empty state'}
                  </button>
                ) : null}
              </div>

              {previewTab === 'changelog' && showChangelog ? (
                <div
                  className={cn(
                    'border p-3.5',
                    isDarkPreview ? 'border-[#3B4250] bg-[#303540]' : 'border-[#DDDCD2] bg-[#FAF9F5]',
                  )}
                >
                  <span className="inline-flex border border-live/40 bg-live/15 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase text-emerald-700 dark:text-live">
                    v2.4 · Shipped
                  </span>
                  <p className="mt-1.5 font-display text-sm font-bold">
                    Published release notes sync here automatically
                  </p>
                  <p className={cn('mt-1 text-xs leading-5', isDarkPreview ? 'text-[#B8C0D0]' : 'text-[#5C5C55]')}>
                    Every What&apos;s New note you publish in Updates appears cleanly in this tab.
                  </p>
                </div>
              ) : (
                <>
                  {/* Compact Filter Strip */}
                  <div
                    className={cn(
                      'flex flex-wrap items-center justify-between gap-2 border p-2',
                      isDarkPreview ? 'border-[#3B4250] bg-[#303540]' : 'border-[#DDDCD2] bg-[#FAF9F5]',
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className="px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#FAF9F5]"
                        style={{ backgroundColor: accentColor }}
                      >
                        All
                      </span>
                      {(settings.show_types.length > 0 ? settings.show_types : ['idea', 'bug']).map((type) => (
                        <span
                          key={type}
                          className={cn(
                            'border px-2 py-0.5 font-mono text-[10px] uppercase',
                            isDarkPreview
                              ? 'border-[#454D5E] bg-[#242830] text-[#B8C0D0]'
                              : 'border-[#DDDCD2] bg-[#F4F3EC] text-[#5C5C55]',
                          )}
                        >
                          {TYPE_LABELS[type] || type}
                        </span>
                      ))}
                    </div>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px]',
                        isDarkPreview
                          ? 'border-[#454D5E] bg-[#242830] text-[#A9B1C2]'
                          : 'border-[#DDDCD2] bg-[#F4F3EC] text-[#66665E]',
                      )}
                    >
                      <Search className="h-2.5 w-2.5" />
                      Search...
                    </span>
                  </div>

                  {showEmptyPreview ? (
                    <div
                      className={cn(
                        'border px-4 py-7 text-center',
                        isDarkPreview ? 'border-[#3B4250] bg-[#303540]' : 'border-[#DDDCD2] bg-[#FAF9F5]',
                      )}
                    >
                      <p className="text-sm font-semibold">
                        {settings.branding.emptyStateTitle || 'No requests yet'}
                      </p>
                      <p className={cn('mx-auto mt-1 max-w-sm text-xs', isDarkPreview ? 'text-[#B8C0D0]' : 'text-[#5C5C55]')}>
                        {settings.branding.emptyStateDescription || 'Be the first to share an idea or bug.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {(visibleSampleRequests.length > 0 ? visibleSampleRequests : SAMPLE_REQUESTS.slice(0, 2)).map(
                        (item, idx) => (
                          <div
                            key={item.id}
                            className={cn(
                              'flex items-start gap-3 border',
                              density === 'comfortable' ? 'p-4' : 'px-3.5 py-3',
                              isDarkPreview ? 'border-[#3B4250] bg-[#303540]' : 'border-[#E2E1D9] bg-[#FCFCFA]',
                            )}
                          >
                            <div
                              className={cn(
                                'flex h-11 w-11 shrink-0 flex-col items-center justify-center border font-mono text-xs font-bold',
                                idx === 0
                                  ? 'text-[#FAF9F5]'
                                  : isDarkPreview
                                    ? 'border-[#454D5E] bg-[#242830]'
                                    : 'border-[#E2E1D9] bg-[#F2F1EC]',
                              )}
                              style={idx === 0 ? { backgroundColor: accentColor, borderColor: accentColor } : undefined}
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                              <span className="leading-none">{item.votes}</span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-start justify-between gap-1.5">
                                <p className="text-[13.5px] font-semibold leading-snug">{item.title}</p>
                                <span
                                  className={cn(
                                    'inline-flex shrink-0 border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase',
                                    item.statusTone,
                                  )}
                                >
                                  {item.statusLabel}
                                </span>
                              </div>
                              <p
                                className={cn(
                                  'mt-0.5 line-clamp-1 text-xs',
                                  isDarkPreview ? 'text-[#B8C0D0]' : 'text-[#5C5C55]',
                                )}
                              >
                                {item.preview}
                              </p>
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  )}
                </>
              )}
            </section>

            {/* CLICKABLE ZONE 5: FOOTER & ACCESS */}
            <div
              role="button"
              tabIndex={0}
              aria-label="Edit visibility and safety"
              onClick={() => onSelectSection('access')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelectSection('access')
                }
              }}
              className={cn(
                zoneRing('access'),
                'flex flex-wrap items-center justify-between gap-2 border px-3.5 py-2.5 text-[11px]',
                isDarkPreview
                  ? 'border-[#3B4250] bg-[#303540] text-[#A9B1C2]'
                  : 'border-[#DDDCD2] bg-[#FAF9F5] text-[#66665E]',
              )}
            >
              {zoneBadge('access', 'Access & Footer', ShieldCheck)}
              <span className="inline-flex items-center gap-1.5">
                <span>Powered by</span>
                <BrandWordmark markClassName="h-3.5 w-3.5" dotClassName="text-current" />
              </span>
              <span className="font-mono text-[10px] uppercase">
                {settings.enabled
                  ? settings.branding.visibility === 'public' && settings.branding.directoryOptIn !== false
                    ? 'Published · Listed'
                    : 'Published · Unlisted'
                  : 'Draft · Not public yet'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
