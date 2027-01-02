'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { InfoTip } from '@/components/ui/info-tip'
import { toast } from '@/hooks/use-toast'
import type { BillingSummary } from '@/lib/types'
import type { BillingMode } from '@/lib/billing-mode'
import { ArrowUpRight, BarChart3, Check, Gift, Loader2, ShieldCheck } from 'lucide-react'

interface BillingClientProps {
  initialSummary: BillingSummary
  billingMode: BillingMode
}

function formatPeriodEnd(value: string | null) {
  if (!value) return 'Not set'
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function formatMoney(amount: number | null, currency: string | null) {
  if (amount === null || !currency) return 'Not available yet'
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(amount / 100)
  } catch {
    return `${amount / 100} ${currency}`
  }
}

function formatBillingInterval(interval: string | null, count: number | null) {
  if (!interval) return 'Not available yet'
  const amount = count || 1
  return amount === 1 ? `Every ${interval}` : `Every ${amount} ${interval}s`
}

export function BillingClient({ initialSummary, billingMode }: BillingClientProps) {
  const [summary, setSummary] = React.useState(initialSummary)
  const [checkoutLoading, setCheckoutLoading] = React.useState(false)
  const [portalLoading, setPortalLoading] = React.useState(false)
  const [syncing, setSyncing] = React.useState(false)
  const searchParams = useSearchParams()
  const router = useRouter()
  const hasProIntent = searchParams.get('intent') === 'pro'
  const [billingPeriod, setBillingPeriod] = React.useState<'monthly' | 'yearly'>(() =>
    searchParams.get('period') === 'yearly' ? 'yearly' : 'monthly',
  )

  const refreshSummary = React.useCallback(async () => {
    setSyncing(true)
    try {
      const response = await fetch('/api/billing/sync', { cache: 'no-store' })
      if (!response.ok) {
        throw new Error('Failed to refresh billing state')
      }
      const next = await response.json()
      setSummary(next)
      router.refresh()
      return next
    } catch (error) {
      toast({
        title: 'Failed to refresh billing',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      })
      return null
    } finally {
      setSyncing(false)
    }
  }, [router])

  const checkoutReturned = searchParams.get('checkout') === 'return'
  const portalReturned = searchParams.get('portal') === 'return'
  const [returnPollState, setReturnPollState] = React.useState<'idle' | 'confirming' | 'confirmed' | 'pending' | 'portal_updated'>('idle')

  React.useEffect(() => {
    if (portalReturned) {
      setReturnPollState('portal_updated')
      void refreshSummary()
      return
    }
    if (!checkoutReturned) return

    let cancelled = false
    const delays = [0, 2000, 3000, 4000, 5000]
    setReturnPollState('confirming')

    const run = async () => {
      for (const delay of delays) {
        if (cancelled) return
        if (delay > 0) {
          await new Promise((resolve) => window.setTimeout(resolve, delay))
        }
        if (cancelled) return
        const next = await refreshSummary()
        if (cancelled) return
        if (next?.entitlements?.planTier === 'pro') {
          setReturnPollState('confirmed')
          return
        }
      }
      if (!cancelled) {
        setReturnPollState('pending')
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [checkoutReturned, portalReturned, refreshSummary])

  const startCheckout = async () => {
    setCheckoutLoading(true)
    try {
      const response = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ billingPeriod }),
      })

      const payload = await response.json()
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to start checkout')
      }

      if (!payload.url) {
        throw new Error('Checkout URL missing')
      }

      window.location.href = payload.url
    } catch (error) {
      toast({
        title: 'Checkout failed',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      })
      setCheckoutLoading(false)
    }
  }

  const openPortal = async () => {
    setPortalLoading(true)
    try {
      const response = await fetch('/api/billing/portal', { method: 'POST' })
      const payload = await response.json()
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to open billing portal')
      }

      if (!payload.url) {
        throw new Error('Portal URL missing')
      }

      window.location.href = payload.url
    } catch (error) {
      toast({
        title: 'Portal failed',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      })
      setPortalLoading(false)
    }
  }

  const projectLimitText = summary.entitlements.projectLimit ? `${summary.usage.projectCount}/${summary.entitlements.projectLimit}` : `${summary.usage.projectCount}`
  const feedbackLimitText = summary.entitlements.feedbackMonthlyLimit
    ? `${summary.usage.feedbackThisMonth}/${summary.entitlements.feedbackMonthlyLimit}`
    : `${summary.usage.feedbackThisMonth}`
  const complimentaryProActive = Boolean(
    summary.account.complimentary_pro_until &&
    new Date(summary.account.complimentary_pro_until).getTime() > Date.now(),
  )
  const paidProActive = summary.account.plan_tier === 'pro' &&
    (summary.account.billing_status === 'active' || summary.account.billing_status === 'trialing')
  const cancellationScheduled = Boolean(
    summary.account.cancel_at_period_end &&
    summary.account.current_period_end &&
    new Date(summary.account.current_period_end).getTime() > Date.now(),
  )
  const cancellationAccessEnd = cancellationScheduled
    ? [summary.account.current_period_end, summary.account.grace_ends_at]
        .filter((value): value is string => Boolean(value))
        .sort((left, right) => new Date(right).getTime() - new Date(left).getTime())[0]
    : null
  const effectivePro = summary.entitlements.planTier === 'pro'
  const billingEnabled = billingMode !== 'disabled'
  const testPayments = billingMode === 'test'

  const statusBadgeLabel = cancellationScheduled
    ? 'Cancels soon'
    : complimentaryProActive && !paidProActive
      ? 'Complimentary Pro'
      : summary.account.billing_status
        ? summary.account.billing_status.charAt(0).toUpperCase() + summary.account.billing_status.slice(1).replace(/_/g, ' ')
        : 'Free'

  return (
    <div className="overflow-hidden border border-border bg-card shadow-[var(--shadow-card)]">
      <section>
        <header className="border-b bg-surface-raised px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={effectivePro ? 'default' : 'secondary'}>
              {summary.entitlements.label}
            </Badge>
            <Badge variant="outline">{statusBadgeLabel}</Badge>
            {testPayments && <Badge variant="outline" className="font-mono text-[10px]">Sandbox</Badge>}
            {!billingEnabled && <Badge variant="outline">Checkout unavailable</Badge>}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight">{effectivePro ? 'Your feedbacks operation is fully unlocked' : hasProIntent ? 'Finish upgrading to Pro' : 'Turn feedbacks into a shipping system'}</h2>
            <InfoTip
              label="Explain Free vs Pro billing"
              title="Flat $19/mo for your whole product operation"
              description="Unlike seat-taxed tools ($79-$399/mo), Pro is a flat $19/mo with unlimited projects, unlimited monthly submissions, 365-day MRR & URL analytics, subscriber changelog emails, and full white-label branding."
              useCase="Cancel any time with zero data loss: downgrading keeps 100% of your feedbacks history and simply freezes projects above the 2-project Free limit."
            />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {effectivePro ? 'Every project, integration, advanced update control, and branding option stays available.' : 'Pro removes the ceilings when feedbacks becomes part of how your product team ships.'}
          </p>
          {cancellationScheduled && (
            <div className="mt-4 flex items-start gap-3 border-y border-amber-500/30 bg-amber-500/10 px-3 py-3 text-sm">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p><strong>Your data is safe.</strong> Your Pro access remains active through {formatPeriodEnd(cancellationAccessEnd)}. After that, Free limits return and extra projects are frozen, never deleted.</p>
            </div>
          )}
          {returnPollState !== 'idle' && (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-border bg-surface-soft px-3.5 py-2.5 text-xs text-foreground"
            >
              <span className="inline-flex items-center gap-2">
                {returnPollState === 'confirming' && <Loader2 className="h-3.5 w-3.5 animate-spin text-lapis" />}
                {returnPollState === 'confirming' && 'Confirming your Pro activation with our payment provider...'}
                {returnPollState === 'confirmed' && 'Pro is active. Every limit has been lifted immediately.'}
                {returnPollState === 'pending' && 'Payment is still confirming. Click Refresh status in a moment if Pro has not appeared yet.'}
                {returnPollState === 'portal_updated' && 'Returned from billing portal. Your subscription status has been refreshed.'}
              </span>
            </div>
          )}
          {testPayments && (
            <p className="mt-2.5 text-xs text-muted-foreground">
              Sandbox billing is enabled. No real charges are made in this environment.
            </p>
          )}
          {!billingEnabled && !effectivePro && (
            <p className="mt-3 max-w-2xl rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-foreground">
              Self-serve Pro checkout is temporarily unavailable. Your Free workspace remains active: try again shortly or contact support.
            </p>
          )}
        </header>
        <div className="space-y-4 p-5 sm:p-6">
          <div className="divide-y border-y bg-surface-raised/60">
            {[
              {
                label: 'Projects',
                value: projectLimitText,
                hint: summary.entitlements.projectLimit ? 'Free plan limit' : 'Unlimited on Pro',
              },
              {
                label: 'Feedbacks this month',
                value: feedbackLimitText,
                hint: summary.entitlements.feedbackMonthlyLimit ? 'Monthly quota' : 'Unlimited on Pro',
              },
              ...(paidProActive || cancellationScheduled
                ? [
                    {
                      label: summary.account.cancel_at_period_end ? 'Access until' : 'Next charge',
                      value: formatPeriodEnd(cancellationAccessEnd || summary.account.current_period_end),
                      hint: summary.account.cancel_at_period_end ? 'Cancels after this period' : 'Subscription renewal date',
                    },
                    {
                      label: 'Recurring amount',
                      value: formatMoney(summary.account.recurring_amount, summary.account.billing_currency),
                      hint: formatBillingInterval(summary.account.billing_interval, summary.account.billing_interval_count),
                    },
                  ]
                : complimentaryProActive
                  ? [
                    {
                      label: 'Complimentary access until',
                      value: formatPeriodEnd(summary.account.complimentary_pro_until),
                      hint: 'Early Adopter or referral reward access',
                    },
                  ]
                  : [
                    {
                      label: 'Feedbacks history',
                      value: 'Full history',
                      hint: 'Free accounts keep and can view every feedbacks item',
                    },
                  ]),
            ].map((item) => (
              <div key={item.label} className="grid gap-1.5 px-4 py-3 sm:grid-cols-[180px_minmax(0,1fr)_220px] sm:items-center">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{item.label}</p>
                <div className="space-y-1.5">
                  <p className="text-lg font-semibold tabular-nums" suppressHydrationWarning>{item.value}</p>
                  {item.label === 'Projects' && summary.entitlements.projectLimit ? (
                    <div className="h-1.5 max-w-[180px] overflow-hidden bg-surface-inset">
                      <div className="h-full bg-lapis" style={{ width: `${Math.min(100, (summary.usage.projectCount / summary.entitlements.projectLimit) * 100)}%` }} />
                    </div>
                  ) : null}
                  {item.label === 'Feedbacks this month' && summary.entitlements.feedbackMonthlyLimit ? (
                    <div className="h-1.5 max-w-[180px] overflow-hidden bg-surface-inset">
                      <div className="h-full bg-teal" style={{ width: `${Math.min(100, (summary.usage.feedbackThisMonth / summary.entitlements.feedbackMonthlyLimit) * 100)}%` }} />
                    </div>
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground sm:text-right">{item.hint}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!paidProActive && !cancellationScheduled && (
              <div role="tablist" aria-label="Billing interval" className="segmented-track">
                <button
                  type="button"
                  role="tab"
                  aria-selected={billingPeriod === 'monthly'}
                  onClick={() => setBillingPeriod('monthly')}
                  className="segmented-item h-8 px-3 text-xs"
                >
                  Monthly ($19/mo)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={billingPeriod === 'yearly'}
                  onClick={() => setBillingPeriod('yearly')}
                  className="segmented-item h-8 px-3 text-xs"
                >
                  Annual ($15/mo · Save 21%)
                </button>
              </div>
            )}
            {!paidProActive && !cancellationScheduled && billingPeriod === 'yearly' && (
              <span className="font-mono text-xs text-emerald-700 dark:text-live">
                Billed $180/yr · Save $48/yr
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {paidProActive || cancellationScheduled ? (
              <Button onClick={openPortal} disabled={portalLoading || !summary.billingEnabled}>
                {portalLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {cancellationScheduled ? 'Keep Pro active' : 'Manage billing'}
              </Button>
            ) : complimentaryProActive ? (
              <Button variant="outline" onClick={startCheckout} disabled={checkoutLoading || !billingEnabled}>
                {checkoutLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {testPayments
                  ? `Subscribe early (${billingPeriod === 'yearly' ? '$180/yr' : '$19/mo'} sandbox)`
                  : billingPeriod === 'yearly' ? 'Subscribe to Pro, $15/mo ($180/yr)' : 'Subscribe to Pro, $19/month'}
              </Button>
            ) : (
              <Button onClick={startCheckout} disabled={checkoutLoading || !billingEnabled}>
                {checkoutLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {testPayments
                  ? `Run test checkout, ${billingPeriod === 'yearly' ? '$180/yr' : '$19/month'}`
                  : billingPeriod === 'yearly' ? 'Upgrade to Pro, $15/mo ($180/yr)' : 'Upgrade to Pro, $19/month'}{' '}
                <ArrowUpRight className="ml-2 h-4 w-4" />
              </Button>
            )}
            <Button variant="outline" onClick={() => void refreshSummary()} disabled={syncing}>
              {syncing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Refresh status
            </Button>
            <Button variant="ghost" asChild className="gap-1.5 text-muted-foreground hover:text-foreground">
              <Link href="/analytics">
                <BarChart3 className="h-4 w-4 text-lapis" />
                {effectivePro ? 'Open Analytics' : 'Preview Pro Analytics'}
              </Link>
            </Button>
            {!effectivePro && (
              <>
                <Button variant="ghost" asChild className="gap-1.5 text-muted-foreground hover:text-foreground">
                  <Link href="/invites">
                    <Gift className="h-4 w-4 text-flamingo" />
                    Invite 5 builders for 30d Pro
                  </Link>
                </Button>
                <Button variant="ghost" asChild className="gap-1.5 text-muted-foreground hover:text-foreground">
                  <Link href="/early-access">
                    <ShieldCheck className="h-4 w-4 text-lapis" />
                    Early Adopter (12mo Pro)
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="border-t">
        <header className="border-b bg-surface-raised px-5 py-4 sm:px-6">
          <h2 className="font-semibold">Free is for starting. Pro is for operating.</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The core workflow stays useful on Free. Pro removes the limits that interrupt an active product team.
          </p>
          <p className="mt-2 font-mono text-[11px] text-muted-foreground sm:hidden">
            Swipe table horizontally to compare Free &amp; Pro &rarr;
          </p>
        </header>
        <div className="overflow-x-auto p-5 sm:p-6">
          <table className="w-full min-w-[620px] border-collapse border-y text-left text-sm">
            <thead>
              <tr className="border-b bg-muted/25 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="px-4 py-3 font-semibold">Capability</th>
                <th scope="col" className="w-[170px] px-4 py-3 font-semibold">Free ($0 forever)</th>
                <th scope="col" className="w-[210px] px-4 py-3 font-semibold text-foreground">
                  {billingPeriod === 'yearly' ? 'Pro, $15/mo ($180/yr)' : 'Pro, $19/month flat'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {[
                ['Live projects', '2 projects', 'Unlimited projects'],
                ['Feedbacks volume & tracked voters', '500 / month · Unlimited voters', 'Unlimited feedbacks & tracked voters'],
                ['Seamless JWT End-User SSO & verified MRR', 'Not included', 'Included (HS256 auto-login + verified MRR)'],
                ['Private / internal boards', 'Public & unlisted boards', 'Password, email-domain OTP, or JWT-only access'],
                ['Automatic Stripe & Dodo MRR enrichment', 'Manual identify() only', 'Server-side Stripe & Dodo MRR enrichment'],
                ['Product Analytics & MRR insights', '7-day overview + exports', '365-day trends, MRR at risk & URL heatmaps'],
                ['36-tool Remote MCP & Capture Links', 'OAuth 2.1 + 1 scoped key · 3 links', 'Unlimited scoped MCP keys & Capture Links'],
                ['Changelog & closed-loop emails', 'In-app + public board', 'Subscriber email broadcasts + status alerts'],
                ['Owner email alerts & daily digests', 'Not included', 'Instant alerts + daily digest'],
                ['Custom branding & white-label', '8 styles · feedbacks.dev badge', 'Hide badge + custom CSS on board & widget'],
                ['Webhooks & GitHub / Linear / Jira sync', '1 endpoint, 10 logs', 'Unlimited endpoints & full delivery logs'],
                ['Product updates ("What\'s new")', '3 active, 7-day metrics', 'Unlimited active, scheduling, 90-day CTR'],
              ].map(([feature, free, pro]) => (
                <tr key={feature}>
                  <th scope="row" className="px-4 py-3 font-medium text-foreground">{feature}</th>
                  <td className="px-4 py-3 text-muted-foreground">{free}</td>
                  <td className="px-4 py-3 font-medium text-foreground">
                    <span className="flex items-center gap-2"><Check className="h-4 w-4 shrink-0 text-primary" />{pro}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-xs leading-5 text-muted-foreground">Checkout, subscriptions, and tax invoices are processed securely by Dodo Payments. Cancel any time in the billing portal. You keep Pro through the paid period and receive reminders on its final three days. Downgrades preserve all data and freeze only projects above the Free limit.</p>
        </div>
      </section>
    </div>
  )
}
