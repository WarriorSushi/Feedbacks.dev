export type BoardVisibility = 'public' | 'unlisted' | 'private'
export type BoardCoverType = 'none' | 'preset' | 'emoji' | 'solid' | 'image'
export type BoardCardDensity = 'compact' | 'comfortable'

export interface BoardCoverPresetDefinition {
  id: string
  label: string
  category: 'Public Domain Art' | 'Notion Colors & Gradients' | 'Emoji Patterns'
  kind: 'art' | 'color' | 'emoji'
  accent: string
  previewBg: string
  emoji?: string
  description: string
}

export const DEFAULT_BOARD_COVER_PRESET = 'art-great-wave'

export const BOARD_COVER_PRESETS: readonly BoardCoverPresetDefinition[] = [
  // Public Domain Art (Notion museum-collection inspired)
  { id: 'art-great-wave', label: 'Great Wave Woodblock', category: 'Public Domain Art', kind: 'art', accent: '#264653', previewBg: '#EAE4D3', description: 'Edo woodblock wave crest study on warm cotton stock.' },
  { id: 'art-bauhaus', label: 'Bauhaus Composition 1923', category: 'Public Domain Art', kind: 'art', accent: '#D64550', previewBg: '#F2EFE6', description: 'Modernist primary geometry on archival cotton paper.' },
  { id: 'art-starry-nocturne', label: 'Nocturne Sky Study', category: 'Public Domain Art', kind: 'art', accent: '#346BCB', previewBg: '#1D2538', description: 'Post-impressionist indigo and ochre night currents.' },
  { id: 'art-botanical', label: 'Botanical Plate 1890', category: 'Public Domain Art', kind: 'art', accent: '#2D6A4F', previewBg: '#F0EDE2', description: '19th-century natural history lithograph engraving.' },
  { id: 'art-sunlit-horizon', label: 'Archival Sunlit Horizon', category: 'Public Domain Art', kind: 'art', accent: '#C87D55', previewBg: '#F4EAE0', description: 'Warm impressionist coastal wash and golden sun.' },
  { id: 'art-monet-lilies', label: 'Water Garden Impression', category: 'Public Domain Art', kind: 'art', accent: '#4A7C7E', previewBg: '#E6EFEA', description: 'Soft sage, lavender, and water-lily pond brushwork.' },

  // Notion Colors & Gradients
  { id: 'color-ivory', label: 'Warm Paper Ivory', category: 'Notion Colors & Gradients', kind: 'color', accent: '#346BCB', previewBg: '#E6E4DA', description: 'Quiet archival paper header with subtle dot framing.' },
  { id: 'color-lapis', label: 'Lapis Studio Blue', category: 'Notion Colors & Gradients', kind: 'color', accent: '#346BCB', previewBg: '#346BCB', description: 'Signature Lapis Blue editorial banner.' },
  { id: 'color-flamingo', label: 'Flamingo Rose', category: 'Notion Colors & Gradients', kind: 'color', accent: '#D94D73', previewBg: '#F386A1', description: 'Warm Flamingo Pink studio wash.' },
  { id: 'color-graphite', label: 'Airy Graphite Slate', category: 'Notion Colors & Gradients', kind: 'color', accent: '#3B76E1', previewBg: '#242830', description: 'Calm dark-slate canvas with crisp readability.' },
  { id: 'color-emerald', label: 'Deep Pine Emerald', category: 'Notion Colors & Gradients', kind: 'color', accent: '#0F766E', previewBg: '#134E4A', description: 'Rich pine-teal surface for active roadmaps.' },
  { id: 'color-amber', label: 'Terracotta Ochre', category: 'Notion Colors & Gradients', kind: 'color', accent: '#B45309', previewBg: '#92400E', description: 'Warm earth-ochre wash for craft-focused brands.' },
  { id: 'color-dusk-gradient', label: 'Soft Dusk Gradient', category: 'Notion Colors & Gradients', kind: 'color', accent: '#C97D95', previewBg: 'linear-gradient(125deg, #2D3B5E 0%, #584B7A 55%, #C97D95 100%)', description: 'Smooth indigo-to-rose twilight gradient.' },
  { id: 'color-apricot-gradient', label: 'Warm Apricot Wash', category: 'Notion Colors & Gradients', kind: 'color', accent: '#D97757', previewBg: 'linear-gradient(125deg, #F5E6D3 0%, #F2C6B6 52%, #E8A5B8 100%)', description: 'Soft sunlit peach and blush editorial gradient.' },

  // Notion-Style Repeating Emoji Patterns
  { id: 'emoji-rocket', label: 'Launch Rockets', category: 'Emoji Patterns', kind: 'emoji', accent: '#346BCB', previewBg: '#EAF0FA', emoji: '🚀', description: 'Playful tiled rocket pattern on soft sky paper.' },
  { id: 'emoji-sparkles', label: 'Sparkles & Magic', category: 'Emoji Patterns', kind: 'emoji', accent: '#7C3AED', previewBg: '#F1EEF9', emoji: '✨', description: 'Clean repeating sparkle motif on soft lilac paper.' },
  { id: 'emoji-ideas', label: 'Bright Ideas', category: 'Emoji Patterns', kind: 'emoji', accent: '#D97706', previewBg: '#F6F1DF', emoji: '💡', description: 'Warm buttercream wallpaper tiled with lightbulbs.' },
  { id: 'emoji-hearts', label: 'Community Love', category: 'Emoji Patterns', kind: 'emoji', accent: '#D94D73', previewBg: '#F9ECF0', emoji: '🩷', description: 'Blush paper wallpaper for community-first teams.' },
  { id: 'emoji-sprout', label: 'Growth & Garden', category: 'Emoji Patterns', kind: 'emoji', accent: '#059669', previewBg: '#E8F3EC', emoji: '🌿', description: 'Botanical sage tint with tiled leaf marks.' },
  { id: 'emoji-fire', label: 'Shipping Velocity', category: 'Emoji Patterns', kind: 'emoji', accent: '#EA580C', previewBg: '#F9ECE6', emoji: '🔥', description: 'Warm cream canvas celebrating fast shipping.' },
]

