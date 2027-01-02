'use client'

import * as React from 'react'
import Link from 'next/link'
import { Check, Copy, Search, ThumbsDown, ThumbsUp, X } from 'lucide-react'

interface SearchPage {
  slug: string
  title: string
  description: string
  category: string
  searchText: string
}

const POPULAR_DOCS = [
  { href: '/docs/quickstart', label: 'Quickstart (2 min)' },
  { href: '/docs/install/website', label: 'Website installation' },
  { href: '/docs/install/mobile', label: 'Mobile SDKs' },
  { href: '/docs/api/mcp', label: 'Hosted Remote MCP' },
] as const

export function DocsSearch({ pages }: { pages: SearchPage[] }) {
  const [query, setQuery] = React.useState('')
  const [focused, setFocused] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const containerRef = React.useRef<HTMLDivElement>(null)
  const normalized = query.trim().toLowerCase()
  const results = normalized
    ? pages.filter((page) => `${page.title} ${page.description} ${page.category} ${page.searchText}`.toLowerCase().includes(normalized)).slice(0, 8)
    : []

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const inEditable = Boolean(
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable),
      )
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        inputRef.current?.focus()
        setFocused(true)
      } else if (event.key === '/' && !inEditable && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault()
        inputRef.current?.focus()
        setFocused(true)
      } else if (event.key === 'Escape' && focused) {
        setQuery('')
        setFocused(false)
        inputRef.current?.blur()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [focused])

  React.useEffect(() => {
    if (!focused) return
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setFocused(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [focused])

  return (
    <div ref={containerRef} className="relative w-full max-w-xl">
      <label htmlFor="docs-search" className="sr-only">Search documentation</label>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground sm:left-3 sm:h-4 sm:w-4" />
      <input
        ref={inputRef}
        id="docs-search"
        type="text"
        value={query}
        onFocus={() => setFocused(true)}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search docs & MCP tools..."
        className="h-9 w-full rounded-md border border-border bg-surface-raised/60 pl-8 pr-8 text-[13px] outline-none transition-colors placeholder:text-muted-foreground focus:bg-background focus-visible:border-lapis focus-visible:ring-2 focus-visible:ring-lapis/20 sm:pl-9 sm:pr-16 sm:text-sm"
      />
      {query ? (
        <button
          type="button"
          onClick={() => setQuery('')}
          className="absolute right-1 top-0.5 flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Clear documentation search"
        >
          <X className="h-4 w-4" />
        </button>
      ) : (
        <kbd
          aria-hidden="true"
          className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 items-center gap-0.5 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline-flex"
        >
          &#8984;K
        </kbd>
      )}
      {focused && (
        <div className="absolute inset-x-0 top-11 z-50 overflow-hidden rounded-lg border border-border bg-popover shadow-xl">
          {normalized ? (
            results.length > 0 ? results.map((page) => (
              <Link
                key={page.slug}
                href={page.slug === 'overview' ? '/docs' : `/docs/${page.slug}`}
                onClick={() => {
                  setQuery('')
                  setFocused(false)
                }}
                className="block border-b border-border/60 px-4 py-3 transition-colors last:border-b-0 hover:bg-lapis-soft/45"
              >
                <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wide text-lapis">{page.category}</span>
                <span className="mt-0.5 block text-sm font-semibold text-foreground">{page.title}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{page.description}</span>
              </Link>
            )) : (
              <p className="px-4 py-5 text-sm text-muted-foreground">No documentation matches &ldquo;{query.trim()}&rdquo;.</p>
            )
          ) : (
            <div className="p-2">
              <p className="px-2 pb-1.5 pt-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Popular guides
              </p>
              <div className="grid gap-0.5 sm:grid-cols-2">
                {POPULAR_DOCS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setFocused(false)}
                    className="rounded-md px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-lapis-soft/55 hover:text-lapis"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function DocsCodeBlock({ label, language, code }: { label: string; language: string; code: string }) {
  const [copied, setCopied] = React.useState(false)

  const copy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="my-6 overflow-hidden rounded-lg border border-border bg-surface-code text-zinc-100 shadow-sm">
      <div className="flex min-h-10 items-center justify-between gap-3 border-b border-paper/10 bg-[#2A2E37] px-3">
        <div className="flex min-w-0 items-center gap-2 text-xs">
          <span className="truncate font-mono font-medium text-zinc-200">{label}</span>
          <span className="shrink-0 rounded border border-zinc-700/80 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            {language}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-zinc-700/70 bg-zinc-900 px-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:bg-zinc-800 hover:text-paper"
          aria-label={`Copy ${label} code`}
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-6 text-zinc-100"><code>{code}</code></pre>
    </div>
  )
}

export function DocsToc({ headings }: { headings: Array<{ id: string; title: string }> }) {
  const [activeId, setActiveId] = React.useState<string>(headings[0]?.id ?? '')

  React.useEffect(() => {
    if (headings.length === 0) return
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting)
        if (visible?.target?.id) setActiveId(visible.target.id)
      },
      { rootMargin: '-88px 0px -65% 0px', threshold: 0.05 },
    )
    headings.forEach((heading) => {
      const el = document.getElementById(heading.id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [headings])

  if (headings.length === 0) return null

  return (
    <nav aria-label="On this page" className="mt-3 space-y-1 border-l border-border">
      {headings.map((heading) => {
        const active = heading.id === activeId
        return (
          <a
            key={heading.id}
            href={`#${heading.id}`}
            onClick={() => setActiveId(heading.id)}
            className={`-ml-px block border-l-2 py-1 pl-3 text-[13px] leading-5 transition-colors ${
              active
                ? 'border-lapis font-semibold text-lapis'
                : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
            }`}
          >
            {heading.title}
          </a>
        )
      })}
    </nav>
  )
}

export function DocsHelpful({ slug }: { slug: string }) {
  const [vote, setVote] = React.useState<'yes' | 'no' | null>(null)

  React.useEffect(() => {
    setVote(null)
  }, [slug])

  return (
    <div className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-raised/50 px-4 py-3.5">
      <p className="text-sm font-medium text-foreground">
        {vote === 'yes'
          ? 'Glad this helped. Thanks for building with feedbacks.dev.'
          : vote === 'no'
            ? 'Thanks for letting us know. Tell us what was missing.'
            : 'Was this page helpful?'}
      </p>
      {vote === null ? (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVote('yes')}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-lapis/60 hover:text-lapis"
          >
            <ThumbsUp className="h-3.5 w-3.5" />
            Yes
          </button>
          <button
            type="button"
            onClick={() => setVote('no')}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-lapis/60 hover:text-lapis"
          >
            <ThumbsDown className="h-3.5 w-3.5" />
            No
          </button>
        </div>
      ) : vote === 'no' ? (
        <a
          href={`mailto:pashaseenainc@gmail.com?subject=${encodeURIComponent(`Docs feedback: ${slug}`)}`}
          className="text-xs font-semibold text-lapis hover:underline"
        >
          Send docs feedback &rarr;
        </a>
      ) : null}
    </div>
  )
}
