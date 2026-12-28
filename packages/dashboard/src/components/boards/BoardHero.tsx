'use client'

import Link from 'next/link'
import { ArrowLeft, ArrowUpRight, Bell, BellOff, ExternalLink, Loader2, MessageSquarePlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { BoardInfo } from './board-types'

interface BoardHeroProps {
  board: BoardInfo
  feedbackCount: number
  totalVotes: number
  canModerate: boolean
  followed: boolean
  followLoading: boolean
  projectId: string
  viewerSignedIn?: boolean
  onSubmitClick: () => void
  onToggleFollow: () => void
}

function getWebsiteHost(url: string | undefined) {
  if (!url) return null
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return null
  }
}

export function BoardHero({
  board,
  feedbackCount,
  totalVotes,
  canModerate,
  followed,
  followLoading,
  projectId,
  viewerSignedIn = false,
  onSubmitClick,
  onToggleFollow,
}: BoardHeroProps) {
  const displayTitle =
    board.displayName || board.branding.heroTitle || board.title || 'Public feedback board'
  const heroDescription =
    board.branding.heroDescription ||
    board.description ||
    'Share an idea or bug. Vote for things you want. See what the team says next.'
  const categories = board.branding.categories?.slice(0, 4) || []
  const websiteHost = getWebsiteHost(board.branding.websiteUrl)
  const submissionLabel = board.allow_submissions ? 'Anyone can post' : 'Read only'
  const allBoardsHref = viewerSignedIn ? '/dashboard/boards' : '/boards'

  return (
    <section className="relative overflow-hidden border-b-[1.2px] border-border bg-background">
      {/* V3 Flamingo top rail */}
      <div className="v3-flamingo-desktop border-b-[1.2px] border-ink px-4 py-2 text-ink sm:px-6">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 font-mono text-[11px] font-semibold uppercase tracking-[0.08em]">
          <div className="flex items-center gap-2.5">
            <Link
              href={allBoardsHref}
              prefetch={false}
              className="inline-flex items-center gap-1.5 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All boards
            </Link>
            <span className="opacity-50">/</span>
            <span>{board.branding.heroEyebrow || 'Public board'}</span>
          </div>
          {canModerate && (
            <Link
              href={`/projects/${projectId}?tab=board`}
              className="inline-flex items-center gap-1 border border-ink bg-paper px-2 py-0.5 text-[10px] font-bold text-ink hover:bg-ink hover:text-paper"
            >
              Manage
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      </div>

      <div className="relative mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-11">
        <div className="min-w-0">
          <div className="mb-5 flex h-12 w-12 items-center justify-center border-[1.2px] border-border bg-flamingo text-xl font-bold text-ink shadow-[3px_3px_0_#1E1E1E]" aria-hidden="true">
            {board.branding.logoEmoji || displayTitle.slice(0, 1).toUpperCase()}
          </div>
          <h1 className="max-w-3xl font-display text-3xl font-bold leading-[0.98] tracking-[-0.04em] text-foreground sm:text-5xl">
            {displayTitle}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
            {heroDescription}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3 font-mono text-xs uppercase tracking-[0.04em] text-muted-foreground">
            <span className="border border-border bg-card px-2.5 py-1 text-foreground">
              <strong className="font-bold">{feedbackCount}</strong> requests
            </span>
            <span className="border border-border bg-card px-2.5 py-1 text-foreground">
              <strong className="font-bold">{totalVotes}</strong> votes
            </span>
            <span className="inline-flex items-center gap-1.5 border border-border/50 bg-surface-raised px-2.5 py-1 text-foreground">
              <span className="h-1.5 w-1.5 bg-live" />
              {submissionLabel}
            </span>
            {board.branding.tagline && <span>{board.branding.tagline}</span>}
          </div>

          {(categories.length > 0 || websiteHost) && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {categories.map((category) => (
                <span
                  key={category}
                  className="inline-flex border border-border/60 bg-surface-raised px-2 py-0.5 font-mono text-[11px] uppercase text-muted-foreground"
                >
                  {category}
                </span>
              ))}
              {board.branding.websiteUrl && websiteHost && (
                <a
                  href={board.branding.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground hover:underline"
                >
                  {websiteHost}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}
        </div>

        {board.allow_submissions && (
          <div className="mt-6 border border-border/40 bg-surface-raised px-4 py-3 font-mono text-[11px] leading-5 text-muted-foreground">
            Posts are public and moderated by {displayTitle}. Do not include passwords, private customer data, or security reports.{' '}
            <Link href="/privacy" className="font-semibold text-foreground underline underline-offset-4">
              How data is handled
            </Link>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 border-t border-border/30 pt-5 sm:flex-row sm:items-center">
          {board.allow_submissions && (
            <Button onClick={onSubmitClick} className="gap-2 font-mono text-xs uppercase tracking-[0.06em]">
              Share an idea or bug
              <MessageSquarePlus className="h-4 w-4" />
            </Button>
          )}
          <Button
            type="button"
            variant={followed ? 'outline' : 'secondary'}
            onClick={onToggleFollow}
            disabled={followLoading}
            className="gap-2 font-mono text-xs uppercase tracking-[0.06em]"
          >
            {followLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : followed ? (
              <BellOff className="h-4 w-4" />
            ) : (
              <Bell className="h-4 w-4" />
            )}
            {followed ? 'Following' : 'Get board updates'}
          </Button>
          <p className="text-xs leading-5 text-muted-foreground sm:ml-2">
            Vote for an idea if it is already here. Add a new one if it is not.
          </p>
        </div>
      </div>
    </section>
  )
}