export const BOARD_SETTINGS_FULL_COLUMNS =
  'id, project_id, enabled, slug, title, description, display_name, show_types, allow_submissions, require_email_to_vote, custom_css, branding, visibility, directory_opt_in, accent_color, logo_emoji, hero_eyebrow, hero_title, hero_description, tagline, website_url, categories, empty_state_title, empty_state_description, created_at, updated_at'

export const BOARD_ACCESS_COLUMNS =
  'id, project_id, slug, title, display_name, enabled, allow_submissions, show_types, visibility, branding'

export interface BoardAnnouncement {
  id: string
  title: string
  body: string
  publishedAt: string
  href?: string
}

export interface BoardBranding {
  displayName?: string
  accentColor?: string
  logoEmoji?: string
  logoUrl?: string
  coverType?: BoardCoverType
  coverPreset?: string
  coverEmoji?: string
  coverColor?: string
  coverText?: string
  coverImageUrl?: string
  cardDensity?: BoardCardDensity
  showChangelogTab?: boolean
  hidePoweredBy?: boolean
  heroEyebrow?: string
  heroTitle?: string
  heroDescription?: string
  tagline?: string
  websiteUrl?: string
  categories?: string[]
  visibility?: BoardVisibility
  directoryOptIn?: boolean
  emptyStateTitle?: string
  emptyStateDescription?: string
  announcements?: BoardAnnouncement[]
}

