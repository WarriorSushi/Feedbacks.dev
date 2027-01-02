'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowUp, Check, Loader2, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ModalPortal } from '@/components/ui/modal-portal'
import { cn } from '@/lib/utils'
import { typeConfig, statusConfig, type BoardSuggestion } from './board-types'
import { FieldError, FormErrorSummary } from '@/components/ui/field-error'
import { readErrorMessage, readFieldErrors, type FieldErrors } from '@/lib/form-errors'
import { AuthCaptcha, type AuthCaptchaHandle } from '@/components/auth-captcha'

interface BoardSubmitFormProps {
  slug: string
  showTypes: string[]
  initialVotedIds?: Set<string>
  verifiedEmail?: string | null
  captchaConfig?: { provider: 'turnstile' | 'hcaptcha'; siteKey: string } | null
  onClose: () => void
  onSubmitted: () => void
  onVotedExisting?: (feedbackId: string, voted: boolean) => void
}

type SimilarMatch = {
  id: string
  message: string
  type: string | null
  status: string
  vote_count: number
}

function mapMatchToSuggestion(match: SimilarMatch): BoardSuggestion {
  const lines = match.message.split('\n').filter(Boolean)
  return {
    id: match.id,
    title: lines[0] || match.message,
    description: lines.slice(1).join(' '),
    status: match.status,
    vote_count: match.vote_count,
  }
}

