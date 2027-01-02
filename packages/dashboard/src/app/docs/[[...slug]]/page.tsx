import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Code2, Clock, ExternalLink, Info, Menu, Smartphone, Sparkles, Terminal, TriangleAlert } from 'lucide-react'
import { BrandWordmark } from '@/components/brand-wordmark'
import { MascotSpotlight } from '@/components/mascot-spotlight'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { DOCS_CATEGORIES, DOCS_PAGES, DOCS_REVISION, getDocsPage, type DocsBlock } from '@/lib/docs-content'
import { publicEnv } from '@/lib/public-env'
import { SITE_ORIGIN } from '@/lib/site'
import { getDocsMascot } from '@/lib/docs-mascots'
import { DocsCodeBlock, DocsHelpful, DocsSearch, DocsToc } from '../docs-client'

const QUICKSTART_PATHS = [
  {
    href: '/docs/install/website',
    title: '5-Minute Website Install',
    description: 'Drop one script under 20 KB gzip into HTML, React, Next.js, or Vue.',
    icon: Code2,
  },
  {
    href: '/docs/install/mobile',
    title: 'Mobile SDKs',
    description: 'Send native feedback and context from Expo, Flutter, Swift, or Kotlin.',
    icon: Smartphone,
  },
  {
    href: '/docs/api/mcp',
    title: 'Remote MCP & AI Agents',
    description: 'Connect Claude Code, ChatGPT, Antigravity, or Cursor to all 36 hosted MCP tools.',
    icon: Sparkles,
  },
  {
    href: '/docs/api/rest',
    title: 'REST API & Webhooks',
    description: 'Ingest feedback server-side and route events to Slack, Discord, or GitHub.',
    icon: Terminal,
  },
] as const

function estimateReadingMinutes(blocks: DocsBlock[]): number {
  const words = JSON.stringify(blocks).split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 220))
}