export interface BoardBrandingColumns {
  display_name: string | null
  visibility: BoardVisibility
  directory_opt_in: boolean
  accent_color: string | null
  logo_emoji: string | null
  hero_eyebrow: string | null
  hero_title: string | null
  hero_description: string | null
  tagline: string | null
  website_url: string | null
  categories: string[]
  empty_state_title: string | null
  empty_state_description: string | null
}

type BoardBrandingInput = Partial<Record<keyof BoardBranding, unknown>>

type BoardBrandingSource = {
  branding?: Record<string, unknown> | null
  display_name?: unknown
  displayName?: unknown
  visibility?: unknown
  directory_opt_in?: unknown
  accent_color?: unknown
  logo_emoji?: unknown
  hero_eyebrow?: unknown
  hero_title?: unknown
  hero_description?: unknown
  tagline?: unknown
  website_url?: unknown
  categories?: unknown
  empty_state_title?: unknown
  empty_state_description?: unknown
  accentColor?: unknown
  logoEmoji?: unknown
  heroEyebrow?: unknown
  heroTitle?: unknown
  heroDescription?: unknown
  websiteUrl?: unknown
  directoryOptIn?: unknown
  emptyStateTitle?: unknown
  emptyStateDescription?: unknown
  announcements?: unknown
}

const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  return value as Record<string, unknown>
}

function sanitizeString(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  return trimmed.slice(0, maxLength)
}

function sanitizeUrl(value: unknown): string | undefined {
  const trimmed = sanitizeString(value, 500)
  if (!trimmed) return undefined

  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined
    return parsed.toString()
  } catch {
    return undefined
  }
}

function sanitizeColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return HEX_COLOR_RE.test(trimmed) ? trimmed : undefined
}

function sanitizeCategories(value: unknown): string[] | undefined {
  return normalizeBoardCategories(value)
}

function sanitizeVisibility(value: unknown): BoardVisibility | undefined {
  return value === 'public' || value === 'unlisted' || value === 'private'
    ? value
    : undefined
}

function sanitizeHttpsAssetUrl(value: unknown): string | undefined {
  const trimmed = sanitizeString(value, 500)
  if (!trimmed) return undefined
  try {
    const parsed = new URL(trimmed)
    if (parsed.username || parsed.password) return undefined
    const isLocal = parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    if (parsed.protocol !== 'https:' && !isLocal) return undefined
    return parsed.toString()
  } catch {
    return undefined
  }
}

function sanitizeCoverType(value: unknown): BoardCoverType | undefined {
  if (value === 'ascii') return 'preset'
  return value === 'none' || value === 'preset' || value === 'emoji' || value === 'solid' || value === 'image'
    ? value
    : undefined
}

function sanitizeCoverPreset(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (trimmed.startsWith('solid-')) {
    const mapped = `color-${trimmed.slice(6)}`
    if (BOARD_COVER_PRESETS.some((p) => p.id === mapped)) return mapped
  }
  if (trimmed.startsWith('ascii-')) return DEFAULT_BOARD_COVER_PRESET
  return BOARD_COVER_PRESETS.some((p) => p.id === trimmed) ? trimmed : undefined
}

function sanitizeCardDensity(value: unknown): BoardCardDensity | undefined {
  return value === 'compact' || value === 'comfortable' ? value : undefined
}

function sanitizeBoardAnnouncement(
  input: Record<string, unknown>,
  index: number,
): BoardAnnouncement | null {
  const title = sanitizeString(input.title, 120)
  const body = sanitizeString(input.body, 600)
  const publishedAt = sanitizeString(
    input.publishedAt ?? input.published_at ?? input.date,
    40,
  )

  if (!title || !body || !publishedAt) return null

  return {
    id: sanitizeString(input.id, 120) || `announcement-${index + 1}`,
    title,
    body,
    publishedAt,
    ...(sanitizeUrl(input.href) ? { href: sanitizeUrl(input.href) } : {}),
  }
}

