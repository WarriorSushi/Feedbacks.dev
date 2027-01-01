'use client'

import Link from 'next/link'
import { BrandWordmark } from '@/components/brand-wordmark'

interface BoardFooterProps {
  canModerate: boolean
  projectId: string
  hidePoweredBy?: boolean
}

export function BoardFooter({ canModerate, projectId, hidePoweredBy = false }: BoardFooterProps) {
  if (hidePoweredBy && !canModerate) return null

  return (
    <footer className="border border-border bg-card px-4 py-3 shadow-[var(--shadow-card)]">
      <div className="flex flex-col gap-2 text-xs sm:flex-row sm:items-center sm:justify-between">
        {!hidePoweredBy ? (
          <Link
            href="https://www.feedbacks.dev"
            className="font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <span>Powered by</span>
              <BrandWordmark markClassName="h-3.5 w-3.5" dotClassName="text-current" />
              <span>· Feedback, roadmaps, and 36-tool AI MCP.</span>
            </span>
          </Link>
        ) : (
          <span className="text-muted-foreground">Moderator shortcuts</span>
        )}
        {canModerate && (
          <Link
            href={`/projects/${projectId}/board`}
            className="font-medium text-lapis transition-colors hover:underline"
          >
            Manage board
          </Link>
        )}
      </div>
    </footer>
  )
}
