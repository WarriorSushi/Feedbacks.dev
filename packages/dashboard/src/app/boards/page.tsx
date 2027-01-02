import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BrandWordmark } from '@/components/brand-wordmark'
import { ThemeToggle } from '@/components/theme-toggle'
import { publicEnv } from '@/lib/public-env'
import { SITE_ORIGIN } from '@/lib/site'
import { BoardDirectorySurface } from './board-directory-surface'

export const metadata: Metadata = {
  title: 'Public Product Boards & Feature Voting Directory',
  description:
    'Browse public feedback boards and product roadmaps from SaaS and developer teams using feedbacks.dev to collect feedback, vote on ideas, and ship changelogs.',
  alternates: { canonical: '/boards' },
  openGraph: {
    type: 'website',
    url: `${SITE_ORIGIN}/boards`,
    title: 'Public Product Boards & Feature Voting Directory',
    description:
      'Browse public feedback boards and product roadmaps from SaaS and developer teams using feedbacks.dev.',
    siteName: 'feedbacks.dev',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'feedbacks.dev Public Product Boards' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Public Product Boards & Feature Voting Directory',
    description:
      'Browse public feedback boards and feature roadmaps built on feedbacks.dev.',
    images: ['/opengraph-image'],
  },
}

const boardsJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'CollectionPage',
      name: 'Public Product Boards',
      description: metadata.description,
      url: `${SITE_ORIGIN}/boards`,
      isPartOf: { '@type': 'WebSite', name: 'feedbacks.dev', url: SITE_ORIGIN },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN },
        { '@type': 'ListItem', position: 2, name: 'Public Boards', item: `${SITE_ORIGIN}/boards` },
      ],
    },
  ],
}

// Directory membership and activity change continuously after deployment.
export const dynamic = 'force-dynamic'

export default async function BoardsPage({
  searchParams,
}: {
  searchParams?: Promise<{ sort?: string; category?: string; q?: string }>
}) {
  const params = await searchParams
  const authHref = `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/auth`

  return (
    <div className="board-directory-shell min-h-screen bg-surface-canvas text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(boardsJsonLd).replace(/</g, '\\u003c') }}
      />
      <header className="landing-header sticky top-0 z-40">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-2 px-3.5 sm:gap-3 sm:px-6">
          <Link href="/" aria-label="feedbacks.dev home" className="shrink-0 font-bold transition-opacity active:opacity-70">
            <BrandWordmark className="text-base" priority />
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary links">
            <Link href="/pricing" className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
              Pricing
            </Link>
            <Link href="/feedback-widget" className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
              Widget
            </Link>
            <Link href="/docs" prefetch={false} className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
              Docs
            </Link>
          </nav>
          <nav className="flex shrink-0 items-center gap-1.5 sm:gap-2" aria-label="Public boards navigation">
            <div className="sm:hidden">
              <ThemeToggle collapsed />
            </div>
            <div className="hidden sm:block">
              <ThemeToggle landing />
            </div>
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link href={authHref}>Sign in</Link>
            </Button>
            <Button asChild size="sm" className="whitespace-nowrap font-mono text-xs uppercase tracking-[0.06em]">
              <Link href={authHref}>
                Create board
                <ArrowRight className="ml-1.5 hidden h-3.5 w-3.5 sm:inline" />
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      <BoardDirectorySurface sort={params?.sort} category={params?.category} query={params?.q} />

      <footer className="border-t border-border bg-surface-canvas px-4 py-7 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 font-mono text-xs text-muted-foreground">
          <BrandWordmark className="text-sm font-semibold text-foreground" markClassName="h-5 w-5" />
          <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Boards directory footer">
            <Link href="/pricing" className="hover:text-foreground">Pricing</Link>
            <Link href="/feedback-widget" className="hover:text-foreground">Widget</Link>
            <Link href="/canny-alternative" className="hover:text-foreground">vs Canny</Link>
            <Link href="/featurebase-alternative" className="hover:text-foreground">vs Featurebase</Link>
            <Link href="/userjot-alternative" className="hover:text-foreground">vs UserJot</Link>
            <Link href="/docs" prefetch={false} className="hover:text-foreground">Docs</Link>
            <Link href="/llms.txt" className="hover:text-foreground">llms.txt</Link>
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