function sanitizeAnnouncements(value: unknown): BoardAnnouncement[] | undefined {
  if (!Array.isArray(value)) return undefined

  const announcements = value
    .map((entry, index) => sanitizeBoardAnnouncement(asRecord(entry) || {}, index))
    .filter((entry): entry is BoardAnnouncement => Boolean(entry))

  return announcements.length > 0 ? announcements : undefined
}

function parseLegacyBranding(input: Record<string, unknown> | undefined): BoardBranding {
  if (!input) return {}

  return {
    displayName: sanitizeString(input.displayName ?? input.display_name, 60),
    accentColor: sanitizeColor(input.accentColor ?? input.accent_color),
    logoEmoji: sanitizeString(input.logoEmoji ?? input.logo_emoji, 32),
    logoUrl: sanitizeHttpsAssetUrl(input.logoUrl ?? input.logo_url),
    coverType: sanitizeCoverType(input.coverType ?? input.cover_type),
    coverPreset: sanitizeCoverPreset(input.coverPreset ?? input.cover_preset),
    coverEmoji: sanitizeString(input.coverEmoji ?? input.cover_emoji, 16),
    coverColor: sanitizeColor(input.coverColor ?? input.cover_color),
    coverText: sanitizeString(input.coverText ?? input.cover_text, 90),
    coverImageUrl: sanitizeHttpsAssetUrl(input.coverImageUrl ?? input.cover_image_url),
    cardDensity: sanitizeCardDensity(input.cardDensity ?? input.card_density),
    showChangelogTab: typeof input.showChangelogTab === 'boolean' ? input.showChangelogTab : undefined,
    hidePoweredBy: typeof input.hidePoweredBy === 'boolean' ? input.hidePoweredBy : undefined,
    heroEyebrow: sanitizeString(input.heroEyebrow ?? input.hero_eyebrow, 80),
    heroTitle: sanitizeString(input.heroTitle ?? input.hero_title, 120),
    heroDescription: sanitizeString(input.heroDescription ?? input.hero_description, 280),
    tagline: sanitizeString(input.tagline, 120),
    websiteUrl: sanitizeUrl(input.websiteUrl ?? input.website_url),
    categories: sanitizeCategories(input.categories),
    visibility: sanitizeVisibility(input.visibility) || 'public',
    directoryOptIn: typeof input.directoryOptIn === 'boolean'
      ? input.directoryOptIn
      : typeof input.directory_opt_in === 'boolean'
        ? input.directory_opt_in
        : true,
    emptyStateTitle: sanitizeString(input.emptyStateTitle ?? input.empty_state_title, 120),
    emptyStateDescription: sanitizeString(input.emptyStateDescription ?? input.emptyStateDescription, 220),
    announcements: sanitizeAnnouncements(input.announcements),
  }
}

export function sanitizeBoardBranding(input: BoardBrandingInput | null | undefined): BoardBranding {
  if (!input) {
    return {
      visibility: 'public',
      directoryOptIn: true,
    }
  }

  return {
    displayName: sanitizeString(input.displayName, 60),
    accentColor: sanitizeColor(input.accentColor),
    logoEmoji: sanitizeString(input.logoEmoji, 32),
    logoUrl: sanitizeHttpsAssetUrl(input.logoUrl),
    coverType: sanitizeCoverType(input.coverType),
    coverPreset: sanitizeCoverPreset(input.coverPreset),
    coverEmoji: sanitizeString(input.coverEmoji, 16),
    coverColor: sanitizeColor(input.coverColor),
    coverText: sanitizeString(input.coverText, 90),
    coverImageUrl: sanitizeHttpsAssetUrl(input.coverImageUrl),
    cardDensity: sanitizeCardDensity(input.cardDensity),
    showChangelogTab: typeof input.showChangelogTab === 'boolean' ? input.showChangelogTab : undefined,
    hidePoweredBy: input.hidePoweredBy === true ? true : undefined,
    heroEyebrow: sanitizeString(input.heroEyebrow, 80),
    heroTitle: sanitizeString(input.heroTitle, 120),
    heroDescription: sanitizeString(input.heroDescription, 280),
    tagline: sanitizeString(input.tagline, 120),
    websiteUrl: sanitizeUrl(input.websiteUrl),
    categories: sanitizeCategories(input.categories),
    visibility: sanitizeVisibility(input.visibility) || 'public',
    directoryOptIn: input.directoryOptIn === false ? false : true,
    emptyStateTitle: sanitizeString(input.emptyStateTitle, 120),
    emptyStateDescription: sanitizeString(input.emptyStateDescription, 220),
    announcements: sanitizeAnnouncements(input.announcements),
  }
}

