export type BoardVisibility = 'public' | 'unlisted' | 'private'
export type BoardCoverType = 'none' | 'preset' | 'emoji' | 'solid' | 'image'
export type BoardCardDensity = 'compact' | 'comfortable'

export interface BoardCoverPresetDefinition {
  id: string
  label: string
  artist?: string
  category: 'Public Domain Art' | 'Notion Colors & Gradients' | 'Emoji Patterns'
  kind: 'art' | 'color' | 'emoji'
  accent: string
  previewBg: string
  imageSrc?: string
  mobileImageSrc?: string
  objectPosition?: string
  emoji?: string
  description: string
}

export const DEFAULT_BOARD_COVER_PRESET = 'art-thames-pastel'

const LEGACY_ART_PRESET_MAP: Record<string, string> = {
  'art-great-wave': 'art-thames-pastel',
  'art-bauhaus': 'art-waterloo-blush',
  'art-starry-nocturne': 'art-midnight-fjord',
  'art-botanical': 'art-orchid-hummingbirds',
  'art-sunlit-horizon': 'art-castle-gondolfo',
  'art-monet-lilies': 'art-venice-twilight',
  'art-school-of-athens': 'art-waterloo-blush',
}

export const BOARD_COVER_PRESETS: readonly BoardCoverPresetDefinition[] = [
  // Curated Public Domain Art (30 human-free works: atmospheric impressionism & color fields first, then landscapes)
  { id: 'art-thames-pastel', label: 'Charing Cross Mist', artist: 'Claude Monet', category: 'Public Domain Art', kind: 'art', accent: '#3B7E82', previewBg: '#A4C3C4', imageSrc: '/board-covers/thames-pastel.webp', mobileImageSrc: '/board-covers/thames-pastel-sm.webp', objectPosition: '50% 50%', description: 'Serene sage and pastel cyan brushwork over misty water.' },
  { id: 'art-waterloo-blush', label: 'Waterloo Pastel Dusk', artist: 'Claude Monet', category: 'Public Domain Art', kind: 'art', accent: '#8B79A6', previewBg: '#C8C5D6', imageSrc: '/board-covers/waterloo-blush.webp', mobileImageSrc: '/board-covers/waterloo-blush-sm.webp', objectPosition: '50% 48%', description: 'Ethereal blush pink, lilac, and aqua impressionist haze.' },
  { id: 'art-venice-twilight', label: 'Venice Reflections', artist: 'Claude Monet', category: 'Public Domain Art', kind: 'art', accent: '#2E7D87', previewBg: '#5A7B8E', imageSrc: '/board-covers/venice-twilight.webp', mobileImageSrc: '/board-covers/venice-twilight-sm.webp', objectPosition: '50% 52%', description: 'Shimmering turquoise, emerald, and violet twilight impasto.' },
  { id: 'art-waterloo-mist', label: 'Waterloo Indigo Fog', artist: 'Claude Monet', category: 'Public Domain Art', kind: 'art', accent: '#4F5D8C', previewBg: '#9CA6B8', imageSrc: '/board-covers/waterloo-mist.webp', mobileImageSrc: '/board-covers/waterloo-mist-sm.webp', objectPosition: '50% 48%', description: 'Dreamy violet-blue mist drifting across calm river arches.' },
  { id: 'art-midnight-fjord', label: 'Midnight Fjord', artist: 'Edvard Munch', category: 'Public Domain Art', kind: 'art', accent: '#2E5B9A', previewBg: '#27446E', imageSrc: '/board-covers/midnight-fjord.webp', mobileImageSrc: '/board-covers/midnight-fjord-sm.webp', objectPosition: '50% 42%', description: 'Electric cobalt, turquoise sky, and deep nocturnal reflections.' },
  { id: 'art-turner-sea-mist', label: 'Golden Sea Mist', artist: 'J.M.W. Turner', category: 'Public Domain Art', kind: 'art', accent: '#B8894A', previewBg: '#D8CDB4', imageSrc: '/board-covers/turner-sea-mist.webp', mobileImageSrc: '/board-covers/turner-sea-mist-sm.webp', objectPosition: '50% 48%', description: 'Swirling ochre, cream, and misty cerulean ocean brushwork.' },
  { id: 'art-seine-meadow', label: 'Meadow by the Seine', artist: 'Claude Monet', category: 'Public Domain Art', kind: 'art', accent: '#4A7C59', previewBg: '#9EB7BD', imageSrc: '/board-covers/seine-meadow.webp', mobileImageSrc: '/board-covers/seine-meadow-sm.webp', objectPosition: '50% 46%', description: 'Impressionist wildflowers, cobalt river ripples, and poplars.' },
  { id: 'art-turner-silver-glow', label: 'Silver Harbor Light', artist: 'J.M.W. Turner', category: 'Public Domain Art', kind: 'art', accent: '#8A7B5E', previewBg: '#C8C5B8', imageSrc: '/board-covers/turner-silver-glow.webp', mobileImageSrc: '/board-covers/turner-silver-glow-sm.webp', objectPosition: '50% 44%', description: 'Radiant pearl and golden light dissolving across harbor mist.' },

  // Pure Painterly Color-Field & Brushstroke Studies (Zero subjects, pure color & oil texture)
  { id: 'art-monet-emerald-water', label: 'Emerald Water Study', artist: 'Claude Monet (Detail)', category: 'Public Domain Art', kind: 'art', accent: '#2A7B7B', previewBg: '#4C7E84', imageSrc: '/board-covers/monet-emerald-water.webp', mobileImageSrc: '/board-covers/monet-emerald-water-sm.webp', objectPosition: '50% 50%', description: 'Pure abstract teal, aquamarine, and cobalt oil brushwork.' },
  { id: 'art-turner-golden-sky', label: 'Golden Cloud Wash', artist: 'J.M.W. Turner (Detail)', category: 'Public Domain Art', kind: 'art', accent: '#B89558', previewBg: '#DFD4B8', imageSrc: '/board-covers/turner-golden-sky.webp', mobileImageSrc: '/board-covers/turner-golden-sky-sm.webp', objectPosition: '50% 50%', description: 'Luminous pale gold, warm parchment, and sky-blue cloud study.' },
  { id: 'art-munch-aurora-sky', label: 'Cobalt Night Sky', artist: 'Edvard Munch (Detail)', category: 'Public Domain Art', kind: 'art', accent: '#2D6B8E', previewBg: '#2B5B78', imageSrc: '/board-covers/munch-aurora-sky.webp', mobileImageSrc: '/board-covers/munch-aurora-sky-sm.webp', objectPosition: '50% 50%', description: 'Expressive teal, ultramarine, and starlight oil color field.' },
  { id: 'art-monet-wildflowers', label: 'Wildflower Brushwork', artist: 'Claude Monet (Detail)', category: 'Public Domain Art', kind: 'art', accent: '#5A8054', previewBg: '#8CA48A', imageSrc: '/board-covers/monet-wildflowers.webp', mobileImageSrc: '/board-covers/monet-wildflowers-sm.webp', objectPosition: '50% 50%', description: 'Soft impressionist buttercup, sage, and sunlit meadow strokes.' },
  { id: 'art-monet-lavender-haze', label: 'Lavender Mist Wash', artist: 'Claude Monet (Detail)', category: 'Public Domain Art', kind: 'art', accent: '#8E82A8', previewBg: '#C4C2D2', imageSrc: '/board-covers/monet-lavender-haze.webp', mobileImageSrc: '/board-covers/monet-lavender-haze-sm.webp', objectPosition: '50% 50%', description: 'Whisper-quiet pastel violet, rose, and pale blue atmospheric wash.' },

  // Serene Landscapes, Waterscapes & Botanicals (Zero humans)
  { id: 'art-autumn-sunbreak', label: 'Autumn Valley Sunbreak', artist: 'Hudson River School', category: 'Public Domain Art', kind: 'art', accent: '#9E4B2B', previewBg: '#B8B0A0', imageSrc: '/board-covers/autumn-sunbreak.webp', mobileImageSrc: '/board-covers/autumn-sunbreak-sm.webp', objectPosition: '50% 42%', description: 'Glowing golden horizon, crimson autumn trees, and glassy lake.' },
  { id: 'art-castle-gondolfo', label: 'Lake Albano, Italy', artist: 'Christopher Pearse Cranch', category: 'Public Domain Art', kind: 'art', accent: '#9A5B2C', previewBg: '#D8C7A8', imageSrc: '/board-covers/castle-gondolfo.webp', mobileImageSrc: '/board-covers/castle-gondolfo-sm.webp', objectPosition: '50% 45%', description: 'Golden-hour Italian hills, umbrella pines, and calm lake glow.' },
  { id: 'art-orchid-hummingbirds', label: 'Orchid & Hummingbirds', artist: 'Martin Johnson Heade', category: 'Public Domain Art', kind: 'art', accent: '#B84B7A', previewBg: '#8A8B82', imageSrc: '/board-covers/orchid-hummingbirds.webp', mobileImageSrc: '/board-covers/orchid-hummingbirds-sm.webp', objectPosition: '50% 42%', description: 'Luminous pink Cattleya orchid and emerald hummingbirds in mist.' },
  { id: 'art-village-path', label: 'Sunlit Village Rooftops', artist: 'Archival Study', category: 'Public Domain Art', kind: 'art', accent: '#5B6E4A', previewBg: '#C8D0D8', imageSrc: '/board-covers/village-path.webp', mobileImageSrc: '/board-covers/village-path-sm.webp', objectPosition: '50% 46%', description: 'Crisp sunlit terracotta gables, warm meadow grass, and blue sky.' },
  { id: 'art-oak-meadow', label: 'Wooded Oak Canopy', artist: 'Meindert Hobbema', category: 'Public Domain Art', kind: 'art', accent: '#3E5C3A', previewBg: '#C9CBBF', imageSrc: '/board-covers/oak-meadow.webp', mobileImageSrc: '/board-covers/oak-meadow-sm.webp', objectPosition: '50% 44%', description: 'Dutch Golden Age oak canopy and sweeping silver-white clouds.' },
  { id: 'art-alpine-waterfall', label: 'Alpine Waterfall Ravine', artist: 'Archival Study', category: 'Public Domain Art', kind: 'art', accent: '#4A5D68', previewBg: '#5B686E', imageSrc: '/board-covers/alpine-waterfall.webp', mobileImageSrc: '/board-covers/alpine-waterfall-sm.webp', objectPosition: '50% 42%', description: 'Cool misty slate mountain cliffs, pines, and cascading stream.' },
  { id: 'art-hillside-palms', label: 'Hillside Palms & Villa', artist: 'Archival Study', category: 'Public Domain Art', kind: 'art', accent: '#4A7296', previewBg: '#8CA4BD', imageSrc: '/board-covers/hillside-palms.webp', mobileImageSrc: '/board-covers/hillside-palms-sm.webp', objectPosition: '50% 40%', description: 'Crisp cerulean sky, billowing clouds, and sunlit hillside palms.' },
  { id: 'art-moonrise-cove', label: 'Moonrise Over Cove', artist: 'Archival Nocturne', category: 'Public Domain Art', kind: 'art', accent: '#4E5B6E', previewBg: '#39404A', imageSrc: '/board-covers/moonrise-cove.webp', mobileImageSrc: '/board-covers/moonrise-cove-sm.webp', objectPosition: '50% 38%', description: 'Glowing silver full moon and night clouds over calm dark water.' },
  { id: 'art-monochrome-etching', label: 'Silver Harbor Etching', artist: 'Dutch Ink Study', category: 'Public Domain Art', kind: 'art', accent: '#5A5D60', previewBg: '#D2D2CE', imageSrc: '/board-covers/monochrome-etching.webp', mobileImageSrc: '/board-covers/monochrome-etching-sm.webp', objectPosition: '50% 52%', description: 'Minimalist monochrome graphite-and-ink maritime horizon.' },
  { id: 'art-pastoral-canal', label: 'Pastoral Canal at Dusk', artist: 'Archival Study', category: 'Public Domain Art', kind: 'art', accent: '#7D6A4A', previewBg: '#B8B5A8', imageSrc: '/board-covers/pastoral-canal.webp', mobileImageSrc: '/board-covers/pastoral-canal-sm.webp', objectPosition: '50% 46%', description: 'Warm ochre sky, quiet stone bridge, and reflective waterway.' },
  { id: 'art-aqueduct-hills', label: 'Aqueduct & Distant Peaks', artist: 'Archival Study', category: 'Public Domain Art', kind: 'art', accent: '#8C6239', previewBg: '#C5B89E', imageSrc: '/board-covers/aqueduct-hills.webp', mobileImageSrc: '/board-covers/aqueduct-hills-sm.webp', objectPosition: '50% 42%', description: 'Warm Mediterranean hills, classical stone arches, and cypress.' },

  // Luminous Architectural Skies & Waterways
  { id: 'art-venice-lagoon', label: 'Venetian Lagoon Sunlight', artist: 'J.M.W. Turner', category: 'Public Domain Art', kind: 'art', accent: '#3D7CB8', previewBg: '#9CBAD6', imageSrc: '/board-covers/venice-lagoon.webp', mobileImageSrc: '/board-covers/venice-lagoon-sm.webp', objectPosition: '50% 44%', description: 'Luminous cerulean sky and shimmering golden water reflections.' },
  { id: 'art-misty-canal', label: 'Misty Canal Facades', artist: 'Archival Study', category: 'Public Domain Art', kind: 'art', accent: '#8C6E63', previewBg: '#C8BFB2', imageSrc: '/board-covers/misty-canal.webp', mobileImageSrc: '/board-covers/misty-canal-sm.webp', objectPosition: '50% 48%', description: 'Soft rose plaster, warm sepia, and silver lagoon reflections.' },
  { id: 'art-venice-canal', label: 'The Grand Canal, Venice', artist: 'Canaletto', category: 'Public Domain Art', kind: 'art', accent: '#2B6C8F', previewBg: '#C8D8DF', imageSrc: '/board-covers/venice-canal.webp', mobileImageSrc: '/board-covers/venice-canal-sm.webp', objectPosition: '50% 42%', description: 'Sunlit Venetian palazzos, turquoise skies, and calm waterways.' },
  { id: 'art-coastal-fortress', label: 'Mediterranean Harbor', artist: 'Archival Study', category: 'Public Domain Art', kind: 'art', accent: '#C44536', previewBg: '#C4D4CE', imageSrc: '/board-covers/coastal-fortress.webp', mobileImageSrc: '/board-covers/coastal-fortress-sm.webp', objectPosition: '50% 42%', description: 'Sunlit seaside villa, emerald cove, and crimson banner in breeze.' },
  { id: 'art-doges-palace', label: 'Adriatic Clouds, Venice', artist: 'Canaletto', category: 'Public Domain Art', kind: 'art', accent: '#B44332', previewBg: '#AFC3D1', imageSrc: '/board-covers/doges-palace.webp', mobileImageSrc: '/board-covers/doges-palace-sm.webp', objectPosition: '50% 34%', description: 'Billowing Adriatic clouds and golden Venetian campanile.' },
  { id: 'art-regatta-clouds', label: 'Rose-Gold Regatta Sky', artist: 'Canaletto (Sky Study)', category: 'Public Domain Art', kind: 'art', accent: '#4A7FA8', previewBg: '#A6C4D8', imageSrc: '/board-covers/regatta-clouds.webp', mobileImageSrc: '/board-covers/regatta-clouds-sm.webp', objectPosition: '50% 45%', description: 'Sweeping rose-tinted cumulus clouds over Venetian rooflines.' },

  // Notion Colors & Abstract Gradients (16 pure color & gradient washes)
  { id: 'color-ivory', label: 'Warm Paper Ivory', category: 'Notion Colors & Gradients', kind: 'color', accent: '#346BCB', previewBg: 'linear-gradient(135deg, #F7F6F2 0%, #EBE9DF 100%)', description: 'Quiet archival paper header with subtle warm depth.' },
  { id: 'color-lapis', label: 'Lapis Studio Blue', category: 'Notion Colors & Gradients', kind: 'color', accent: '#346BCB', previewBg: 'linear-gradient(125deg, #2555A8 0%, #346BCB 58%, #5289E8 100%)', description: 'Signature Lapis Blue editorial banner.' },
  { id: 'color-flamingo', label: 'Flamingo Rose', category: 'Notion Colors & Gradients', kind: 'color', accent: '#D94D73', previewBg: 'linear-gradient(125deg, #F7AFC2 0%, #F386A1 55%, #DE6384 100%)', description: 'Warm Flamingo Pink studio wash.' },
  { id: 'color-graphite', label: 'Airy Graphite Slate', category: 'Notion Colors & Gradients', kind: 'color', accent: '#3B76E1', previewBg: 'linear-gradient(125deg, #1E222A 0%, #2C323E 60%, #3B4352 100%)', description: 'Calm dark-slate canvas with crisp readability.' },
  { id: 'color-emerald', label: 'Deep Pine Emerald', category: 'Notion Colors & Gradients', kind: 'color', accent: '#0F766E', previewBg: 'linear-gradient(125deg, #0D3B38 0%, #134E4A 55%, #1D6E68 100%)', description: 'Rich pine-teal surface for active roadmaps.' },
  { id: 'color-amber', label: 'Terracotta Ochre', category: 'Notion Colors & Gradients', kind: 'color', accent: '#B45309', previewBg: 'linear-gradient(125deg, #7C330A 0%, #B45309 55%, #DA853D 100%)', description: 'Warm earth-ochre wash for craft-focused brands.' },
  { id: 'color-dusk-gradient', label: 'Soft Dusk Gradient', category: 'Notion Colors & Gradients', kind: 'color', accent: '#C97D95', previewBg: 'linear-gradient(125deg, #2D3B5E 0%, #584B7A 55%, #C97D95 100%)', description: 'Smooth indigo-to-rose twilight gradient.' },
  { id: 'color-apricot-gradient', label: 'Warm Apricot Wash', category: 'Notion Colors & Gradients', kind: 'color', accent: '#D97757', previewBg: 'linear-gradient(125deg, #F5E6D3 0%, #F2C6B6 52%, #E8A5B8 100%)', description: 'Soft sunlit peach and blush editorial gradient.' },
  { id: 'color-nordic-mist', label: 'Nordic Mist', category: 'Notion Colors & Gradients', kind: 'color', accent: '#4A7C9B', previewBg: 'linear-gradient(125deg, #DCE7EE 0%, #B8CEDE 55%, #8FAEC6 100%)', description: 'Cool Scandinavian glacial blue-silver mist.' },
  { id: 'color-cobalt-mesh', label: 'Cobalt Aurora', category: 'Notion Colors & Gradients', kind: 'color', accent: '#3B76E1', previewBg: 'radial-gradient(circle at 18% 25%, #5C95F5 0%, transparent 55%), radial-gradient(circle at 82% 75%, #8B6ECD 0%, transparent 55%), linear-gradient(135deg, #1E2C4D 0%, #273D6E 100%)', description: 'Luminous cobalt and violet abstract color field.' },
  { id: 'color-sage-dew', label: 'Sage Morning Dew', category: 'Notion Colors & Gradients', kind: 'color', accent: '#3E7A5D', previewBg: 'linear-gradient(125deg, #E8F0E8 0%, #C9DEC9 52%, #9EC2AC 100%)', description: 'Fresh botanical sage and eucalyptus paper gradient.' },
  { id: 'color-velvet-plum', label: 'Velvet Plum', category: 'Notion Colors & Gradients', kind: 'color', accent: '#9D5CA8', previewBg: 'linear-gradient(125deg, #2B1F38 0%, #52336B 55%, #8A528C 100%)', description: 'Deep mulberry-to-lavender evening studio wash.' },
  { id: 'color-golden-sand', label: 'Golden Hour Sand', category: 'Notion Colors & Gradients', kind: 'color', accent: '#C48A3B', previewBg: 'linear-gradient(125deg, #F6EBD8 0%, #EBD2A8 54%, #D9AC72 100%)', description: 'Warm sunlit travertine and honeyed desert sand.' },
  { id: 'color-seafoam-horizon', label: 'Seafoam Horizon', category: 'Notion Colors & Gradients', kind: 'color', accent: '#1D8A8A', previewBg: 'linear-gradient(125deg, #D9F0EC 0%, #99D4CC 52%, #4BA3A6 100%)', description: 'Airy turquoise tidewater and coastal mist wash.' },
  { id: 'color-obsidian-carbon', label: 'Obsidian Carbon', category: 'Notion Colors & Gradients', kind: 'color', accent: '#64748B', previewBg: 'radial-gradient(circle at 80% 20%, #334155 0%, transparent 60%), linear-gradient(135deg, #13161C 0%, #1E242E 100%)', description: 'Minimal architectural charcoal with subtle slate sheen.' },
  { id: 'color-blush-silk', label: 'Blush Silk', category: 'Notion Colors & Gradients', kind: 'color', accent: '#D66B8A', previewBg: 'radial-gradient(circle at 20% 20%, #FDE8EE 0%, transparent 55%), linear-gradient(125deg, #F8DCE4 0%, #EBB7C7 55%, #D995B2 100%)', description: 'Delicate rose-quartz silk abstract gradient.' },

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
  coverTextColor?: string
  coverTextX?: number
  coverTextY?: number
  coverEmojiOpacity?: number
  coverImageUrl?: string
  coverPositionY?: number
  cardDensity?: BoardCardDensity
  showChangelogTab?: boolean
  hidePoweredBy?: boolean
  moderateAnonymousPosts?: boolean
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
  if (LEGACY_ART_PRESET_MAP[trimmed]) return LEGACY_ART_PRESET_MAP[trimmed]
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

function sanitizeCoverPositionY(value: unknown): number | undefined {
  const num = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  if (!Number.isFinite(num)) return undefined
  return Math.max(0, Math.min(100, Math.round(num)))
}

function sanitizeCoverCoord(value: unknown, min: number, max: number): number | undefined {
  const num = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  if (!Number.isFinite(num)) return undefined
  return Math.max(min, Math.min(max, Math.round(num)))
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
    coverTextColor: sanitizeColor(input.coverTextColor ?? input.cover_text_color),
    coverTextX: sanitizeCoverCoord(input.coverTextX ?? input.cover_text_x, 8, 92),
    coverTextY: sanitizeCoverCoord(input.coverTextY ?? input.cover_text_y, 18, 82),
    coverEmojiOpacity: sanitizeCoverCoord(input.coverEmojiOpacity ?? input.cover_emoji_opacity, 10, 100),
    coverImageUrl: sanitizeHttpsAssetUrl(input.coverImageUrl ?? input.cover_image_url),
    coverPositionY: sanitizeCoverPositionY(input.coverPositionY ?? input.cover_position_y),
    cardDensity: sanitizeCardDensity(input.cardDensity ?? input.card_density),
    showChangelogTab: typeof input.showChangelogTab === 'boolean' ? input.showChangelogTab : undefined,
    hidePoweredBy: typeof input.hidePoweredBy === 'boolean' ? input.hidePoweredBy : undefined,
    moderateAnonymousPosts:
      typeof input.moderateAnonymousPosts === 'boolean'
        ? input.moderateAnonymousPosts
        : typeof input.moderate_anonymous_posts === 'boolean'
          ? input.moderate_anonymous_posts
          : undefined,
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
    coverTextColor: sanitizeColor(input.coverTextColor),
    coverTextX: sanitizeCoverCoord(input.coverTextX, 8, 92),
    coverTextY: sanitizeCoverCoord(input.coverTextY, 18, 82),
    coverEmojiOpacity: sanitizeCoverCoord(input.coverEmojiOpacity, 10, 100),
    coverImageUrl: sanitizeHttpsAssetUrl(input.coverImageUrl),
    coverPositionY: sanitizeCoverPositionY(input.coverPositionY),
    cardDensity: sanitizeCardDensity(input.cardDensity),
    showChangelogTab: typeof input.showChangelogTab === 'boolean' ? input.showChangelogTab : undefined,
    hidePoweredBy: input.hidePoweredBy === true ? true : undefined,
    moderateAnonymousPosts: input.moderateAnonymousPosts === true ? true : undefined,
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
    coverTextColor: (record as Record<string, unknown>).coverTextColor ?? legacy.coverTextColor,
    coverTextX: (record as Record<string, unknown>).coverTextX ?? legacy.coverTextX,
    coverTextY: (record as Record<string, unknown>).coverTextY ?? legacy.coverTextY,
    coverEmojiOpacity: (record as Record<string, unknown>).coverEmojiOpacity ?? legacy.coverEmojiOpacity,
    coverImageUrl: (record as Record<string, unknown>).coverImageUrl ?? legacy.coverImageUrl,
    coverPositionY: (record as Record<string, unknown>).coverPositionY ?? legacy.coverPositionY,
    cardDensity: (record as Record<string, unknown>).cardDensity ?? legacy.cardDensity,
    showChangelogTab: (record as Record<string, unknown>).showChangelogTab ?? legacy.showChangelogTab,
    hidePoweredBy: (record as Record<string, unknown>).hidePoweredBy ?? legacy.hidePoweredBy,
    moderateAnonymousPosts:
      (record as Record<string, unknown>).moderateAnonymousPosts ?? legacy.moderateAnonymousPosts,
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
  if (sanitized.coverTextColor) next.coverTextColor = sanitized.coverTextColor
  if (typeof sanitized.coverTextX === 'number') next.coverTextX = sanitized.coverTextX
  if (typeof sanitized.coverTextY === 'number') next.coverTextY = sanitized.coverTextY
  if (typeof sanitized.coverEmojiOpacity === 'number') next.coverEmojiOpacity = sanitized.coverEmojiOpacity
  if (sanitized.coverImageUrl) next.coverImageUrl = sanitized.coverImageUrl
  if (typeof sanitized.coverPositionY === 'number') next.coverPositionY = sanitized.coverPositionY
  if (sanitized.cardDensity) next.cardDensity = sanitized.cardDensity
  if (typeof sanitized.showChangelogTab === 'boolean') next.showChangelogTab = sanitized.showChangelogTab
  if (sanitized.hidePoweredBy) next.hidePoweredBy = true
  if (sanitized.moderateAnonymousPosts) next.moderateAnonymousPosts = true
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
import { normalizeBoardCategories } from './board-categories.ts'