export function generateStaticParams() {
  return DOCS_PAGES.filter((page) => page.slug !== 'overview').map((page) => ({ slug: page.slug.split('/') }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug?: string[] }> }): Promise<Metadata> {
  const { slug } = await params
  const page = getDocsPage(slug?.join('/'))
  if (!page) return { title: 'Documentation', robots: { index: false, follow: false } }
  const canonicalPath = page.slug === 'overview' ? '/docs' : `/docs/${page.slug}`
  const title = page.title === 'Documentation' ? 'Documentation: Widget, REST API & Remote MCP' : `${page.title} Docs`
  return {
    title,
    description: page.description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      type: 'article',
      url: `${SITE_ORIGIN}${canonicalPath}`,
      siteName: 'feedbacks.dev',
      title: `${title} | feedbacks.dev`,
      description: page.description,
      images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'feedbacks.dev documentation' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | feedbacks.dev`,
      description: page.description,
      images: ['/opengraph-image'],
    },
  }
}

function DocsNavigation({ activeSlug, mobile = false }: { activeSlug: string; mobile?: boolean }) {
  return (
    <nav aria-label="Documentation sections" className={cn('space-y-5', mobile && 'pb-2 pt-4')}>
      {DOCS_CATEGORIES.map((category) => (
        <div key={category}>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{category}</p>
          <div className="space-y-0.5">
            {DOCS_PAGES.filter((page) => page.category === category).map((page) => (
              <Link
                key={page.slug}
                href={page.slug === 'overview' ? '/docs' : `/docs/${page.slug}`}
                className={cn(
                  '-ml-px block border-l-2 px-3 py-1.5 text-sm transition-colors',
                  mobile && 'flex min-h-11 items-center py-2.5',
                  page.slug === activeSlug
                    ? 'border-lapis bg-lapis-soft/70 font-semibold text-lapis'
                    : 'border-transparent text-muted-foreground hover:border-border hover:bg-surface-raised/70 hover:text-foreground',
                )}
              >
                {page.title}
              </Link>
            ))}
          </div>
        </div>
      ))}
    </nav>
  )
}

function renderBlock(block: DocsBlock, index: number) {
  if (block.type === 'paragraph') return <p key={index} className="my-4 max-w-[72ch] text-[15px] leading-7 text-foreground/78">{block.text}</p>
  if (block.type === 'heading') return (
    <h2 key={block.id} id={block.id} className="group scroll-mt-24 border-t pt-8 text-xl font-semibold tracking-tight first:border-0 first:pt-0">
      <a href={`#${block.id}`} className="inline-flex items-center gap-2 hover:text-lapis">
        <span>{block.title}</span>
        <span aria-hidden="true" className="font-mono text-base font-normal text-muted-foreground/0 transition-colors group-hover:text-lapis/70">#</span>
      </a>
    </h2>
  )
  if (block.type === 'code') return <DocsCodeBlock key={index} {...block} />
  if (block.type === 'list') return (
    <ul key={index} className="my-4 max-w-[72ch] space-y-2 text-[15px] leading-7 text-foreground/80">
      {block.items.map((item) => <li key={item} className="flex gap-3"><span className="mt-[11px] h-1.5 w-1.5 shrink-0 bg-flamingo border border-border" />{item}</li>)}
    </ul>
  )
  if (block.type === 'steps') return (
    <ol key={index} className="my-5 max-w-[72ch] divide-y border-y border-border">
      {block.items.map((item, itemIndex) => (
        <li key={item.title} className="grid grid-cols-[28px_minmax(0,1fr)] gap-3 py-4">
          <span className="flex h-7 w-7 items-center justify-center border border-border bg-flamingo font-mono text-xs font-bold text-ink">{itemIndex + 1}</span>
          <div><p className="text-sm font-semibold">{item.title}</p><p className="mt-1 text-sm leading-6 text-muted-foreground">{item.body}</p></div>
        </li>
      ))}
    </ol>
  )
  if (block.type === 'table') return (
    <div key={index} className="my-6 overflow-x-auto border border-border shadow-[var(--shadow-card)]">
      <table className="w-full min-w-[560px] border-collapse text-left text-sm">
        <thead className="bg-surface-raised font-mono text-xs uppercase tracking-[0.06em]"><tr>{block.columns.map((column) => <th key={column} className="border-b border-border px-4 py-3 font-semibold">{column}</th>)}</tr></thead>
        <tbody>{block.rows.map((row) => <tr key={row.join('|')} className="border-b border-border/30 last:border-0">{row.map((cell, cellIndex) => <td key={`${cell}-${cellIndex}`} className="px-4 py-3 align-top leading-6 text-foreground/80 first:font-medium first:text-foreground">{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
  const CalloutIcon = block.tone === 'warning' ? TriangleAlert : block.tone === 'success' ? CheckCircle2 : Info
  return (
    <div key={index} className={cn('my-6 flex max-w-[72ch] gap-3 border p-4 shadow-[var(--shadow-card)]', block.tone === 'warning' ? 'border-amber-600 bg-amber-500/10' : block.tone === 'success' ? 'border-live bg-live/10' : 'border-border bg-surface-raised')}>
      <CalloutIcon className={cn('mt-0.5 h-4 w-4 shrink-0', block.tone === 'warning' ? 'text-amber-700 dark:text-amber-400' : block.tone === 'success' ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground')} />
      <div><p className="text-sm font-semibold">{block.title}</p><p className="mt-1 text-sm leading-6 text-muted-foreground">{block.body}</p></div>
    </div>
  )
}

export default async function DocsPage({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params
  if (slug?.join('/') === 'overview') {
    permanentRedirect('/docs')
  }
  const page = getDocsPage(slug?.join('/'))
  if (!page) notFound()
  const canonicalPath = page.slug === 'overview' ? '/docs' : `/docs/${page.slug}`
  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`
  const docsJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'TechArticle',
        headline: page.title,
        description: page.description,
        url: canonicalUrl,
        dateModified: DOCS_REVISION,
        articleSection: page.category,
        author: { '@type': 'Organization', name: 'feedbacks.dev', url: SITE_ORIGIN },
        publisher: {
          '@type': 'Organization',
          name: 'feedbacks.dev',
          url: SITE_ORIGIN,
          logo: { '@type': 'ImageObject', url: `${SITE_ORIGIN}/new_logo_feedbacks.dev.png`, width: 512, height: 512 },
        },
        mainEntityOfPage: canonicalUrl,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN },
          { '@type': 'ListItem', position: 2, name: 'Docs', item: `${SITE_ORIGIN}/docs` },
          ...(page.slug === 'overview'
            ? []
            : [{ '@type': 'ListItem', position: 3, name: page.title, item: canonicalUrl }]),
        ],
      },
    ],
  }
  const index = DOCS_PAGES.findIndex((candidate) => candidate.slug === page.slug)
  const previous = DOCS_PAGES[index - 1]
  const next = DOCS_PAGES[index + 1]
  const headings = page.blocks.filter((block): block is Extract<DocsBlock, { type: 'heading' }> => block.type === 'heading')
  const readingMinutes = estimateReadingMinutes(page.blocks)
  const dashboardHref = `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/dashboard`

  return (
    <div className="docs-shell min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2.5 focus:font-mono focus:text-xs focus:font-semibold focus:text-foreground focus:shadow-[var(--shadow-float)]"
      >
        Skip to main content
      </a>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(docsJsonLd).replace(/</g, '\\u003c') }}
      />
      <header className="docs-titlebar sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1480px] items-center gap-2.5 px-3.5 sm:gap-4 sm:px-6">
          <Link href="/" className="shrink-0"><BrandWordmark className="text-base sm:text-lg" priority /></Link>
          <span className="hidden h-5 w-px bg-border sm:block" />
          <Link href="/docs" className="hidden shrink-0 items-center gap-2 text-sm font-semibold sm:inline-flex"><BookOpen className="h-4 w-4" />Documentation</Link>
          <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 lg:justify-center">
            <DocsSearch pages={DOCS_PAGES.map((docsPage) => ({
              slug: docsPage.slug,
              title: docsPage.title,
              description: docsPage.description,
              category: docsPage.category,
              searchText: JSON.stringify(docsPage.blocks),
            }))} />
          </div>
          <div className="hidden shrink-0 sm:block">
            <ThemeToggle landing />
          </div>
          <Button asChild variant="outline" size="sm" className="hidden shrink-0 sm:inline-flex"><a href={dashboardHref}>Dashboard <ExternalLink className="ml-1.5 h-3.5 w-3.5" /></a></Button>
        </div>
      </header>

      <div className="mx-auto max-w-[1480px] px-4 sm:px-6">
        <details className="border-b py-2 lg:hidden">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold"><Menu className="h-4 w-4" />Browse documentation</summary>
          <DocsNavigation activeSlug={page.slug} mobile />
          <div className="mt-2 flex items-center justify-between border-t border-border pb-2 pt-3 sm:hidden">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Appearance</span>
            <ThemeToggle landing />
          </div>
        </details>

        <div className="grid lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[230px_minmax(0,820px)_220px] xl:gap-12">
          <aside className="hidden border-r pr-5 lg:block"><div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto py-8"><DocsNavigation activeSlug={page.slug} /></div></aside>

          <main id="main-content" className="docs-content min-w-0 py-8 lg:px-8 xl:px-0 xl:py-12">
            <div className="relative min-h-28 pr-0 sm:pr-36">
              <MascotSpotlight src={getDocsMascot(page.slug)} className="absolute -right-2 -top-8 hidden h-36 w-36 sm:block" sizes="144px" />
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{page.category}</p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{page.title}</h1>
              <p className="mt-4 max-w-[68ch] text-base leading-7 text-muted-foreground">{page.description}</p>
              <p className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>Updated {DOCS_REVISION}</span>
                <span aria-hidden="true">&middot;</span>
                <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{readingMinutes} min read</span>
              </p>
            </div>
            {page.slug === 'overview' && (
              <section aria-label="Quickstart paths" className="mt-8 grid gap-3 sm:grid-cols-2">
                {QUICKSTART_PATHS.map((item) => {
                  const Icon = item.icon
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="group border border-border bg-card p-4 transition-all hover:border-lapis/60 hover:bg-lapis-soft/25"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex h-8 w-8 items-center justify-center border border-border bg-surface-raised text-lapis">
                          <Icon className="h-4 w-4" />
                        </span>
                        <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-lapis" />
                      </div>
                      <p className="mt-3 text-sm font-semibold text-foreground">{item.title}</p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.description}</p>
                    </Link>
                  )
                })}
              </section>
            )}
            <div className="mt-10 space-y-6">{page.blocks.map(renderBlock)}</div>

            <DocsHelpful slug={page.slug} />

            <nav aria-label="Adjacent documentation" className="mt-8 grid gap-3 border-t border-border pt-6 sm:grid-cols-2">
              {previous ? <Link href={previous.slug === 'overview' ? '/docs' : `/docs/${previous.slug}`} className="group border border-border bg-card p-4 transition-colors hover:border-lapis/60 hover:bg-lapis-soft/25"><span className="flex items-center gap-1 font-mono text-[11px] uppercase text-muted-foreground group-hover:text-lapis"><ArrowLeft className="h-3.5 w-3.5" />Previous</span><span className="mt-1 block text-sm font-semibold">{previous.title}</span></Link> : <span />}
              {next && <Link href={`/docs/${next.slug}`} className="group border border-border bg-card p-4 text-right transition-colors hover:border-lapis/60 hover:bg-lapis-soft/25"><span className="flex items-center justify-end gap-1 font-mono text-[11px] uppercase text-muted-foreground group-hover:text-lapis">Next<ArrowRight className="h-3.5 w-3.5" /></span><span className="mt-1 block text-sm font-semibold">{next.title}</span></Link>}
            </nav>
          </main>

          <aside className="hidden xl:block"><div className="sticky top-24 py-12"><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">On this page</p><DocsToc headings={headings.map((h) => ({ id: h.id, title: h.title }))} /></div></aside>
        </div>
      </div>

      <footer className="border-t border-border bg-surface-canvas px-4 py-7 sm:px-6">
        <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-4 font-mono text-xs text-muted-foreground">
          <BrandWordmark className="text-sm font-semibold text-foreground" markClassName="h-5 w-5" />
          <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Documentation footer">
            <Link href="/pricing" className="hover:text-foreground">Pricing</Link>
            <Link href="/pricing.md" className="hover:text-foreground">pricing.md</Link>
            <Link href="/boards" className="hover:text-foreground">Public Boards</Link>
            <Link href="/canny-alternative" className="hover:text-foreground">vs Canny</Link>
            <Link href="/featurebase-alternative" className="hover:text-foreground">vs Featurebase</Link>
            <Link href="/userjot-alternative" className="hover:text-foreground">vs UserJot</Link>
            <Link href="/llms.txt" className="hover:text-foreground">llms.txt</Link>
            <Link href="/llms-full.txt" className="hover:text-foreground">llms-full.txt</Link>
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
