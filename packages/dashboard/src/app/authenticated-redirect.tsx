'use client'

import * as React from 'react'
import { ArrowRight } from 'lucide-react'
import { shouldProbeAppSession } from '@/lib/auth-redirect'

/**
 * Checks whether a visitor on www.feedbacks.dev already has an active session on app.feedbacks.dev.
 * Shows a crisp non-blocking banner instead of yanking them away from pricing/docs/marketing.
 */
export function AuthenticatedRedirect({ appOrigin }: { appOrigin: string }) {
  const [signedIn, setSignedIn] = React.useState(false)

  React.useEffect(() => {
    if (!shouldProbeAppSession(window.location.origin, appOrigin)) return

    const controller = new AbortController()

    void fetch(`${appOrigin}/api/auth-status`, {
      cache: 'no-store',
      credentials: 'include',
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((result: { user?: unknown } | null) => {
        if (result?.user) setSignedIn(true)
      })
      .catch(() => undefined)

    return () => controller.abort()
  }, [appOrigin])

  if (!signedIn) return null

  return (
    <div className="border-b border-border bg-background">
      <div className="bg-flamingo/30 px-4 py-2 text-center text-xs text-foreground dark:bg-rose/25">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3">
          <span className="font-medium">You are signed in to feedbacks.dev.</span>
          <a
            href={`${appOrigin}/dashboard`}
            className="inline-flex items-center gap-1 border border-foreground bg-foreground px-2.5 py-0.5 font-mono text-[11px] font-semibold text-background transition-opacity hover:opacity-85"
          >
            Open Console
            <ArrowRight className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  )
}
