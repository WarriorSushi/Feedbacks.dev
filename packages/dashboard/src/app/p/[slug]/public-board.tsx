'use client'

import * as React from 'react'
import Link from 'next/link'
import type { BoardAnnouncement } from '@/lib/public-board'
import {
  type BoardInfo,
  type FeedbackItem,
  type AdminComment,
  type BoardRecommendation,
  type PublicReleaseNoteItem,
  type ReportTarget,
  type SortMode,
  type FilterType,
  formatDate,
  readSetStorage,
  writeSetStorage,
} from '@/components/boards/board-types'
import { BoardBrandMark } from '@/components/boards/BoardCoverBanner'
import { BoardHero } from '@/components/boards/BoardHero'
import { BoardFilters } from '@/components/boards/BoardFilters'
import { BoardFeedbackList } from '@/components/boards/BoardFeedbackList'
import { BoardFeedbackCard } from '@/components/boards/BoardFeedbackCard'
import { BoardSubmitForm } from '@/components/boards/BoardSubmitForm'
import { BoardQuickVerifyModal } from '@/components/boards/BoardQuickVerifyModal'
import { BoardReportModal } from '@/components/boards/BoardReportModal'
import { BoardAnnouncements } from '@/components/boards/BoardAnnouncements'
import { BoardFooter } from '@/components/boards/BoardFooter'
import { publicEnv } from '@/lib/public-env'

