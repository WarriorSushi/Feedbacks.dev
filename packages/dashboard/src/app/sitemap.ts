import type { MetadataRoute } from 'next'
import { DOCS_PAGES, DOCS_REVISION } from '@/lib/docs-content'
import { SITE_ORIGIN } from '@/lib/site'
import { createAdminSupabase } from '@/lib/supabase-server'

export const revalidate = 3600

const SITE_CONTENT_UPDATED = '2027-01-02'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const docs = DOCS_PAGES.map((page) => ({
    url: page.slug === 'overview' ? `${SITE_ORIGIN}/docs` : `${SITE_ORIGIN}/docs/${page.slug}`,
    lastModified: DOCS_REVISION,
    changeFrequency: 'monthly' as const,
    priority: page.slug === 'quickstart' || page.slug === 'api/mcp' ? 0.85 : 0.7,
  }))
  const acquisitionPages: MetadataRoute.Sitemap = [
    {
      url: `${SITE_ORIGIN}/pricing`,
      lastModified: SITE_CONTENT_UPDATED,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${SITE_ORIGIN}/feedback-widget`,
      lastModified: SITE_CONTENT_UPDATED,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${SITE_ORIGIN}/feedback-widget/nextjs`,
      lastModified: SITE_CONTENT_UPDATED,
      changeFrequency: 'monthly',
      priority: 0.85,
    },
    {
      url: `${SITE_ORIGIN}/canny-alternative`,
      lastModified: SITE_CONTENT_UPDATED,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${SITE_ORIGIN}/featurebase-alternative`,
      lastModified: '2027-01-02',
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${SITE_ORIGIN}/userjot-alternative`,
      lastModified: '2027-01-02',
      changeFrequency: 'monthly',
      priority: 0.8,
    },
  ]

  let publicBoards: MetadataRoute.Sitemap = []
  try {
    const admin = await createAdminSupabase()
    const { data, error } = await admin
      .from('public_board_settings')
      .select('slug, updated_at')
      .eq('enabled', true)
      .eq('visibility', 'public')
      .eq('directory_opt_in', true)
      .order('updated_at', { ascending: false })
      .limit(5000)

    if (error) throw error

    publicBoards = (data || [])
      .filter((board) => typeof board.slug === 'string' && board.slug.length > 0)
      .map((board) => ({
        url: `${SITE_ORIGIN}/p/${encodeURIComponent(board.slug)}`,
        lastModified: board.updated_at || undefined,
        changeFrequency: 'weekly' as const,
        priority: 0.6,
      }))
  } catch (error) {
    console.error('Could not add public boards to the sitemap', error)
  }

  return [
    {
      url: SITE_ORIGIN,
      lastModified: SITE_CONTENT_UPDATED,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${SITE_ORIGIN}/boards`,
      lastModified: SITE_CONTENT_UPDATED,
      changeFrequency: 'daily',
      priority: 0.75,
    },
    ...acquisitionPages,
    ...publicBoards,
    {
      url: `${SITE_ORIGIN}/early-access`,
      lastModified: SITE_CONTENT_UPDATED,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    ...docs,
    {
      url: `${SITE_ORIGIN}/privacy`,
      lastModified: '2026-08-22',
      changeFrequency: 'yearly',
      priority: 0.2,
    },
    {
      url: `${SITE_ORIGIN}/terms`,
      lastModified: '2026-08-22',
      changeFrequency: 'yearly',
      priority: 0.2,
    },
  ]
}
