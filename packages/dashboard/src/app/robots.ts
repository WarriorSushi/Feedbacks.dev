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
        '/analytics',
        '/api/',
        '/api-docs',
        '/auth',
        '/billing',
        '/board',
        '/dashboard',
        '/early-access',
        '/early-adopter',
        '/feedback$',
        '/feedback/',
        '/feedback-form',
        '/install',
        '/integrations',
        '/invites',
        '/mcp-oauth/',
        '/onboarding',
        '/p-domain/',
        '/project-required',
        '/projects',
        '/r/',
        '/release-notes',
        '/report/',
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