export function sanitizeBoardAnnouncements(input: unknown): BoardAnnouncement[] {
  return sanitizeAnnouncements(input) || []
}

export function parseBoardBranding(
  input: BoardBrandingSource | Record<string, unknown> | null | undefined,
): BoardBranding {
  const record = asRecord(input)
  if (!record) {
    return {
      visibility: 'public',
      directoryOptIn: true,
    }
  }

  const legacy = parseLegacyBranding(
    record.branding && typeof record.branding === 'object'
      ? (record.branding as Record<string, unknown>)
      : record,
  )

  return sanitizeBoardBranding({
    displayName: record.display_name ?? record.displayName ?? legacy.displayName,
    accentColor: record.accent_color ?? record.accentColor ?? legacy.accentColor,
    logoEmoji: record.logo_emoji ?? record.logoEmoji ?? legacy.logoEmoji,
    logoUrl: (record as Record<string, unknown>).logoUrl ?? legacy.logoUrl,
    coverType: (record as Record<string, unknown>).coverType ?? legacy.coverType,
    coverPreset: (record as Record<string, unknown>).coverPreset ?? legacy.coverPreset,
    coverEmoji: (record as Record<string, unknown>).coverEmoji ?? legacy.coverEmoji,
    coverColor: (record as Record<string, unknown>).coverColor ?? legacy.coverColor,
    coverText: (record as Record<string, unknown>).coverText ?? legacy.coverText,
    coverImageUrl: (record as Record<string, unknown>).coverImageUrl ?? legacy.coverImageUrl,
    cardDensity: (record as Record<string, unknown>).cardDensity ?? legacy.cardDensity,
    showChangelogTab: (record as Record<string, unknown>).showChangelogTab ?? legacy.showChangelogTab,
    hidePoweredBy: (record as Record<string, unknown>).hidePoweredBy ?? legacy.hidePoweredBy,
    heroEyebrow: record.hero_eyebrow ?? record.heroEyebrow ?? legacy.heroEyebrow,
    heroTitle: record.hero_title ?? record.heroTitle ?? legacy.heroTitle,
    heroDescription: record.hero_description ?? record.heroDescription ?? legacy.heroDescription,
    tagline: record.tagline ?? legacy.tagline,
    websiteUrl: record.website_url ?? record.websiteUrl ?? legacy.websiteUrl,
    categories: record.categories ?? legacy.categories,
    visibility: record.visibility ?? legacy.visibility,
    directoryOptIn: record.directory_opt_in ?? record.directoryOptIn ?? legacy.directoryOptIn,
    emptyStateTitle: record.empty_state_title ?? record.emptyStateTitle ?? legacy.emptyStateTitle,
    emptyStateDescription: record.empty_state_description ?? record.emptyStateDescription ?? legacy.emptyStateDescription,
    announcements: record.announcements ?? legacy.announcements,
  })
}

