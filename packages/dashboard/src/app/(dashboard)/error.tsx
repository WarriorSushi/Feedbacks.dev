'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AsciiEmptyArt } from '@/components/ui/ascii-art'

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  React.useEffect(() => {
    console.error('[dashboard error boundary]', error)
  }, [error])

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center border border-border bg-card px-6 py-12 text-center shadow-[var(--shadow-card)]">
      <AsciiEmptyArt variant="error" />
      <h1 className="mt-4 font-display text-xl font-semibold tracking-[-0.02em] text-foreground">
        Something went wrong loading this page
      </h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {error.message || 'An unexpected error interrupted this screen. You can retry safely without losing saved work.'}
      </p>
      {error.digest ? (
        <p className="mt-2 font-mono text-[10.5px] text-muted-foreground">
          Reference: {error.digest}
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        <Button type="button" onClick={reset} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" />
          Try again
        </Button>
        <Button asChild variant="outline" className="gap-1.5">
          <Link href="/dashboard">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>
        </Button>
      </div>
    </div>
  )
}
