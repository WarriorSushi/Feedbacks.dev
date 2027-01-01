'use client'

import * as React from 'react'
import { Lock, Mail, ShieldCheck, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface BoardAccessGateProps {
  slug: string
  boardTitle: string
  mode: 'password' | 'domain_allowlist' | 'jwt_only'
}

export function BoardAccessGate({ slug, boardTitle, mode }: BoardAccessGateProps) {
  const [value, setValue] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await fetch(`/api/boards/${encodeURIComponent(slug)}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'password' ? { password: value } : { email: value }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setError(data?.error || 'Access denied. Please try again.')
        return
      }
      window.location.reload()
    } catch {
      setError('Could not verify access right now. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md border-[1.5px] border-border bg-card p-6 shadow-[var(--shadow-float)] sm:p-8">
        <div className="mb-4 inline-flex h-10 w-10 items-center justify-center border border-border bg-surface-raised">
          {mode === 'password' ? (
            <Lock className="h-5 w-5 text-foreground" />
          ) : mode === 'domain_allowlist' ? (
            <Mail className="h-5 w-5 text-foreground" />
          ) : (
            <ShieldCheck className="h-5 w-5 text-foreground" />
          )}
        </div>
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Private board
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.03em] text-foreground">
          {boardTitle}
        </h1>

        {mode === 'jwt_only' ? (
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            This feedbacks board is restricted to authenticated customers. Open it from inside your{' '}
            <strong className="font-semibold text-foreground">{boardTitle}</strong> account to sign in automatically via SSO.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <p className="text-sm leading-6 text-muted-foreground">
              {mode === 'password'
                ? 'Enter the board password shared by the team to view requests and vote.'
                : 'Enter your work email address to verify your organization domain.'}
            </p>
            <Input
              type={mode === 'password' ? 'password' : 'email'}
              required
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={mode === 'password' ? 'Board password' : 'you@company.com'}
            />
            {error && <p role="alert" className="text-xs font-medium text-destructive">{error}</p>}
            <Button type="submit" disabled={busy || !value.trim()} className="w-full">
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Unlock board
            </Button>
          </form>
        )}
      </div>
    </main>
  )
}
