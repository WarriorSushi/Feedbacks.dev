'use client'

import * as React from 'react'
import { Loader2, Mail, ShieldCheck, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ModalPortal } from '@/components/ui/modal-portal'
import { publicEnv } from '@/lib/public-env'

interface BoardQuickVerifyModalProps {
  slug: string
  boardName: string
  actionLabel: string
  initialEmail?: string
  onClose: () => void
  onVerified: (email: string) => void
}

export function BoardQuickVerifyModal({
  slug,
  boardName,
  actionLabel,
  initialEmail = '',
  onClose,
  onVerified,
}: BoardQuickVerifyModalProps) {
  const dialogRef = React.useRef<HTMLDivElement>(null)
  const [step, setStep] = React.useState<'email' | 'code'>('email')
  const [email, setEmail] = React.useState(initialEmail)
  const [code, setCode] = React.useState('')
  const [challengeToken, setChallengeToken] = React.useState('')
  const [subscribeUpdates, setSubscribeUpdates] = React.useState(true)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const previous = document.activeElement as HTMLElement | null
    dialog.querySelector<HTMLElement>('input, button')?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), a[href]'),
      ).filter((el) => el.offsetParent !== null)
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
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      previous?.focus()
    }
  }, [onClose, step])

  const sendCode = async (event: React.FormEvent) => {
    event.preventDefault()
    const cleanEmail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid email address.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const response = await fetch(`/api/boards/${slug}/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, subscribeUpdates }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(data.error || 'Could not send a code right now. Please try again.')
        return
      }
      if (data.step === 'verified' && typeof data.email === 'string') {
        onVerified(data.email)
        return
      }
      if (data.step === 'verify_code' && typeof data.challengeToken === 'string') {
        setChallengeToken(data.challengeToken)
        setCode('')
        setStep('code')
        return
      }
      setError('Unexpected response. Please try again.')
    } catch {
      setError('Network error while sending code. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const verifyCode = async (event: React.FormEvent) => {
    event.preventDefault()
    const cleanCode = code.replace(/\D/g, '').slice(0, 6)
    if (cleanCode.length !== 6) {
      setError('Enter the 6-digit code from your email.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const response = await fetch(`/api/boards/${slug}/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: cleanCode,
          challengeToken,
          subscribeUpdates,
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(data.error || 'Invalid or expired code. Please try again.')
        return
      }
      if (data.step === 'verified' && typeof data.email === 'string') {
        onVerified(data.email)
        return
      }
      setError('Verification could not be completed. Please try again.')
    } catch {
      setError('Network error while verifying code. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const authHref = `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/auth?redirect=${encodeURIComponent(`/p/${slug}`)}`

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
        <div className="fixed inset-0 bg-black/55" onClick={onClose} />
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="board-quick-verify-title"
          className="v3-os-window relative w-full max-w-md overflow-hidden"
        >
          <div className="v3-os-titlebar">
            <span>QUICK_VERIFY // {slug.toUpperCase()}</span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-my-1 -mr-1 inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center border border-[#F386A1]/70 text-[#F386A1] transition-colors hover:bg-flamingo hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-4 bg-card p-5">
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-border bg-surface-raised">
                <ShieldCheck className="h-4 w-4 text-lapis" />
              </div>
              <div className="min-w-0">
                <h2
                  id="board-quick-verify-title"
                  className="font-display text-lg font-bold tracking-[-0.02em] text-foreground"
                >
                  {step === 'email' ? 'Quick 10-second verification' : 'Enter your 6-digit code'}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {step === 'email'
                    ? `No password needed. Confirm your email once to ${actionLabel} on ${boardName}.`
                    : `We sent a 6-digit code to ${email.trim().toLowerCase()}.`}
                </p>
              </div>
            </div>

            {step === 'email' ? (
              <form onSubmit={sendCode} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="quick-verify-email" className="text-xs font-semibold text-foreground">
                    Email address
                  </label>
                  <input
                    id="quick-verify-email"
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@company.com"
                    autoComplete="email"
                    className="h-10 w-full rounded-none border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:border-foreground focus:ring-2 focus:ring-ring"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={subscribeUpdates}
                    onChange={(event) => setSubscribeUpdates(event.target.checked)}
                    className="h-3.5 w-3.5 accent-primary"
                  />
                  <span>Also email me when updates ship on this board</span>
                </label>

                {error && (
                  <p role="alert" className="border border-destructive bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={busy}
                  className="h-10 w-full font-mono text-xs uppercase tracking-[0.06em]"
                >
                  {busy ? (
                    <>
                      <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                      Sending code...
                    </>
                  ) : (
                    <>
                      <Mail className="mr-2 h-3.5 w-3.5" />
                      Send 6-digit code
                    </>
                  )}
                </Button>

                <div className="border-t border-border/50 pt-3 text-center">
                  <a
                    href={authHref}
                    className="font-mono text-[11px] font-semibold text-lapis hover:underline"
                  >
                    Or continue with Google / GitHub
                  </a>
                </div>
              </form>
            ) : (
              <form onSubmit={verifyCode} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="quick-verify-code" className="text-xs font-semibold text-foreground">
                    6-digit code
                  </label>
                  <input
                    id="quick-verify-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="h-11 w-full rounded-none border border-border bg-background px-3 text-center font-mono text-lg font-bold tracking-[0.35em] text-foreground outline-none transition focus:border-foreground focus:ring-2 focus:ring-ring"
                  />
                </div>

                {error && (
                  <p role="alert" className="border border-destructive bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={busy || code.length !== 6}
                  className="h-10 w-full font-mono text-xs uppercase tracking-[0.06em]"
                >
                  {busy ? (
                    <>
                      <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    'Verify & continue'
                  )}
                </Button>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('email')
                      setError(null)
                    }}
                    className="font-mono text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:underline"
                  >
                    Use a different email
                  </button>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    Saved for 30 days
                  </span>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  )
}
