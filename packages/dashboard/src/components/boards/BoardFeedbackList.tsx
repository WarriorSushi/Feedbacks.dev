'use client'

import * as React from 'react'
import { AsciiEmptyArt } from '@/components/ui/ascii-art'

interface BoardFeedbackListProps {
  children: React.ReactNode
  emptyTitle: string
  emptyDescription: string
  searchQuery: string
  isEmpty: boolean
}

export function BoardFeedbackList({
  children,
  emptyTitle,
  emptyDescription,
  searchQuery,
  isEmpty,
}: BoardFeedbackListProps) {
  if (isEmpty) {
    return (
      <div className="mt-2.5 flex flex-col items-center border border-border bg-card px-6 py-10 text-center shadow-[var(--shadow-card)]">
        <AsciiEmptyArt variant="boards" className="mb-3" />
        <h2 className="text-base font-semibold text-foreground">{emptyTitle}</h2>
        <p className="mt-1.5 max-w-md text-xs leading-5 text-muted-foreground">
          {searchQuery.trim()
            ? `No results for "${searchQuery}". Try another search or clear the filters.`
            : emptyDescription}
        </p>
      </div>
    )
  }

  return <div className="mt-2.5 space-y-2">{children}</div>
}
