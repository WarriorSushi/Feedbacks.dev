'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  BellOff,
  Check,
  ExternalLink,
  Loader2,
  Mail,
  MessageSquarePlus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { BoardInfo } from './board-types'
import { BoardBrandMark, BoardCoverBanner } from './BoardCoverBanner'
import { AuthCaptcha, type AuthCaptchaHandle } from '@/components/auth-captcha'

interface BoardHeroProps {
  board: BoardInfo
  feedbackCount: number
  totalVotes: number
  changelogCount?: number
  canModerate: boolean
  followed: boolean
  followLoading: boolean
  projectId: string
  viewerSignedIn?: boolean
  captchaConfig?: { provider: 'turnstile' | 'hcaptcha'; siteKey: string } | null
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
  changelogCount = 0,
  canModerate,
  followed,
  followLoading,
  projectId,
  viewerSignedIn = false,
  captchaConfig = null,
  onSubmitClick,
  onToggleFollow,
}: BoardHeroProps) {
  const brandName =
    board.displayName || board.branding.displayName || board.title || 'Public Board'
  const heroTitle = board.branding.heroTitle?.trim()
  const showDistinctHeroTitle = Boolean(
    heroTitle && heroTitle.toLowerCase() !== brandName.toLowerCase(),
  )
  const heroSubtitle =
    board.branding.heroDescription ||
    board.branding.tagline ||
    board.description ||
    'Vote on requests, share ideas, and track shipped releases.'
  const categories = board.branding.categories?.slice(0, 4) || []
  const websiteHost = getWebsiteHost(board.branding.websiteUrl)
  const allBoardsHref = viewerSignedIn ? '/dashboard/boards' : '/boards'
  const hasCover = board.branding.coverType !== 'none'

  const subCaptchaRef = React.useRef<AuthCaptchaHandle>(null)
  const [subscribeOpen, setSubscribeOpen] = React.useState(false)
  const [subEmail, setSubEmail] = React.useState('')
  const [subBusy, setSubBusy] = React.useState(false)
  const [subDone, setSubDone] = React.useState(false)
  const [subError, setSubError] = React.useState<string | null>(null)
  const [subCaptchaToken, setSubCaptchaToken] = React.useState<string | null>(null)
  const [subCaptchaResetKey, setSubCaptchaResetKey] = React.useState(0)

  const handleEmailSubscribe = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = subEmail.trim()
    if (!clean) return
    setSubBusy(true)
    setSubError(null)
    try {
      let token = subCaptchaToken
      if (captchaConfig && !token) {
        token = await subCaptchaRef.current?.execute() ?? null
      }
      if (captchaConfig && !token) {
        setSubError('Please complete the bot check and try subscribing again.')
        return
      }
      const res = await fetch(`/api/boards/${encodeURIComponent(board.slug)}/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: clean,
          ...(token ? { captchaToken: token } : {}),
        }),
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (captchaConfig) {
          setSubCaptchaToken(null)
          setSubCaptchaResetKey((k) => k + 1)
        }
        setSubError(payload.error || 'Could not subscribe right now.')
        return
      }
      setSubDone(true)
      setSubEmail('')
    } catch {
      setSubError('Network error. Check your connection and try again.')
    } finally {
      setSubBusy(false)
    }
  }

  return (
    <section className="border-b border-border bg-card shadow-[var(--shadow-card)]">
      {/* Slim breadcrumb bar */}
      <div className="border-b border-border bg-surface-raised/75 px-4 py-1.5 sm:px-6">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
          <div className="flex items-center gap-2">
            <Link
              href={allBoardsHref}
              prefetch={false}
              className="inline-flex items-center gap-1 font-medium text-foreground/80 transition-colors hover:text-lapis"
            >
              <ArrowLeft className="h-3 w-3" />
              All boards
            </Link>
            <span className="opacity-45">/</span>
            <span className="uppercase tracking-[0.06em]">{board.branding.heroEyebrow || 'Public roadmap'}</span>
          </div>
          <div className="flex items-center gap-3">
            {board.branding.websiteUrl && websiteHost && (
              <a
                href={board.branding.websiteUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-foreground/80 transition-colors hover:text-lapis"
              >
                {websiteHost}
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {canModerate && (
              <Link
                href={`/projects/${projectId}/board`}
                className="inline-flex items-center gap-1 border border-border bg-card px-2 py-0.5 text-[10px] font-semibold uppercase text-foreground transition-colors hover:border-lapis hover:text-lapis"
              >
                Customize board
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Notion-style cover artwork */}
      {hasCover && <BoardCoverBanner branding={board.branding} />}

      {/* Compact, high-authority Brand Identity + Actions */}
      <div className="mx-auto max-w-4xl px-4 pb-5 pt-4 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
            <BoardBrandMark
              branding={board.branding}
              name={brandName}
              size="lg"
              className={hasCover ? 'relative z-10 -mt-9 sm:-mt-11' : undefined}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="break-words font-display text-2xl font-bold leading-tight tracking-[-0.035em] text-foreground sm:text-3xl md:text-[2.15rem]">
                  {brandName}
                </h1>
                <span className="inline-flex items-center gap-1.5 border border-border bg-surface-raised px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-live" />
                  {board.allow_submissions ? 'Open for ideas' : 'Roadmap'}
                </span>
              </div>
              {showDistinctHeroTitle ? (
                <p className="mt-1 text-base font-semibold leading-snug text-foreground">
                  {heroTitle}
                </p>
              ) : null}
              <p className="mt-1 line-clamp-2 max-w-2xl text-sm leading-5 text-muted-foreground">
                {heroSubtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {board.allow_submissions && (
              <Button size="sm" onClick={onSubmitClick} className="h-9 gap-1.5 px-3.5 text-xs font-semibold">
                <MessageSquarePlus className="h-3.5 w-3.5" />
                Submit idea
              </Button>
            )}
            {viewerSignedIn ? (
              <Button
                type="button"
                size="sm"
                variant={followed ? 'outline' : 'secondary'}
                onClick={onToggleFollow}
                disabled={followLoading}
                className="h-9 gap-1.5 px-3 text-xs"
              >
                {followLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : followed ? (
                  <BellOff className="h-3.5 w-3.5" />
                ) : (
                  <Bell className="h-3.5 w-3.5" />
                )}
                {followed ? 'Following' : 'Subscribe'}
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant={subDone ? 'outline' : 'secondary'}
                onClick={() => setSubscribeOpen((prev) => !prev)}
                className="h-9 gap-1.5 px-3 text-xs"
              >
                {subDone ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Mail className="h-3.5 w-3.5" />}
                {subDone ? 'Subscribed' : 'Subscribe'}
              </Button>
            )}
          </div>
        </div>

        {/* Zero-auth inline email subscribe strip */}
        {subscribeOpen && !viewerSignedIn && (
          <form
            onSubmit={(e) => void handleEmailSubscribe(e)}
            className="mt-3.5 flex flex-col gap-2 border border-border bg-surface-raised/80 p-3 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-foreground">
                Get changelog &amp; shipped-feature updates from {brandName}
              </p>
              <p className="text-[11px] text-muted-foreground">
                No account required. Unsubscribe in 1 click any time.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="email"
                required
                value={subEmail}
                onChange={(e) => setSubEmail(e.target.value)}
                placeholder="you@company.com"
                aria-label="Email address for changelog updates"
                className="h-8 w-full bg-card text-xs sm:w-56"
              />
              <Button type="submit" size="sm" disabled={subBusy} className="h-8 text-xs">
                {subBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Notify me'}
              </Button>
            </div>
            {captchaConfig ? (
              <AuthCaptcha
                ref={subCaptchaRef}
                provider={captchaConfig.provider}
                siteKey={captchaConfig.siteKey}
                resetKey={subCaptchaResetKey}
                onToken={setSubCaptchaToken}
                action="board_subscribe"
                invisible
              />
            ) : null}
            {subError ? <p role="alert" className="w-full text-xs text-destructive">{subError}</p> : null}
          </form>
        )}

        {/* Compact single-row metadata strip */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/65 pt-2.5 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
            <span>
              <strong className="font-semibold text-foreground">{feedbackCount}</strong>{' '}
              {feedbackCount === 1 ? 'request' : 'requests'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-semibold text-foreground">{totalVotes}</strong>{' '}
              {totalVotes === 1 ? 'vote' : 'votes'}
            </span>
            {changelogCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="font-semibold text-foreground">{changelogCount}</strong>{' '}
                  {changelogCount === 1 ? 'release' : 'releases'}
                </span>
              </>
            )}
            {categories.map((category) => (
              <span
                key={category}
                className="border border-border/70 bg-surface-raised px-1.5 py-0.5 text-[10px] uppercase"
              >
                {category}
              </span>
            ))}
          </div>
          {board.allow_submissions && (
            <span className="text-[11px] text-muted-foreground">
              Public posts moderated by <bdi>{brandName}</bdi> ·{' '}
              <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">
                Privacy
              </Link>
            </span>
          )}
        </div>
      </div>
    </section>
  )
}
