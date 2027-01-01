'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowRight, Check, CheckCircle2, Copy, Loader2, Sparkles, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

interface TestFeedbackResult {
  id: string
  projectId: string
  message: string
  fixSpecMarkdown?: string
}

export function SendTestFeedbackButton({
  projectId,
  variant = 'default',
  className,
  onCreated,
}: {
  projectId: string
  variant?: 'default' | 'compact' | 'outline'
  className?: string
  onCreated?: (result: TestFeedbackResult) => void
}) {
  const [sending, setSending] = React.useState(false)
  const [result, setResult] = React.useState<TestFeedbackResult | null>(null)
  const [copied, setCopied] = React.useState(false)

  const handleSend = async () => {
    if (sending) return
    setSending(true)
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/test-feedback`, {
        method: 'POST',
      })
      const payload = (await response.json().catch(() => null)) as (TestFeedbackResult & { error?: string }) | null
      if (!response.ok || !payload?.id) {
        throw new Error(payload?.error || 'Could not send test feedback. Try again.')
      }

      setResult(payload)
      window.dispatchEvent(new CustomEvent('feedbacks:submitted', { detail: { id: payload.id, submissionContext: 'dashboard_live_test' } }))
      window.dispatchEvent(new CustomEvent('feedbacks:unread-count-changed'))
      onCreated?.(payload)
      toast({
        title: 'Test telemetry report sent',
        description: 'Sample HTTP 504 bug with Acme Corp ($2,400/mo MRR) and a linked Signal is ready in Inbox & Top Issues.',
      })
    } catch (error) {
      toast({
        title: 'Test feedback failed',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      })
    } finally {
      setSending(false)
    }
  }

  const handleCopySpec = async () => {
    if (!result?.fixSpecMarkdown) return
    try {
      await navigator.clipboard.writeText(result.fixSpecMarkdown)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
      toast({ title: 'Agent Fix Spec copied', description: 'Paste into Claude Code, ChatGPT, Antigravity, or Cursor to preview.' })
    } catch {
      toast({ title: 'Copy failed', description: 'Clipboard permission was denied.', variant: 'destructive' })
    }
  }

  if (result && variant !== 'compact') {
    return (
      <div
        role="status"
        className={cn(
          'space-y-3 border border-live/45 bg-live/10 p-4 text-left',
          className,
        )}
      >
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-live" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">
              Sample test bug landed in your inbox
            </p>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
              Includes Flight-Recorder console error, failed HTTP 504 trace, Acme Corp ($2,400/mo MRR), and a linked Top Issue Signal.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" className="h-8 gap-1.5 text-xs">
            <Link href={`/feedback/${result.id}`}>
              Inspect in Inbox
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
            <Link href={`/signals?project=${encodeURIComponent(projectId)}`}>
              <Sparkles className="h-3.5 w-3.5" />
              View AI Signals
            </Link>
          </Button>
          {result.fixSpecMarkdown ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => void handleCopySpec()}
              className="h-8 gap-1.5 text-xs"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-live" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied spec' : 'Copy Agent Fix Spec'}
            </Button>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Button
        type="button"
        size={variant === 'compact' ? 'sm' : 'default'}
        variant={variant === 'outline' ? 'outline' : variant === 'compact' ? 'outline' : 'default'}
        disabled={sending}
        onClick={() => void handleSend()}
        className={cn(
          'gap-1.5',
          variant === 'compact' && 'h-8 w-full justify-center text-xs',
        )}
      >
        {sending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Zap className="h-3.5 w-3.5" />
        )}
        {sending ? 'Sending test...' : 'Send Test Telemetry Report'}
      </Button>
      {result && variant === 'compact' ? (
        <Link
          href={`/feedback/${result.id}`}
          className="inline-flex items-center justify-center gap-1 font-mono text-[11px] font-medium text-live hover:underline"
        >
          Open test in Inbox
          <ArrowRight className="h-3 w-3" />
        </Link>
      ) : null}
    </div>
  )
}