export function boardBrandingToColumns(
  branding: BoardBrandingInput | null | undefined,
): BoardBrandingColumns {
  const sanitized = sanitizeBoardBranding(branding)

  return {
    display_name: sanitized.displayName || null,
    visibility: sanitized.visibility || 'public',
    directory_opt_in: sanitized.directoryOptIn !== false,
    accent_color: sanitized.accentColor || null,
    logo_emoji: sanitized.logoEmoji || null,
    hero_eyebrow: sanitized.heroEyebrow || null,
    hero_title: sanitized.heroTitle || null,
    hero_description: sanitized.heroDescription || null,
    tagline: sanitized.tagline || null,
    website_url: sanitized.websiteUrl || null,
    categories: sanitized.categories || [],
    empty_state_title: sanitized.emptyStateTitle || null,
    empty_state_description: sanitized.emptyStateDescription || null,
  }
}

export function serializeBoardBranding(
  branding: BoardBrandingInput | null | undefined,
): Record<string, unknown> {
  const sanitized = sanitizeBoardBranding(branding)
  const next: Record<string, unknown> = {}

  if (sanitized.displayName) next.displayName = sanitized.displayName
  if (sanitized.accentColor) next.accentColor = sanitized.accentColor
  if (sanitized.logoEmoji) next.logoEmoji = sanitized.logoEmoji
  if (sanitized.logoUrl) next.logoUrl = sanitized.logoUrl
  if (sanitized.coverType) next.coverType = sanitized.coverType
  if (sanitized.coverPreset) next.coverPreset = sanitized.coverPreset
  if (sanitized.coverEmoji) next.coverEmoji = sanitized.coverEmoji
  if (sanitized.coverColor) next.coverColor = sanitized.coverColor
  if (sanitized.coverText) next.coverText = sanitized.coverText
  if (sanitized.coverImageUrl) next.coverImageUrl = sanitized.coverImageUrl
  if (sanitized.cardDensity) next.cardDensity = sanitized.cardDensity
  if (typeof sanitized.showChangelogTab === 'boolean') next.showChangelogTab = sanitized.showChangelogTab
  if (sanitized.hidePoweredBy) next.hidePoweredBy = true
  if (sanitized.heroEyebrow) next.heroEyebrow = sanitized.heroEyebrow
  if (sanitized.heroTitle) next.heroTitle = sanitized.heroTitle
  if (sanitized.heroDescription) next.heroDescription = sanitized.heroDescription
  if (sanitized.tagline) next.tagline = sanitized.tagline
  if (sanitized.websiteUrl) next.websiteUrl = sanitized.websiteUrl
  if (sanitized.categories?.length) next.categories = sanitized.categories
  if (sanitized.visibility) next.visibility = sanitized.visibility
  if (sanitized.directoryOptIn === false) next.directoryOptIn = false
  if (sanitized.emptyStateTitle) next.emptyStateTitle = sanitized.emptyStateTitle
  if (sanitized.emptyStateDescription) next.emptyStateDescription = sanitized.emptyStateDescription
  if (sanitized.announcements?.length) {
    next.announcements = sanitized.announcements.map((announcement) => ({
      id: announcement.id,
      title: announcement.title,
      body: announcement.body,
      publishedAt: announcement.publishedAt,
      ...(announcement.href ? { href: announcement.href } : {}),
    }))
  }

  return next
}

export function normalizeBoardAnnouncementId(id: string | undefined): string | undefined {
  return id && UUID_RE.test(id) ? id : undefined
}

export function getBoardVisibility(
  input: BoardBrandingSource | Record<string, unknown> | null | undefined,
): BoardVisibility {
  return parseBoardBranding(input).visibility || 'public'
}

export function isBoardPubliclyAccessible(
  input: BoardBrandingSource | Record<string, unknown> | null | undefined,
): boolean {
  return getBoardVisibility(input) !== 'private'
}

export function isBoardListedInDirectory(
  input: BoardBrandingSource | Record<string, unknown> | null | undefined,
): boolean {
  const branding = parseBoardBranding(input)
  return (branding.visibility || 'public') === 'public' && branding.directoryOptIn !== false
}
import { normalizeBoardCategories } from './board-categories'
