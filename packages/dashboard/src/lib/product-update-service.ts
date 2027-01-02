import { PRODUCT_UPDATE_LIMITS, sanitizeProductUpdateCta, type ProductUpdateContent, type ProductUpdatePublicSettings } from '@feedbacks/shared'

export const PUBLIC_PRODUCT_UPDATE_SETTINGS_COLUMNS =
  'enabled, auto_show, display_delay_ms, theme, accent_color, include_paths, exclude_paths, show_powered_by'

export const OWNER_PRODUCT_UPDATE_SETTINGS_COLUMNS =
  'enabled, auto_show, display_delay_ms, theme, accent_color, include_paths, exclude_paths, show_powered_by, updated_at'

export const PUBLIC_PRODUCT_UPDATE_COLUMNS =
  'id, version_label, title, summary, highlights, image_path, image_alt_text, cta_label, cta_url, ctas, published_at, expires_at'

export const OWNER_PRODUCT_UPDATE_COLUMNS =
  'id, project_id, status, is_enabled, version_label, title, summary, highlights, cta_label, cta_url, ctas, image_path, image_alt_text, published_at, expires_at, created_at, updated_at'

export const PRODUCT_UPDATE_DEFAULT_SETTINGS: ProductUpdatePublicSettings = {
  autoShow: true,
  displayDelayMs: 1500,
  theme: 'auto',
  accentColor: '#6366f1',
  includePaths: [],
  excludePaths: [],
  showPoweredBy: true,
}

export function mapProductUpdate(row: Record<string, unknown>, imageUrl?: string): ProductUpdateContent {
  const ctas = Array.isArray(row.ctas)
    ? row.ctas.flatMap((item) => {
        if (!item || typeof item !== 'object') return []
        const value = item as Record<string, unknown>
        if (typeof value.label !== 'string' || typeof value.url !== 'string') return []
        const label = value.label.trim()
        const safeUrl = sanitizeProductUpdateCta(value.url)
        return label && safeUrl ? [{ label, url: safeUrl }] : []
      })
    : []
  const safePrimaryCtaUrl = typeof row.cta_url === 'string' ? sanitizeProductUpdateCta(row.cta_url) : undefined
  return {
    id: String(row.id),
    ...(typeof row.version_label === 'string' ? { versionLabel: row.version_label } : {}),
    title: String(row.title), summary: String(row.summary),
    highlights: Array.isArray(row.highlights) ? row.highlights.filter((value): value is string => typeof value === 'string') : [],
    ...(imageUrl ? { imageUrl } : {}),
    ...(typeof row.image_alt_text === 'string' && row.image_alt_text ? { imageAltText: row.image_alt_text } : {}),
    ...(typeof row.cta_label === 'string' && safePrimaryCtaUrl ? { ctaLabel: row.cta_label, ctaUrl: safePrimaryCtaUrl } : {}),
    ...(ctas.length ? { ctas } : {}),
    publishedAt: String(row.published_at),
    ...(typeof row.expires_at === 'string' ? { expiresAt: row.expires_at } : {}),
  }
}

export function mapProductUpdateSettings(row?: Record<string, unknown> | null): ProductUpdatePublicSettings {
  if (!row) return PRODUCT_UPDATE_DEFAULT_SETTINGS
  return {
    autoShow: row.auto_show !== false,
    displayDelayMs: typeof row.display_delay_ms === 'number' ? row.display_delay_ms : 1500,
    theme: row.theme === 'light' || row.theme === 'dark' ? row.theme : 'auto',
    accentColor: typeof row.accent_color === 'string' ? row.accent_color : PRODUCT_UPDATE_DEFAULT_SETTINGS.accentColor,
    includePaths: Array.isArray(row.include_paths) ? row.include_paths.filter((value): value is string => typeof value === 'string') : [],
    excludePaths: Array.isArray(row.exclude_paths) ? row.exclude_paths.filter((value): value is string => typeof value === 'string') : [],
    showPoweredBy: row.show_powered_by !== false,
  }
}

export function isValidProductUpdateImage(file: File): boolean {
  return file.size <= 2 * 1024 * 1024 && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
}

export function publicImageUrl(admin: { storage: { from(bucket: string): { getPublicUrl(path: string): { data: { publicUrl: string } } } } }, imagePath: unknown): string | undefined {
  if (typeof imagePath !== 'string' || !imagePath) return undefined
  return admin.storage.from('product_update_images').getPublicUrl(imagePath).data.publicUrl
}

export function isProductUpdateResponseBounded(payload: unknown): boolean {
  return new TextEncoder().encode(JSON.stringify(payload)).byteLength < 50 * 1024
}

export { PRODUCT_UPDATE_LIMITS }
