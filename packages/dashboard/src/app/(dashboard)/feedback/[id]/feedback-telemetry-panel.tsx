'use client'

import * as React from 'react'
import { AlertCircle, Check, Copy, DollarSign, Footprints, Globe, Terminal } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { toast } from '@/hooks/use-toast'
import { formatMrr } from '@/lib/signals-engine'
import type { WidgetTelemetryPayload } from '@/lib/types'

export function FeedbackTelemetryPanel({
  telemetry,
  customerPlan,
  customerCompany,
  customerMrrCents,
  fixSpecMarkdown,
}: {
  telemetry: WidgetTelemetryPayload | null
  customerPlan?: string | null
  customerCompany?: string | null
  customerMrrCents?: number
  fixSpecMarkdown: string
}) {
  const [copied, setCopied] = React.useState(false)

  const consoleErrors = telemetry?.consoleErrors || []
  const failedRequests = telemetry?.failedRequests || []
  const breadcrumbs = telemetry?.breadcrumbs || []
  const hasCustomer = Boolean(customerCompany || customerPlan || (customerMrrCents || 0) > 0)
  const hasTelemetry = consoleErrors.length > 0 || failedRequests.length > 0 || breadcrumbs.length > 0 || Boolean(telemetry?.viewport)

  const handleCopySpec = async () => {
    await navigator.clipboard.writeText(fixSpecMarkdown)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
    toast({
      title: 'Agent Fix Spec copied',
      description: 'Paste into Claude Code, Cursor, Codex, or Devin to fix with full context.',
    })
  }

  return (
    <Card className="border-primary/20">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <Terminal className="h-4 w-4 text-primary" />
          Developer Context & Agent Fix Spec
        </CardTitle>
        <Button size="sm" variant="outline" onClick={() => void handleCopySpec()} className="h-8 gap-1.5 text-xs">
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              Copied spec
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copy Agent Fix Spec
            </>
          )}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {hasCustomer && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 px-3.5 py-2.5 text-xs">
            <span className="font-medium text-muted-foreground">Customer:</span>
            {customerCompany && <span className="font-semibold text-foreground">{customerCompany}</span>}
            {customerPlan && <Badge variant="outline">{customerPlan}</Badge>}
            {(customerMrrCents || 0) > 0 && (
              <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
                <DollarSign className="h-3 w-3" />
                {formatMrr(customerMrrCents)}/mo MRR
              </Badge>
            )}
          </div>
        )}

        {hasTelemetry ? (
          <div className="space-y-3">
            {consoleErrors.length > 0 && (
              <div className="space-y-1.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Console & Runtime Errors ({consoleErrors.length})
                </p>
                <div className="space-y-1 rounded-md border border-rose-500/20 bg-rose-500/5 p-2.5 font-mono text-[11px]">
                  {consoleErrors.map((err, i) => (
                    <div key={`${err.timestamp}-${i}`} className="break-all leading-5">
                      <span className="mr-1.5 rounded bg-rose-500/15 px-1 py-0.5 text-[10px] uppercase text-rose-600 dark:text-rose-300">
                        {err.level}
                      </span>
                      <span className="text-foreground">{err.message}</span>
                      {err.source && <span className="ml-1.5 text-muted-foreground">({err.source})</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {failedRequests.length > 0 && (
              <div className="space-y-1.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  <Globe className="h-3.5 w-3.5" />
                  Failed Network Requests ({failedRequests.length})
                </p>
                <div className="space-y-1 rounded-md border bg-muted/30 p-2.5 font-mono text-[11px]">
                  {failedRequests.map((req, i) => (
                    <div key={`${req.timestamp}-${i}`} className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-foreground">
                        <strong className="mr-1.5">{req.method}</strong>
                        {req.path}
                      </span>
                      <span className="text-rose-600 dark:text-rose-400">
                        HTTP {req.status || 'ERR'}{req.durationMs ? ` · ${req.durationMs}ms` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {breadcrumbs.length > 0 && (
              <details className="rounded-md border bg-muted/20">
                <summary className="flex cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-medium text-muted-foreground">
                  <Footprints className="h-3.5 w-3.5" />
                  User Breadcrumbs ({breadcrumbs.length})
                </summary>
                <ol className="space-y-1 border-t px-3 py-2 font-mono text-[11px] text-muted-foreground">
                  {breadcrumbs.map((b, i) => (
                    <li key={`${b.timestamp}-${i}`}>
                      {i + 1}. <span className="text-foreground">[{b.type}]</span> {b.label}
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            No runtime errors or failed network calls were captured on this submission. You can still copy the Agent Fix Spec above for Claude Code or Cursor.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
