import type { MetadataRoute } from 'next'
import { SITE_ORIGIN } from '@/lib/site'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: [
        '/',
        '/feedback-widget',
        '/feedback-widget/',
        '/docs/',
        '/boards',
        '/p/',
        '/pricing',
        '/pricing.md',
        '/llms.txt',
        '/llms-full.txt',
      ],
      disallow: [
        '/api/',
        '/api-docs',
        '/auth',
        '/billing',
        '/dashboard',
        '/early-adopter',
        '/feedback$',
        '/feedback/',
        '/integrations',
        '/invites',
        '/project-required',
        '/projects',
        '/r/',
        '/settings',
        '/signals',
        '/tutorials',
        '/updates',
      ],
    },
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
    host: SITE_ORIGIN,
  }
}
