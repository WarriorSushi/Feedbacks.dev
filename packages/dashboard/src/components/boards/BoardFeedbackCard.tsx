'use client'

import { ArrowUp, MessageSquareQuote, ShieldAlert } from 'lucide-react'
import { CustomSelect } from '@/components/ui/custom-select'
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
        'flex h-12 w-12 shrink-0 cursor-pointer flex-col items-center justify-center border text-xs transition-[background-color,border-color,color,box-shadow,transform] active:scale-[0.96]',
        voted
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-surface-raised/65 text-foreground hover:border-lapis/60 hover:bg-lapis-soft/45',
        loading && 'cursor-not-allowed opacity-60',
      )}
    >
      <ArrowUp className="h-3.5 w-3.5" />
      <span className="mt-0.5 font-display text-sm font-bold leading-none tabular-nums">{count}</span>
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
  density?: 'compact' | 'comfortable'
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
  density = 'compact',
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
  const preview = getDescription(item.message)
  const replyCount = comments.length
  const threadLabel =
    replyCount > 0
      ? `${replyCount} ${replyCount === 1 ? 'reply' : 'replies'}`
      : details
        ? 'Details'
        : canModerate
          ? 'Moderate'
          : 'Open'

  return (
    <article
      id={`feedback-${item.id}`}
      className={cn(
        'border border-border bg-card shadow-[var(--shadow-card)] transition-colors',
        density === 'comfortable' ? 'px-4 py-4' : 'px-3.5 py-2.5 sm:px-4 sm:py-3',
        isExpanded ? 'border-lapis/55' : 'hover:border-lapis/40',
      )}
    >
      <div className="flex items-start gap-3">
        <UpvoteButton count={item.vote_count} voted={voted} onClick={onVote} loading={voting} />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <button type="button" onClick={onToggle} className="min-w-0 flex-1 text-left">
              <h3 className="break-words [overflow-wrap:anywhere] font-display text-[15px] font-semibold leading-snug tracking-[-0.015em] text-foreground hover:text-lapis">
                {getTitle(item.message)}
              </h3>
              {!isExpanded && preview && (
                <p className="mt-0.5 line-clamp-1 max-w-3xl break-words [overflow-wrap:anywhere] text-xs leading-5 text-muted-foreground">
                  {preview}
                </p>
              )}
            </button>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5 font-mono text-[10px]">
              {type && (
                <span className={cn('inline-flex border px-1.5 py-0.5 font-semibold uppercase tracking-[0.04em]', type.tone)}>
                  {type.label}
                </span>
              )}
              <span className={cn('inline-flex border px-1.5 py-0.5 font-semibold uppercase tracking-[0.04em]', status.tone)}>
                {status.label}
              </span>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
            <div className="flex flex-wrap items-center gap-3">
              <span>{relativeTime(item.created_at)}</span>
              {replyCount > 0 && (
                <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                  <MessageSquareQuote className="h-3 w-3 text-lapis" />
                  {replyCount} {replyCount === 1 ? 'team reply' : 'team replies'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onToggle}
                className="min-h-8 cursor-pointer px-1.5 font-semibold text-muted-foreground transition-colors hover:text-foreground hover:underline sm:min-h-7"
              >
                {isExpanded ? 'Collapse' : threadLabel}
              </button>
              {canWatchUpdates && (
                <button
                  type="button"
                  onClick={onToggleWatch}
                  className={cn(
                    'min-h-8 cursor-pointer px-1.5 font-semibold transition-colors sm:min-h-7',
                    watched ? 'text-emerald-700 dark:text-live' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {watched ? 'Watching' : 'Watch'}
                </button>
              )}
              <button
                type="button"
                onClick={onOpenReport}
                aria-label="Report post"
                className="inline-flex min-h-8 cursor-pointer items-center gap-1 px-1.5 text-muted-foreground transition-colors hover:text-foreground sm:min-h-7"
              >
                <ShieldAlert className="h-3 w-3" />
                <span className="hidden sm:inline">Report</span>
              </button>
            </div>
          </div>

          {isExpanded && (
            <div className="mt-3 space-y-3 border-t border-border/70 pt-3">
              {details && (
                <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm leading-6 text-foreground/90">
                  {details}
                </p>
              )}

              {comments.length > 0 && (
                <div className="space-y-2">
                  {comments.map((comment) => (
                    <div
                      key={comment.id}
                      className="border border-border bg-surface-raised/70 px-3.5 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-3 font-mono">
                        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-lapis">
                          Official team reply
                        </p>
                        <span suppressHydrationWarning className="text-[10.5px] text-muted-foreground">
                          {relativeTime(comment.created_at)}
                        </span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-xs leading-5 text-foreground/90">
                        {comment.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {canModerate && (
                <div className="space-y-2.5 border border-border bg-surface-soft/70 p-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <CustomSelect
                      ariaLabel="Update status"
                      mono
                      className="w-auto min-w-[152px]"
                      value={item.status}
                      onChange={onStatusChange}
                      options={Object.entries(statusConfig).map(([val, cfg]) => ({
                        value: val,
                        label: cfg.label,
                      }))}
                    />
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
                    rows={2}
                    className="min-h-[84px] w-full border border-border bg-surface-overlay px-3 py-2 text-xs dark:bg-surface-inset"
                    placeholder="Share a public update or clarify the plan."
                    aria-invalid={Boolean(actionError)}
                  />
                  {actionError && <p role="alert" className="text-xs font-medium text-destructive">{actionError}</p>}
                  <button
                    type="button"
                    onClick={onReplySubmit}
                    disabled={busy || replyDraft.trim().length === 0}
                    className={cn(
                      'cursor-pointer border border-primary bg-primary px-3.5 py-1.5 font-mono text-xs font-semibold uppercase tracking-[0.05em] text-primary-foreground transition-opacity hover:opacity-95',
                      (busy || replyDraft.trim().length === 0) && 'cursor-not-allowed opacity-50',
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
