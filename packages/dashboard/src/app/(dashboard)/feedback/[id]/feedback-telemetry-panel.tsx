'use client'

import * as React from 'react'
import {
  AlertCircle,
  Check,
  Copy,
  DollarSign,
  Footprints,
  Globe,
  ListChecks,
  Smartphone,
  Terminal,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { toast } from '@/hooks/use-toast'
import {
  formatCustomFieldLabel,
  formatMrr,
  type FeedbackMobileContext,
} from '@/lib/signals-engine'
import type { WidgetTelemetryPayload } from '@/lib/types'

export function FeedbackTelemetryPanel({
  telemetry,
  mobileContext,
  customFields,
  customerPlan,
  customerCompany,
  customerMrrCents,
  fixSpecMarkdown,
}: {
  telemetry: WidgetTelemetryPayload | null
  mobileContext?: FeedbackMobileContext | null
  customFields?: Record<string, string | boolean> | null
  customerPlan?: string | null
  customerCompany?: string | null
  customerMrrCents?: number
  fixSpecMarkdown: string
}) {
  const [copied, setCopied] = React.useState(false)

  const consoleErrors = telemetry?.consoleErrors || []
  const failedRequests = telemetry?.failedRequests || []
  const breadcrumbs = telemetry?.breadcrumbs || []
  const customFieldEntries = Object.entries(customFields || {})
  const hasCustomer = Boolean(customerCompany || customerPlan || (customerMrrCents || 0) > 0)
  const hasTelemetry =
    consoleErrors.length > 0 ||
    failedRequests.length > 0 ||
    breadcrumbs.length > 0 ||
    Boolean(telemetry?.viewport) ||
    Boolean(mobileContext) ||
    customFieldEntries.length > 0

  const handleCopySpec = async () => {
    try {
      await navigator.clipboard.writeText(fixSpecMarkdown)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      toast({
        title: 'Agent Fix Spec copied',
        description: 'Paste into Claude Code, Cursor, Codex, or Devin to fix with full context.',
      })
    } catch {
      toast({
        title: 'Copy failed',
        description: 'Clipboard permission was denied by the browser.',
        variant: 'destructive',
      })
    }
  }

  return (
    <section className="v3-os-window overflow-hidden">
      <div className="v3-os-titlebar">
        <span className="flex items-center gap-2">
          <Terminal className="h-3.5 w-3.5" />
          FLIGHT-RECORDER -&gt; AGENT FIX SPEC
        </span>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void handleCopySpec()}
          className="h-7 gap-1.5 border-[#F386A1] bg-paper px-2.5 font-mono text-[11px] font-bold text-ink hover:bg-flamingo hover:text-ink"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-live" />
              COPIED SPEC
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              COPY FIX SPEC
            </>
          )}
        </Button>
      </div>

      <div className="space-y-4 bg-card p-5 text-card-foreground">
        {hasCustomer && (
          <div className="flex flex-wrap items-center gap-2 border border-border bg-surface-raised px-3.5 py-2.5 text-xs">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Customer:</span>
            {customerCompany && <span className="font-semibold text-foreground">{customerCompany}</span>}
            {customerPlan && <Badge variant="outline">{customerPlan}</Badge>}
            {(customerMrrCents || 0) > 0 && (
              <Badge className="gap-1 border-ink bg-live text-paper">
                <DollarSign className="h-3 w-3" />
                {formatMrr(customerMrrCents)}/mo MRR
              </Badge>
            )}
          </div>
        )}

        {hasTelemetry ? (
          <div className="space-y-3">
            {mobileContext && (
              <div className="space-y-1.5">
                <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-lapis">
                  <Smartphone className="h-3.5 w-3.5" />
                  Mobile Device &amp; Build Telemetry
                </p>
                <div className="grid gap-2 border border-border bg-surface-raised p-3 font-mono text-[11px] sm:grid-cols-2 lg:grid-cols-3">
                  {mobileContext.platform && (
                    <div>
                      <span className="block text-[10px] uppercase text-muted-foreground">Platform</span>
                      <span className="font-semibold uppercase text-foreground">{mobileContext.platform}</span>
                    </div>
                  )}
                  {mobileContext.device && (
                    <div>
                      <span className="block text-[10px] uppercase text-muted-foreground">Device</span>
                      <span className="font-semibold text-foreground">{mobileContext.device}</span>
                    </div>
                  )}
                  {mobileContext.os_version && (
                    <div>
                      <span className="block text-[10px] uppercase text-muted-foreground">OS Version</span>
                      <span className="font-semibold text-foreground">{mobileContext.os_version}</span>
                    </div>
                  )}
                  {(mobileContext.app_version || mobileContext.build_number) && (
                    <div>
                      <span className="block text-[10px] uppercase text-muted-foreground">App / Build</span>
                      <span className="font-semibold text-foreground">
                        {mobileContext.app_version ? `v${mobileContext.app_version}` : ''}
                        {mobileContext.build_number ? ` (#${mobileContext.build_number})` : ''}
                      </span>
                    </div>
                  )}
                  {mobileContext.screen && (
                    <div>
                      <span className="block text-[10px] uppercase text-muted-foreground">Screen</span>
                      <span className="font-semibold text-foreground">{mobileContext.screen}</span>
                    </div>
                  )}
                  {mobileContext.locale && (
                    <div>
                      <span className="block text-[10px] uppercase text-muted-foreground">Locale</span>
                      <span className="font-semibold text-foreground">{mobileContext.locale}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {customFieldEntries.length > 0 && (
              <div className="space-y-1.5">
                <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-foreground">
                  <ListChecks className="h-3.5 w-3.5 text-lapis" />
                  Custom Form Fields ({customFieldEntries.length})
                </p>
                <div className="divide-y divide-border/50 border border-border bg-surface-raised font-mono text-[11px]">
                  {customFieldEntries.map(([key, value]) => (
                    <div key={key} className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                        {formatCustomFieldLabel(key)}
                      </span>
                      <span className="break-words text-foreground">
                        {typeof value === 'boolean' ? (value ? 'Yes' : 'No') : value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {consoleErrors.length > 0 && (
              <div className="space-y-1.5">
                <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-destructive">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Console &amp; Runtime Errors ({consoleErrors.length})
                </p>
                <div className="space-y-1 border border-destructive bg-destructive/5 p-3 font-mono text-[11px]">
                  {consoleErrors.map((err, i) => (
                    <div key={`${err.timestamp}-${i}`} className="break-all leading-5">
                      <span className="mr-1.5 border border-destructive/40 bg-destructive/15 px-1 py-0.5 text-[10px] font-bold uppercase text-destructive">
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
                <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-amber-700 dark:text-amber-400">
                  <Globe className="h-3.5 w-3.5" />
                  Failed Network Requests ({failedRequests.length})
                </p>
                <div className="space-y-1 border border-border bg-surface-raised p-3 font-mono text-[11px]">
                  {failedRequests.map((req, i) => (
                    <div key={`${req.timestamp}-${i}`} className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-foreground">
                        <strong className="mr-1.5">{req.method}</strong>
                        {req.path}
                      </span>
                      <span className="font-bold text-destructive">
                        HTTP {req.status || 'ERR'}{req.durationMs ? ` · ${req.durationMs}ms` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(telemetry?.viewport || telemetry?.appVersion) && (
              <div className="flex flex-wrap items-center gap-3 border border-border bg-surface-raised px-3 py-2 font-mono text-[11px] text-muted-foreground">
                {telemetry.viewport && (
                  <span>
                    <strong className="text-foreground">Viewport:</strong>{' '}
                    {telemetry.viewport.width}x{telemetry.viewport.height}
                  </span>
                )}
                {telemetry.appVersion && (
                  <span>
                    <strong className="text-foreground">App version:</strong>{' '}
                    {telemetry.appVersion}
                  </span>
                )}
              </div>
            )}

            {breadcrumbs.length > 0 && (
              <details className="border border-border bg-surface-soft">
                <summary className="flex cursor-pointer items-center gap-1.5 px-3 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  <Footprints className="h-3.5 w-3.5" />
                  User Breadcrumbs ({breadcrumbs.length})
                </summary>
                <ol className="space-y-1 border-t border-border/40 px-3 py-2 font-mono text-[11px] text-muted-foreground">
                  {breadcrumbs.map((b, i) => (
                    <li key={`${b.timestamp}-${i}`}>
                      {i + 1}. <span className="font-semibold text-foreground">[{b.type}]</span> {b.label}
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </div>
        ) : (
          <p className="font-mono text-xs text-muted-foreground">
            No runtime errors or failed network calls were captured on this submission. You can still copy the Agent Fix Spec above for Claude Code or Cursor.
          </p>
        )}
      </div>
    </section>
  )
}
