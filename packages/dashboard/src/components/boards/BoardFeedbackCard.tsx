'use client'

import { ArrowUp, MessageSquareQuote, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  typeConfig,
  statusConfig,
  getTitle,
  getDescription,
  getFullDescription,
  relativeTime,
  type FeedbackItem,
  type AdminComment,
} from './board-types'

function UpvoteButton({
  count,
  voted,
  onClick,
  loading,
}: {
  count: number
  voted: boolean
  onClick: () => void
  loading: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      aria-pressed={voted}
      className={cn(
        'flex w-14 shrink-0 cursor-pointer flex-col items-center justify-center border border-border px-2 py-2.5 text-sm transition-all active:scale-[0.96] sm:w-[60px]',
        voted
          ? 'bg-flamingo text-ink shadow-[2px_2px_0_#1E1E1E]'
          : 'bg-background text-foreground hover:border-lapis/60 hover:bg-lapis-soft/45',
        loading && 'cursor-not-allowed opacity-60',
      )}
    >
      <ArrowUp className="h-4 w-4" />
      <span className="mt-1 font-display text-base font-bold tabular-nums">{count}</span>
      <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.06em] opacity-75">votes</span>
    </button>
  )
}

interface BoardFeedbackCardProps {
  item: FeedbackItem
  comments: AdminComment[]
  isExpanded: boolean
  voted: boolean
  watched: boolean
  voting: boolean
  canModerate: boolean
  canWatchUpdates: boolean
  replyDraft: string
  busy: boolean
  actionError?: string | null
  onVote: () => void
  onToggle: () => void
  onToggleWatch: () => void
  onOpenReport: () => void
  onReplyDraftChange: (value: string) => void
  onReplySubmit: () => void
  onStatusChange: (status: string) => void
  onHide: () => void
}

export function BoardFeedbackCard({
  item,
  comments,
  isExpanded,
  voted,
  watched,
  voting,
  canModerate,
  canWatchUpdates,
  replyDraft,
  busy,
  actionError,
  onVote,
  onToggle,
  onToggleWatch,
  onOpenReport,
  onReplyDraftChange,
  onReplySubmit,
  onStatusChange,
  onHide,
}: BoardFeedbackCardProps) {
  const type = item.type ? typeConfig[item.type] : null
  const status = statusConfig[item.status] || statusConfig.new
  const details = getFullDescription(item.message)
  const replyCount = comments.length
  const threadLabel =
    replyCount > 0
      ? `View ${replyCount === 1 ? 'team reply' : 'team replies'}`
      : 'View request'

  return (
    <article
      id={`feedback-${item.id}`}
      className={cn(
        'border-b border-border/35 py-5 transition-colors last:border-b-0',
        isExpanded ? 'bg-surface-soft px-3' : 'hover:bg-surface-raised/50',
      )}
    >
      <div className="flex items-start gap-4">
        <UpvoteButton count={item.vote_count} voted={voted} onClick={onVote} loading={voting} />

        <div className="min-w-0 flex-1">
          <button type="button" onClick={onToggle} className="w-full text-left">
            <h3 className="font-display text-lg font-bold leading-snug tracking-[-0.02em] text-foreground">
              {getTitle(item.message)}
            </h3>
            {!isExpanded && getDescription(item.message) && (
              <p className="mt-1.5 max-w-3xl text-sm leading-6 text-muted-foreground">
                {getDescription(item.message)}
              </p>
            )}
          </button>

          <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-2 font-mono text-[11px] text-muted-foreground">
            {type && (
              <span
                className={cn(
                  'inline-flex border px-2 py-0.5 font-semibold uppercase tracking-[0.04em]',
                  type.tone,
                )}
              >
                {type.label}
              </span>
            )}
            <span
              className={cn(
                'inline-flex border px-2 py-0.5 font-semibold uppercase tracking-[0.04em]',
                status.tone,
              )}
            >
              {status.label}
            </span>
            {replyCount > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                <MessageSquareQuote className="h-3.5 w-3.5" />
                {replyCount} {replyCount === 1 ? 'team reply' : 'team replies'}
              </span>
            )}
            <span>{relativeTime(item.created_at)}</span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4 font-mono text-xs">
            <button
              type="button"
              onClick={onToggle}
              className="font-semibold text-muted-foreground transition-colors hover:text-foreground hover:underline"
            >
              {isExpanded ? 'Collapse thread' : threadLabel}
            </button>
            <button
              type="button"
              onClick={onOpenReport}
              className="inline-flex items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Report post
            </button>
            {canWatchUpdates && (
              <button
                type="button"
                onClick={onToggleWatch}
                className={cn(
                  'font-semibold transition-colors',
                  watched ? 'text-live' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {watched ? 'Watching' : 'Watch updates'}
              </button>
            )}
          </div>

          {isExpanded && (
            <div className="mt-4 space-y-4 border-t border-border/35 pt-4">
              {details && (
                <p className="whitespace-pre-wrap text-sm leading-7 text-foreground/85">
                  {details}
                </p>
              )}

              {comments.length > 0 && (
                <div className="space-y-3">
                  {comments.map((comment) => (
                    <div
                      key={comment.id}
                      className="border border-border bg-card px-4 py-4 shadow-[2px_2px_0_oklch(var(--border))]"
                    >
                      <div className="flex items-center justify-between gap-3 font-mono">
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-foreground">
                          Team reply
                        </p>
                        <span className="text-[11px] text-muted-foreground">
                          {relativeTime(comment.created_at)}
                        </span>
                      </div>
                      <p className="mt-2.5 whitespace-pre-wrap text-sm leading-7 text-foreground/85">
                        {comment.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {canModerate && (
                <div className="space-y-3 border border-border bg-card px-4 py-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      aria-label="Update status"
                      value={item.status}
                      onChange={(event) => onStatusChange(event.target.value)}
                      className="h-9 rounded-none border border-border bg-background px-3 font-mono text-xs"
                    >
                      {Object.entries(statusConfig).map(([value, config]) => (
                        <option key={value} value={value}>
                          {config.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={onHide}
                      className="font-mono text-xs font-semibold text-destructive transition-colors hover:underline"
                    >
                      Hide from board
                    </button>
                  </div>

                  <textarea
                    value={replyDraft}
                    onChange={(event) => onReplyDraftChange(event.target.value)}
                    aria-label="Public reply"
                    rows={3}
                    className="min-h-[112px] w-full rounded-none border border-border bg-background px-3 py-2.5 text-sm"
                    placeholder="Share a public update or clarify the plan."
                    aria-invalid={Boolean(actionError)}
                  />
                  {actionError && <p role="alert" className="text-xs font-medium text-destructive">{actionError}</p>}
                  <button
                    type="button"
                    onClick={onReplySubmit}
                    disabled={busy || replyDraft.trim().length === 0}
                    className={cn(
                      'border border-border bg-primary px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.06em] text-primary-foreground transition hover:bg-flamingo hover:text-ink',
                      (busy || replyDraft.trim().length === 0) && 'cursor-not-allowed opacity-60',
                    )}
                  >
                    {busy ? 'Saving...' : 'Post public reply'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