export function BoardSubmitForm({
  slug,
  showTypes,
  initialVotedIds,
  verifiedEmail = null,
  captchaConfig = null,
  onClose,
  onSubmitted,
  onVotedExisting,
}: BoardSubmitFormProps) {
  const dialogRef = React.useRef<HTMLDivElement>(null)
  const captchaRef = React.useRef<AuthCaptchaHandle>(null)
  const draftKey = `feedbacks:board-draft:${slug}`
  const [title, setTitle] = React.useState('')
  const [details, setDetails] = React.useState('')
  const [type, setType] = React.useState(showTypes[0] || 'idea')
  const [email, setEmail] = React.useState('')
  const [hp, setHp] = React.useState('')
  const [captchaToken, setCaptchaToken] = React.useState<string | null>(null)
  const [captchaResetKey, setCaptchaResetKey] = React.useState(0)
  const [submitting, setSubmitting] = React.useState(false)
  const [pendingApproval, setPendingApproval] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({})
  const [suggestions, setSuggestions] = React.useState<BoardSuggestion[]>([])
  const [upvotingId, setUpvotingId] = React.useState<string | null>(null)
  const [upvotedIds, setUpvotedIds] = React.useState<Set<string>>(() => new Set(initialVotedIds))
  const message = [title.trim(), details.trim()].filter(Boolean).join('\n')
  const deferredMessage = React.useDeferredValue(message)

  React.useEffect(() => {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(draftKey) || 'null') as {
        title?: string
        details?: string
        type?: string
        email?: string
      } | null
      if (!saved) return
      if (typeof saved.title === 'string') setTitle(saved.title)
      if (typeof saved.details === 'string') setDetails(saved.details)
      if (typeof saved.type === 'string' && showTypes.includes(saved.type)) setType(saved.type)
      if (typeof saved.email === 'string') setEmail(saved.email)
    } catch {
      // A corrupt browser draft is ignored without blocking submission.
    }
  }, [draftKey, showTypes])

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem(draftKey, JSON.stringify({ title, details, type, email }))
      } catch {
        // Storage can be disabled; the in-memory draft remains available.
      }
    }, 150)
    return () => window.clearTimeout(timer)
  }, [details, draftKey, email, title, type])

  React.useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const previous = document.activeElement as HTMLElement | null
    dialog.querySelector<HTMLElement>('input, textarea, button')?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href]'),
      ).filter((element) => element.offsetParent !== null)
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      previous?.focus()
    }
  }, [onClose])

  React.useEffect(() => {
    const query = deferredMessage.trim()
    if (query.length < 4) {
      setSuggestions([])
      return
    }

    const controller = new AbortController()
    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/widget/similar?slug=${encodeURIComponent(slug)}&q=${encodeURIComponent(query)}`,
          { signal: controller.signal },
        )
        if (!response.ok) return
        const data = await response.json() as { matches?: SimilarMatch[] }
        setSuggestions((data.matches || []).map(mapMatchToSuggestion))
      } catch {
        // ignore aborted or transient lookup errors
      }
    }, 220)

    return () => {
      controller.abort()
      window.clearTimeout(timeout)
    }
  }, [deferredMessage, slug])

  const handleUpvoteSuggestion = async (suggestionId: string) => {
    if (upvotingId || upvotedIds.has(suggestionId)) return
    setUpvotingId(suggestionId)
    setError(null)
    try {
      const response = await fetch(`/api/boards/${slug}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedback_id: suggestionId }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(data.error || 'Could not record your upvote right now. Please try again.')
        return
      }
      const voted = Boolean(data.voted)
      setSuggestions((prev) =>
        prev.map((item) =>
          item.id === suggestionId
            ? { ...item, vote_count: Math.max(0, item.vote_count + (voted ? 1 : -1)) }
            : item,
        ),
      )
      setUpvotedIds((prev) => {
        const next = new Set(prev)
        if (voted) next.add(suggestionId)
        else next.delete(suggestionId)
        return next
      })
      onVotedExisting?.(suggestionId, voted)
    } catch {
      setError('Network error while recording your upvote. Please try again.')
    } finally {
      setUpvotingId(null)
    }
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setFieldErrors({})
    setSubmitting(true)

    try {
      let token = captchaToken
      if (captchaConfig && !token) {
        token = await captchaRef.current?.execute() ?? null
      }
      if (captchaConfig && !token) {
        throw new Error('Please complete the bot check and try posting again.')
      }

      const response = await fetch(`/api/boards/${slug}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          type,
          email: verifiedEmail || email || undefined,
          hp,
          ...(token ? { captchaToken: token } : {}),
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        if (captchaConfig) {
          setCaptchaToken(null)
          setCaptchaResetKey((k) => k + 1)
        }
        if (Array.isArray(data.suggestions)) setSuggestions(data.suggestions)
        setFieldErrors(readFieldErrors(data))
        throw new Error(readErrorMessage(data, 'Your request could not be posted. Check your connection and try again.'))
      }
      window.sessionStorage.removeItem(draftKey)
      if (data.pendingApproval === true) {
        setPendingApproval(true)
        return
      }
      onSubmitted()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Your request could not be posted. Check your connection and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/55" onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="board-submit-modal-title"
        className="v3-os-window relative max-h-[90vh] w-full max-w-xl overflow-y-auto"
      >
        <div className="v3-os-titlebar sticky top-0 z-10">
          <span>NEW_REQUEST // {slug.toUpperCase()}</span>
          <button
            type="button"
            onClick={onClose}
            className="-my-1 -mr-1 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border border-[#F386A1]/70 text-[#F386A1] transition-colors hover:bg-flamingo hover:text-ink sm:min-h-8 sm:min-w-8"
            aria-label="Close"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="border-b border-border bg-surface-raised px-5 py-4">
          <h2
            id="board-submit-modal-title"
            className="font-display text-xl font-bold tracking-[-0.03em] text-foreground"
          >
            Share an idea or bug
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Say what you need and why it would help.
          </p>
        </div>

        {pendingApproval ? (
          <div className="space-y-4 bg-card p-6">
            <div className="border border-border bg-surface-raised p-4">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-foreground">
                Received for review
              </p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Thanks for sharing! Because this board holds unverified public posts for approval, your request is in the team inbox and will appear publicly once approved.
              </p>
            </div>
            <Button
              type="button"
              onClick={onClose}
              className="px-5 font-mono text-xs uppercase tracking-[0.06em]"
            >
              Done
            </Button>
          </div>
        ) : (
        <form onSubmit={handleSubmit} aria-busy={submitting} className="space-y-5 bg-card p-5">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Is this an idea or a bug?
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {showTypes.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  onClick={() => setType(entry)}
                  aria-pressed={type === entry}
                  className={cn(
                    'border px-3 py-1.5 font-mono text-xs font-semibold uppercase tracking-[0.04em] transition-colors',
                    type === entry
                      ? 'border-border bg-flamingo text-ink shadow-[2px_2px_0_#1E1E1E]'
                      : 'border-border/50 bg-background text-muted-foreground hover:border-border hover:bg-surface-raised hover:text-foreground',
                  )}
                >
                  {typeConfig[entry]?.label || entry}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="board-post-title" className="text-sm font-semibold text-foreground">
              What do you need?
            </label>
            <input
              id="board-post-title"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value)
                setFieldErrors((current) => ({ ...current, title: '' }))
              }}
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? 'board-post-title-error' : undefined}
              className="h-11 w-full rounded-none border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:border-foreground focus:ring-2 focus:ring-ring aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-destructive"
              placeholder="For example: Let me sort by date"
              required
              minLength={5}
              maxLength={140}
            />
            <FieldError id="board-post-title-error">{fieldErrors.title}</FieldError>
          </div>

          {suggestions.length > 0 && (
            <div className="border-[1.2px] border-ink bg-flamingo/20 p-4">
              <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-foreground">
                <Sparkles className="h-3.5 w-3.5" />
                Already tracked ({suggestions.length}) - +1 instead of duplicating
              </p>
              <div className="mt-3 space-y-2">
                {suggestions.map((suggestion) => {
                  const voted = upvotedIds.has(suggestion.id)
                  const statusLabel = statusConfig[suggestion.status]?.label || suggestion.status
                  return (
                    <div
                      key={suggestion.id}
                      className="flex items-center justify-between gap-3 border border-border bg-card px-3 py-2.5"
                    >
                      <Link
                        href={`#feedback-${suggestion.id}`}
                        onClick={onClose}
                        className="min-w-0 flex-1 hover:underline"
                      >
                        <p className="truncate text-sm font-semibold text-foreground">
                          {suggestion.title}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                          {statusLabel} · {suggestion.vote_count} votes
                        </p>
                      </Link>
                      <button
                        type="button"
                        disabled={upvotingId === suggestion.id}
                        onClick={() => void handleUpvoteSuggestion(suggestion.id)}
                        className={cn(
                          'inline-flex shrink-0 items-center gap-1 border border-border px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase transition-colors',
                          voted
                            ? 'border-emerald-900 bg-emerald-700 text-[#FAF9F5]'
                            : 'bg-background text-foreground hover:bg-flamingo hover:text-ink',
                        )}
                      >
                        {upvotingId === suggestion.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : voted ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <ArrowUp className="h-3 w-3" />
                        )}
                        {voted ? 'Upvoted' : '+1 Me too'}
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="board-post-details" className="text-sm font-semibold text-foreground">
              Why would this help? <span className="font-normal text-muted-foreground">Optional</span>
            </label>
            <textarea
              id="board-post-details"
              value={details}
              onChange={(event) => {
                setDetails(event.target.value)
                setFieldErrors((current) => ({ ...current, details: '' }))
              }}
              rows={4}
              aria-invalid={Boolean(fieldErrors.details)}
              aria-describedby={fieldErrors.details ? 'board-post-details-error' : undefined}
              className="min-h-[112px] w-full rounded-none border border-border bg-background px-3 py-3 text-sm text-foreground outline-none transition focus:border-foreground focus:ring-2 focus:ring-ring aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-destructive"
              placeholder="Add a short example or tell the team where you got stuck."
              maxLength={1850}
            />
            <FieldError id="board-post-details-error">{fieldErrors.details}</FieldError>
          </div>

          {verifiedEmail ? (
            <div className="border border-border bg-surface-raised px-3 py-2 text-xs text-foreground">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-emerald-800 dark:text-live">
                Verified email
              </span>
              <span className="ml-2 font-medium">{verifiedEmail}</span>
            </div>
          ) : (
            <div>
              <label htmlFor="board-post-email" className="mb-2 block text-sm font-semibold text-foreground">
                Email <span className="font-normal text-muted-foreground">Optional</span>
              </label>
              <input
                id="board-post-email"
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  setFieldErrors((current) => ({ ...current, email: '' }))
                }}
                placeholder="you@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'board-post-email-error' : 'board-post-email-help'}
                className="h-11 w-full rounded-none border border-border bg-background px-3 text-sm text-foreground aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-destructive"
              />
              <p id="board-post-email-help" className="mt-1.5 text-xs text-muted-foreground">
                The team can use this to ask a question. It is not shown on the board.
              </p>
              <FieldError id="board-post-email-error" className="mt-1.5">{fieldErrors.email}</FieldError>
            </div>
          )}

          <input
            value={hp}
            onChange={(event) => setHp(event.target.value)}
            aria-hidden="true"
            tabIndex={-1}
            autoComplete="off"
            className="sr-only"
          />

          {captchaConfig ? (
            <div className="space-y-1">
              <AuthCaptcha
                ref={captchaRef}
                provider={captchaConfig.provider}
                siteKey={captchaConfig.siteKey}
                resetKey={captchaResetKey}
                onToken={setCaptchaToken}
                action="board_submit"
                invisible
              />
              <p className="font-mono text-[10px] text-muted-foreground">
                Spam protection by {captchaConfig.provider === 'turnstile' ? 'Cloudflare Turnstile' : 'hCaptcha'}.
              </p>
            </div>
          ) : null}

          <FormErrorSummary>{error}</FormErrorSummary>

          <div className="flex flex-wrap items-center gap-3 border-t border-border/30 pt-4">
            <Button
              type="submit"
              disabled={submitting || title.trim().length < 5}
              className="px-5 font-mono text-xs uppercase tracking-[0.06em] disabled:opacity-65"
            >
              {submitting ? 'Posting...' : 'Post to board'}
            </Button>
            <Button type="button" variant="outline" onClick={onClose} className="font-mono text-xs uppercase">
              Cancel
            </Button>
          </div>
        </form>
        )}
      </div>
    </div>
    </ModalPortal>
  )
}