export function PublicBoard({
  board,
  initialFeedback,
  initialUpdates = [],
  initialComments = [],
  initialAnnouncements = [],
  canModerate = false,
  viewerSignedIn = false,
  initialVerifiedEmail = null,
  initialFollowed = false,
  initialWatchedIds = [],
  recommendations = [],
  totalFeedback,
  pagination,
  captchaConfig = null,
  initialTab = 'requests',
}: {
  board: BoardInfo
  initialFeedback: FeedbackItem[]
  initialUpdates?: PublicReleaseNoteItem[]
  initialComments?: AdminComment[]
  initialAnnouncements?: BoardAnnouncement[]
  canModerate?: boolean
  viewerSignedIn?: boolean
  initialVerifiedEmail?: string | null
  initialFollowed?: boolean
  initialWatchedIds?: string[]
  recommendations?: BoardRecommendation[]
  totalFeedback: number
  pagination: { currentPage: number; pageCount: number }
  captchaConfig?: { provider: 'turnstile' | 'hcaptcha'; siteKey: string } | null
  initialTab?: 'requests' | 'changelog'
}) {
  const [boardTab, setBoardTab] = React.useState<'requests' | 'changelog'>(
    initialTab === 'changelog' && (board.branding.showChangelogTab !== false && (initialUpdates.length > 0 || canModerate))
      ? 'changelog'
      : 'requests',
  )
  const [feedback, setFeedback] = React.useState(initialFeedback)
  const [comments, setComments] = React.useState(initialComments)
  const [localTotalFeedback, setLocalTotalFeedback] = React.useState(totalFeedback)
  const [filter, setFilter] = React.useState<FilterType>('all')
  const [sort, setSort] = React.useState<SortMode>('votes')
  const [search, setSearch] = React.useState('')
  const [votedIds, setVotedIds] = React.useState<Set<string>>(new Set())
  const [watchedIds, setWatchedIds] = React.useState<Set<string>>(new Set(initialWatchedIds))
  const [followed, setFollowed] = React.useState(initialFollowed)
  const [votingId, setVotingId] = React.useState<string | null>(null)
  const [expandedId, setExpandedId] = React.useState<string | null>(null)
  const [showSubmit, setShowSubmit] = React.useState(false)
  const [verifiedEmail, setVerifiedEmail] = React.useState<string | null>(initialVerifiedEmail)
  const [verifyModal, setVerifyModal] = React.useState<{
    pendingAction: { type: 'vote'; feedbackId: string } | { type: 'submit' }
    initialEmail?: string
  } | null>(null)
  const [postVoteNudge, setPostVoteNudge] = React.useState<{ feedbackId: string } | null>(null)
  const [nudgeEmail, setNudgeEmail] = React.useState('')
  const [nudgeStatus, setNudgeStatus] = React.useState<'idle' | 'submitting' | 'done' | 'error'>('idle')
  const [nudgeMessage, setNudgeMessage] = React.useState('')
  const [nudgeDismissed, setNudgeDismissed] = React.useState(false)
  const [reportTarget, setReportTarget] = React.useState<ReportTarget | null>(null)
  const [justSubmitted, setJustSubmitted] = React.useState(false)
  const [replyDrafts, setReplyDrafts] = React.useState<Record<string, string>>({})
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [ready, setReady] = React.useState(false)
  const [showRecommendations, setShowRecommendations] = React.useState(false)
  const [voteError, setVoteError] = React.useState<string | null>(null)
  const [followLoading, setFollowLoading] = React.useState(false)
  const [actionError, setActionError] = React.useState<string | null>(null)
  const [actionErrorId, setActionErrorId] = React.useState<string | null>(null)
  const votesKey = `votes:${board.slug}`

  const commentsByFeedback = React.useMemo(() => {
    const map: Record<string, AdminComment[]> = {}
    comments.forEach((comment) => {
      if (!map[comment.feedback_id]) map[comment.feedback_id] = []
      map[comment.feedback_id].push(comment)
    })
    return map
  }, [comments])

  React.useEffect(() => {
    setVotedIds(readSetStorage(votesKey))
  }, [votesKey])

  React.useEffect(() => {
    setFeedback(initialFeedback)
  }, [initialFeedback])

  React.useEffect(() => {
    setComments(initialComments)
  }, [initialComments])

  React.useEffect(() => {
    setLocalTotalFeedback(totalFeedback)
  }, [totalFeedback])

  React.useEffect(() => {
    setReady(true)
  }, [])

  const totalVotes = React.useMemo(
    () => feedback.reduce((sum, item) => sum + item.vote_count, 0),
    [feedback],
  )

  const redirectToAuth = () => {
    const redirect = encodeURIComponent(`/p/${board.slug}`)
    window.location.href = `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/auth?redirect=${redirect}`
  }

  const toggleFollow = async () => {
    if (followLoading) return
    const previousFollowed = followed
    const following = !followed
    setFollowLoading(true)
    setActionError(null)
    setActionErrorId(null)
    setFollowed(following)
    try {
      const response = await fetch(`/api/boards/${board.slug}/follow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ following }),
      })

      if (response.status === 401) {
        setFollowed(previousFollowed)
        redirectToAuth()
        return
      }

      if (!response.ok) {
        setFollowed(previousFollowed)
        const payload = await response.json().catch(() => null)
        setActionError(payload?.error || 'The board follow could not be updated. Check your connection and try again.')
        return
      }
    } catch {
      setFollowed(previousFollowed)
      setActionError('The board follow could not be updated. Check your connection and try again.')
    } finally {
      setFollowLoading(false)
    }
  }

  const toggleWatched = async (feedbackId: string) => {
    if (busyId) return
    const previousWatched = new Set(watchedIds)
    const next = new Set(watchedIds)
    const watching = !next.has(feedbackId)
    if (watching) next.add(feedbackId)
    else next.delete(feedbackId)
    setBusyId(feedbackId)
    setActionError(null)
    setActionErrorId(null)
    setWatchedIds(next)
    try {
      const response = await fetch(`/api/boards/${board.slug}/watch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedback_id: feedbackId, watching }),
      })

      if (response.status === 401) {
        setWatchedIds(previousWatched)
        redirectToAuth()
        return
      }

      if (!response.ok) {
        setWatchedIds(previousWatched)
        const payload = await response.json().catch(() => null)
        setActionError(payload?.error || 'This watch could not be updated. Check your connection and try again.')
        setActionErrorId(feedbackId)
        return
      }
    } catch {
      setWatchedIds(previousWatched)
      setActionError('This watch could not be updated. Check your connection and try again.')
      setActionErrorId(feedbackId)
    } finally {
      setBusyId(null)
    }
  }

  const handleVote = async (feedbackId: string, options?: { bypassVerifyCheck?: boolean }) => {
    if (votingId) return
    if (board.require_email_to_vote && !verifiedEmail && !canModerate && !options?.bypassVerifyCheck) {
      setVerifyModal({ pendingAction: { type: 'vote', feedbackId } })
      return
    }
    const wasVoted = votedIds.has(feedbackId)
    const optimisticVoted = !wasVoted
    const delta = optimisticVoted ? 1 : -1

    setVotingId(feedbackId)
    setVoteError(null)
    setActionError(null)
    setActionErrorId(null)
    setVotedIds((curr) => {
      const next = new Set(curr)
      if (optimisticVoted) next.add(feedbackId)
      else next.delete(feedbackId)
      return next
    })
    setFeedback((curr) =>
      curr.map((entry) =>
        entry.id === feedbackId
          ? { ...entry, vote_count: Math.max(0, entry.vote_count + delta) }
          : entry,
      ),
    )

    try {
      const response = await fetch(`/api/boards/${board.slug}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedback_id: feedbackId }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setFeedback((curr) =>
          curr.map((entry) =>
            entry.id === feedbackId
              ? { ...entry, vote_count: Math.max(0, entry.vote_count - delta) }
              : entry,
          ),
        )
        setVotedIds((curr) => {
          const next = new Set(curr)
          if (wasVoted) next.add(feedbackId)
          else next.delete(feedbackId)
          return next
        })
        if (response.status === 401 && data.code === 'email_verification_required') {
          setVerifyModal({ pendingAction: { type: 'vote', feedbackId } })
          return
        }
        setVoteError(data.error || 'Your vote could not be saved. Please try again.')
        return
      }
      const serverVoted = Boolean(data.voted)
      if (serverVoted !== optimisticVoted) {
        const reconcileDelta = serverVoted ? 1 : -1
        setFeedback((curr) =>
          curr.map((entry) =>
            entry.id === feedbackId
              ? { ...entry, vote_count: Math.max(0, entry.vote_count - delta + reconcileDelta) }
              : entry,
          ),
        )
      }
      setVotedIds((curr) => {
        const next = new Set(curr)
        if (serverVoted) next.add(feedbackId)
        else next.delete(feedbackId)
        writeSetStorage(votesKey, next)
        return next
      })
      if (
        serverVoted &&
        !verifiedEmail &&
        !viewerSignedIn &&
        !nudgeDismissed &&
        !board.require_email_to_vote
      ) {
        setPostVoteNudge({ feedbackId })
        setNudgeStatus('idle')
        setNudgeMessage('')
      }
    } catch {
      setFeedback((curr) =>
        curr.map((entry) =>
          entry.id === feedbackId
            ? { ...entry, vote_count: Math.max(0, entry.vote_count - delta) }
            : entry,
        ),
      )
      setVotedIds((curr) => {
        const next = new Set(curr)
        if (wasVoted) next.add(feedbackId)
        else next.delete(feedbackId)
        return next
      })
      setVoteError('Your vote could not be saved. Check your connection and try again.')
    } finally {
      setVotingId(null)
    }
  }

  const handleNudgeSubscribe = async (event: React.FormEvent) => {
    event.preventDefault()
    const clean = nudgeEmail.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setNudgeStatus('error')
      setNudgeMessage('Enter a valid email address.')
      return
    }
    setNudgeStatus('submitting')
    setNudgeMessage('')
    // Open the quick verify modal when a captcha is active or visitor wants verified identity
    if (captchaConfig) {
      setPostVoteNudge(null)
      setNudgeDismissed(true)
      setVerifyModal({
        pendingAction: { type: 'vote', feedbackId: postVoteNudge?.feedbackId || '' },
        initialEmail: clean,
      })
      return
    }
    try {
      const response = await fetch(`/api/boards/${board.slug}/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setNudgeStatus('error')
        setNudgeMessage(data.error || 'Could not subscribe right now.')
        return
      }
      setNudgeStatus('done')
      setNudgeMessage('Subscribed! We will email you when updates ship.')
      setNudgeEmail('')
      setNudgeDismissed(true)
      window.setTimeout(() => setPostVoteNudge(null), 3000)
    } catch {
      setNudgeStatus('error')
      setNudgeMessage('Network error. Please try again.')
    }
  }

  const refreshBoard = async () => {
    try {
      const response = await fetch(`/api/boards/${board.slug}`)
      if (!response.ok) return
      const data = await response.json()
      if (data.feedback) setFeedback(data.feedback)
      if (data.comments) setComments(data.comments)
    } catch {
      // Non-blocking refresh after submission
    }
  }

  const handleSubmitted = async () => {
    setShowSubmit(false)
    setJustSubmitted(true)
    setLocalTotalFeedback((count) => count + 1)
    setTimeout(() => setJustSubmitted(false), 4000)
    await refreshBoard()
  }

  const handleReplySubmit = async (feedbackId: string) => {
    const draft = replyDrafts[feedbackId]?.trim()
    if (!draft) return
    setBusyId(feedbackId)
    setActionError(null)
    setActionErrorId(null)
    try {
      const response = await fetch(`/api/boards/${board.slug}/comment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedback_id: feedbackId, content: draft }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Failed to post reply')
      setComments((prev) => [
        ...prev,
        {
          id: data.comment.id,
          feedback_id: feedbackId,
          content: data.comment.content,
          created_at: data.comment.created_at,
        },
      ])
      setReplyDrafts((prev) => ({ ...prev, [feedbackId]: '' }))
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The public reply could not be posted. Try again.')
      setActionErrorId(feedbackId)
    } finally {
      setBusyId(null)
    }
  }

  const handleModeration = async (
    feedbackId: string,
    action: 'status' | 'hide',
    value?: string,
  ) => {
    setBusyId(feedbackId)
    setActionError(null)
    setActionErrorId(null)
    try {
      const response = await fetch(`/api/boards/${board.slug}/moderate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedback_id: feedbackId, action, value }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Failed to update board item')
        if (action === 'hide') {
          setFeedback((prev) => prev.filter((entry) => entry.id !== feedbackId))
          setLocalTotalFeedback((count) => Math.max(0, count - 1))
        } else if (action === 'status' && value)
        setFeedback((prev) =>
          prev.map((entry) =>
            entry.id === feedbackId ? { ...entry, status: value } : entry,
          ),
        )
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'This board item could not be updated. Try again.')
      setActionErrorId(feedbackId)
    } finally {
      setBusyId(null)
    }
  }

  const filtered = React.useMemo(() => {
    let items = feedback
    if (filter !== 'all') items = items.filter((entry) => entry.type === filter)
    if (search.trim()) {
      const query = search.toLowerCase()
      items = items.filter((entry) => entry.message.toLowerCase().includes(query))
    }
    const next = [...items]
    if (sort === 'votes') next.sort((a, b) => b.vote_count - a.vote_count)
    else if (sort === 'newest')
      next.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      )
    else {
      const order: Record<string, number> = {
        in_progress: 0,
        planned: 1,
        reviewed: 2,
        new: 3,
        closed: 4,
      }
      next.sort((a, b) => (order[a.status] ?? 5) - (order[b.status] ?? 5))
    }
    return next
  }, [feedback, filter, search, sort])

  const uniqueRecommendations = React.useMemo(() => {
    const seen = new Set<string>([board.slug])
    return recommendations.filter((entry) => {
      const signature = `${entry.title.trim().toLowerCase()}::${entry.description.trim().toLowerCase()}`
      if (seen.has(entry.slug) || seen.has(signature)) return false
      seen.add(entry.slug)
      seen.add(signature)
      return true
    })
  }, [board.slug, recommendations])

  const showChangelogTab =
    board.branding.showChangelogTab !== false && (initialUpdates.length > 0 || canModerate)

  return (
    <div
      data-public-board
      data-public-board-ready={ready ? 'true' : 'false'}
      className="public-board-shell min-h-screen bg-surface-canvas text-foreground"
    >
      {board.customCss ? <style>{board.customCss}</style> : null}
      {viewerSignedIn && (
        <div className={`sticky top-0 z-30 border-b-[1.2px] border-border bg-card px-4 py-2 ${canModerate ? '' : 'md:hidden'}`}>
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 font-mono text-xs">
            <span className="font-semibold text-foreground">
              {canModerate ? 'Moderator view · Signed in as board owner' : 'Signed in to feedbacks.dev'}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/dashboard"
                className="border border-border bg-background px-3 py-1 font-semibold text-foreground transition-colors hover:bg-flamingo hover:text-ink md:hidden"
              >
                Dashboard
              </Link>
              <Link
                href="/dashboard/boards"
                className="border border-border bg-background px-3 py-1 font-semibold text-foreground transition-colors hover:bg-flamingo hover:text-ink md:hidden"
              >
                Public boards
              </Link>
              {canModerate && (
                <Link
                  href={`/projects/${board.projectId}/board`}
                  className="border border-border bg-primary px-3 py-1 font-bold text-primary-foreground transition-colors hover:bg-flamingo hover:text-ink"
                >
                  Manage board
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
      <BoardHero
        board={board}
        feedbackCount={localTotalFeedback}
        totalVotes={totalVotes}
        changelogCount={initialUpdates.length}
        canModerate={canModerate}
        followed={followed}
        followLoading={followLoading}
        projectId={board.projectId}
        viewerSignedIn={viewerSignedIn}
        captchaConfig={captchaConfig}
        onSubmitClick={() => {
          if (board.require_email_to_vote && !verifiedEmail && !canModerate) {
            setVerifyModal({ pendingAction: { type: 'submit' } })
            return
          }
          setShowSubmit(true)
        }}
        onToggleFollow={() => void toggleFollow()}
      />

      <div className="mx-auto max-w-4xl px-4 pb-20 pt-5 sm:px-6 sm:py-6">
        {justSubmitted && (
          <div className="mb-4 border border-live bg-live/10 px-3.5 py-2.5 font-mono text-xs font-semibold text-emerald-800 dark:text-live">
            Thanks. Your post is now on the board.
          </div>
        )}

        {actionError && (
          <div role="alert" aria-live="assertive" className="mb-4 flex items-start justify-between gap-3 border border-destructive bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
            <span>{actionError}</span>
            <button type="button" className="shrink-0 font-semibold underline underline-offset-2" onClick={() => { setActionError(null); setActionErrorId(null) }}>Dismiss</button>
          </div>
        )}

        <div className="space-y-4">
          <BoardAnnouncements announcements={initialAnnouncements} />

          {showChangelogTab && (
            <div role="tablist" aria-label="Public board sections" className="flex items-center gap-1 border-b border-border">
              <button
                type="button"
                role="tab"
                aria-selected={boardTab === 'requests'}
                onClick={() => setBoardTab('requests')}
                className={`border-b-2 px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-[0.06em] transition-colors ${
                  boardTab === 'requests'
                    ? 'border-lapis text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                Ideas &amp; Bugs ({localTotalFeedback})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={boardTab === 'changelog'}
                onClick={() => setBoardTab('changelog')}
                className={`border-b-2 px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-[0.06em] transition-colors ${
                  boardTab === 'changelog'
                    ? 'border-lapis text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                Changelog ({initialUpdates.length})
              </button>
            </div>
          )}

          {boardTab === 'changelog' && showChangelogTab ? (
            <section aria-label="Published changelog updates" className="space-y-3">
              {initialUpdates.length === 0 ? (
                <div className="border border-border bg-card p-6 text-center shadow-[var(--shadow-card)]">
                  <p className="text-sm font-semibold text-foreground">No published release notes yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Publish a release note in Updates to automatically display it here.
                  </p>
                </div>
              ) : (
                initialUpdates.map((note) => (
                  <article key={note.id} className="border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
                      <span className="border border-live/35 bg-live/15 px-1.5 py-0.5 font-semibold uppercase text-emerald-800 dark:text-live">
                        {note.versionLabel || 'Shipped'}
                      </span>
                      <span>{formatDate(note.publishedAt)}</span>
                    </div>
                    <h3 className="mt-2 break-words [overflow-wrap:anywhere] font-display text-lg font-bold tracking-tight text-foreground">
                      {note.title}
                    </h3>
                    <p className="mt-1.5 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm leading-6 text-muted-foreground">{note.summary}</p>
                    {note.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={note.imageUrl}
                        alt={note.imageAlt || note.title}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none'
                        }}
                        className="mt-3 max-h-72 max-w-full w-auto border border-border object-contain"
                      />
                    )}
                    {note.highlights.length > 0 && (
                      <ul className="mt-3 list-disc space-y-1 pl-5 text-xs leading-5 text-foreground/90">
                        {note.highlights.map((h, i) => (
                          <li key={i} className="break-words [overflow-wrap:anywhere]">{h}</li>
                        ))}
                      </ul>
                    )}
                    {(() => {
                      const ctas = note.ctas && note.ctas.length > 0
                        ? note.ctas
                        : note.ctaUrl && note.ctaLabel
                          ? [{ label: note.ctaLabel, url: note.ctaUrl }]
                          : []
                      if (ctas.length === 0) return null
                      return (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {ctas.map((cta, idx) => (
                            <a
                              key={`${cta.url}-${idx}`}
                              href={cta.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={idx === 0
                                ? 'inline-flex h-8 items-center border border-primary bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-95'
                                : 'inline-flex h-8 items-center border border-border bg-surface-raised px-3 text-xs font-semibold text-foreground hover:border-lapis'}
                            >
                              {cta.label}
                            </a>
                          ))}
                        </div>
                      )
                    })()}
                  </article>
                ))
              )}
            </section>
          ) : (
          <section aria-label="Public feedback requests">
            <BoardFilters
              showTypes={board.show_types}
              filter={filter}
              sort={sort}
              search={search}
              onFilterChange={setFilter}
              onSortChange={setSort}
              onSearchChange={setSearch}
            />

            {voteError && (
              <div className="mt-2.5 border border-destructive bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
                {voteError}
              </div>
            )}

            {postVoteNudge && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 border border-border bg-card px-3.5 py-2.5 shadow-[var(--shadow-card)]">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-foreground">
                    Upvoted! Want a heads-up when this ships?
                  </p>
                  {nudgeMessage && (
                    <p
                      className={`mt-0.5 text-xs ${
                        nudgeStatus === 'error' ? 'text-destructive' : 'text-emerald-800 dark:text-live'
                      }`}
                    >
                      {nudgeMessage}
                    </p>
                  )}
                </div>
                {nudgeStatus !== 'done' && (
                  <form onSubmit={handleNudgeSubscribe} className="flex flex-wrap items-center gap-2">
                    <input
                      type="email"
                      value={nudgeEmail}
                      onChange={(event) => setNudgeEmail(event.target.value)}
                      placeholder="you@company.com"
                      aria-label="Email for shipped notifications"
                      className="h-8 w-48 rounded-none border border-border bg-background px-2.5 text-xs text-foreground outline-none focus:border-foreground"
                    />
                    <button
                      type="submit"
                      disabled={nudgeStatus === 'submitting'}
                      className="h-8 border border-border bg-primary px-3 font-mono text-[11px] font-bold uppercase tracking-[0.05em] text-primary-foreground transition-colors hover:bg-flamingo hover:text-ink disabled:opacity-60"
                    >
                      {nudgeStatus === 'submitting' ? 'Saving...' : 'Notify me'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPostVoteNudge(null)
                        setNudgeDismissed(true)
                      }}
                      className="font-mono text-[11px] text-muted-foreground hover:text-foreground"
                    >
                      No thanks
                    </button>
                  </form>
                )}
              </div>
            )}

            <h2 className="sr-only">Feedback requests</h2>
            <BoardFeedbackList
              emptyTitle={board.branding.emptyStateTitle || 'No public requests yet'}
              emptyDescription={
                board.branding.emptyStateDescription ||
                'Be the first person to submit something the team can respond to publicly.'
              }
              searchQuery={search}
              isEmpty={filtered.length === 0}
            >
              {filtered.map((item) => (
                <BoardFeedbackCard
                  key={item.id}
                  item={item}
                  comments={commentsByFeedback[item.id] || []}
                  isExpanded={expandedId === item.id}
                  voted={votedIds.has(item.id)}
                  watched={watchedIds.has(item.id)}
                  voting={votingId === item.id}
                  canModerate={canModerate}
                  canWatchUpdates={viewerSignedIn}
                  density={board.branding.cardDensity || 'compact'}
                  replyDraft={replyDrafts[item.id] || ''}
                  busy={busyId === item.id}
                  actionError={actionErrorId === item.id ? actionError : null}
                  onVote={() => handleVote(item.id)}
                  onToggle={() => setExpandedId(expandedId === item.id ? null : item.id)}
                  onToggleWatch={() => void toggleWatched(item.id)}
                  onOpenReport={() =>
                    setReportTarget({ type: 'feedback', feedbackId: item.id })
                  }
                  onReplyDraftChange={(value) =>
                    setReplyDrafts((prev) => ({ ...prev, [item.id]: value }))
                  }
                  onReplySubmit={() => void handleReplySubmit(item.id)}
                  onStatusChange={(status) =>
                    void handleModeration(item.id, 'status', status)
                  }
                  onHide={() => void handleModeration(item.id, 'hide')}
                />
              ))}
            </BoardFeedbackList>

            {pagination.pageCount > 1 && (
              <nav className="mt-4 flex items-center justify-between gap-3 border border-border bg-card px-3.5 py-2.5" aria-label="Feedback pages">
                {pagination.currentPage > 1 ? (
                  <Link
                    href={`/p/${board.slug}${pagination.currentPage === 2 ? '' : `?page=${pagination.currentPage - 1}`}`}
                    className="inline-flex min-h-8 items-center border border-border bg-surface-raised px-3 text-xs font-semibold hover:border-lapis"
                  >
                    Previous
                  </Link>
                ) : <span />}
                <p className="text-xs text-muted-foreground">
                  Page <span className="font-semibold text-foreground">{pagination.currentPage}</span> of {pagination.pageCount}
                </p>
                {pagination.currentPage < pagination.pageCount ? (
                  <Link
                    href={`/p/${board.slug}?page=${pagination.currentPage + 1}`}
                    className="inline-flex min-h-8 items-center border border-border bg-surface-raised px-3 text-xs font-semibold hover:border-lapis"
                  >
                    Next
                  </Link>
                ) : <span />}
              </nav>
            )}
          </section>
          )}

          {uniqueRecommendations.length > 0 && (
            <section className="pt-2">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  More public product boards
                </h2>
                {uniqueRecommendations.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowRecommendations((value) => !value)}
                    aria-expanded={showRecommendations}
                    className="text-xs font-semibold text-lapis hover:underline"
                  >
                    {showRecommendations ? 'Show fewer' : 'View all'}
                  </button>
                )}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {(showRecommendations ? uniqueRecommendations : uniqueRecommendations.slice(0, 4)).map(
                  (entry) => (
                    <Link
                      key={entry.slug}
                      href={`/p/${entry.slug}`}
                      className="flex items-center gap-3 border border-border bg-card p-3 shadow-[var(--shadow-card)] transition-colors hover:border-lapis/55"
                    >
                      <BoardBrandMark branding={entry.branding} name={entry.displayName || entry.title} size="sm" />
                      <div className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-foreground">
                          {entry.displayName || entry.title}
                        </span>
                        <span className="mt-0.5 block line-clamp-1 text-xs text-muted-foreground">
                          {entry.description}
                        </span>
                      </div>
                    </Link>
                  ),
                )}
              </div>
            </section>
          )}

          <BoardFooter canModerate={canModerate} projectId={board.projectId} slug={board.slug} hidePoweredBy={board.hidePoweredBy} />
        </div>
      </div>

      {showSubmit && (
        <BoardSubmitForm
          slug={board.slug}
          showTypes={board.show_types}
          initialVotedIds={votedIds}
          verifiedEmail={verifiedEmail}
          captchaConfig={captchaConfig}
          onClose={() => setShowSubmit(false)}
          onSubmitted={() => void handleSubmitted()}
          onVotedExisting={(feedbackId, voted) => {
            setFeedback((prev) =>
              prev.map((entry) =>
                entry.id === feedbackId
                  ? { ...entry, vote_count: Math.max(0, entry.vote_count + (voted ? 1 : -1)) }
                  : entry,
              ),
            )
            const next = new Set(votedIds)
            if (voted) next.add(feedbackId)
            else next.delete(feedbackId)
            setVotedIds(next)
            writeSetStorage(votesKey, next)
          }}
        />
      )}
      {verifyModal && (
        <BoardQuickVerifyModal
          slug={board.slug}
          boardName={board.displayName || board.title || board.slug}
          actionLabel={verifyModal.pendingAction.type === 'vote' ? 'vote on this request' : 'post to this board'}
          initialEmail={verifyModal.initialEmail}
          onClose={() => setVerifyModal(null)}
          onVerified={(nextEmail) => {
            const pending = verifyModal.pendingAction
            setVerifiedEmail(nextEmail)
            setVerifyModal(null)
            if (pending.type === 'submit') {
              setShowSubmit(true)
            } else if (pending.type === 'vote' && pending.feedbackId && !votedIds.has(pending.feedbackId)) {
              void handleVote(pending.feedbackId, { bypassVerifyCheck: true })
            }
          }}
        />
      )}
      {reportTarget && (
        <BoardReportModal
          slug={board.slug}
          target={reportTarget}
          captchaConfig={captchaConfig}
          onClose={() => setReportTarget(null)}
        />
      )}
    </div>
  )
}
