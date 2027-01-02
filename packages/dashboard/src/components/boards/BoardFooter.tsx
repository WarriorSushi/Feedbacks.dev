'use client'

import Link from 'next/link'
import { BrandWordmark } from '@/components/brand-wordmark'

interface BoardFooterProps {
  canModerate: boolean
  projectId: string
  slug: string
  hidePoweredBy?: boolean
}

export function BoardFooter({ canModerate, projectId, slug, hidePoweredBy = false }: BoardFooterProps) {
  if (hidePoweredBy && !canModerate) return null

  const campaign = encodeURIComponent(slug || 'board')
  const badgeHref = `https://www.feedbacks.dev/?utm_source=public_board&utm_medium=powered_by&utm_campaign=${campaign}`
  const ctaHref = `https://www.feedbacks.dev/?utm_source=public_board&utm_medium=powered_by_cta&utm_campaign=${campaign}`

  return (
    <footer className="border border-border bg-card px-4 py-3 shadow-[var(--shadow-card)]">
      <div className="flex flex-col gap-2 text-xs sm:flex-row sm:items-center sm:justify-between">
        {!hidePoweredBy ? (
          <a
            href={badgeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <span>Powered by{' '}</span>
              <BrandWordmark markClassName="h-3.5 w-3.5" dotClassName="text-current" />
              <span>{' '}· Feedbacks, roadmaps, and 36-tool AI MCP.</span>
            </span>
          </a>
        ) : (
          <span className="text-muted-foreground">Moderator shortcuts</span>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {!hidePoweredBy && !canModerate ? (
            <a
              href={ctaHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center border border-border bg-surface-raised px-2.5 py-1 font-mono text-[11px] font-semibold text-foreground transition-colors hover:border-lapis hover:text-lapis"
            >
              Launch a free board &rarr;
            </a>
          ) : null}
          {canModerate ? (
            <Link
              href={`/projects/${projectId}/board`}
              className="font-medium text-lapis transition-colors hover:underline"
            >
              Manage board
            </Link>
          ) : null}
        </div>
      </div>
    </footer>
  )
}
