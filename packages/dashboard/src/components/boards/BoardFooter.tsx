'use client'

import Link from 'next/link'
import { BrandWordmark } from '@/components/brand-wordmark'

interface BoardFooterProps {
  canModerate: boolean
  projectId: string
}

export function BoardFooter({ canModerate, projectId }: BoardFooterProps) {
  return (
    <footer className="border border-border bg-card px-4 py-4 shadow-[var(--shadow-card)]">
      <div className="flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="https://www.feedbacks.dev"
          className="font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <span>Powered by</span>
            <BrandWordmark markClassName="h-4 w-4" dotClassName="text-current" />
            <span>Install feedback first. Publish boards when ready.</span>
          </span>
        </Link>
        {canModerate && (
          <Link
            href={`/projects/${projectId}?tab=board`}
            className="font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Manage board
          </Link>
        )}
      </div>
    </footer>
  )
}
