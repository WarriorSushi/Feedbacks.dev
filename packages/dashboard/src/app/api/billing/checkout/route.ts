import { NextRequest, NextResponse } from 'next/server'
import { createDodoCheckoutSession } from '@/lib/dodo'
import { env, isBillingEnabled } from '@/lib/env'
import { getCurrentUserBillingSummary, getOrCreateBillingAccount } from '@/lib/billing'
import { createServerSupabase, createAdminSupabase } from '@/lib/supabase-server'
import { buildBillingReturnUrl } from '@/lib/billing-return-url'
import { readJsonBody } from '@/lib/api-request'
import { checkRateLimit } from '@/lib/rate-limit'

export async function POST(request: NextRequest) {
  try {
    if (!isBillingEnabled()) {
      return NextResponse.json({ error: 'Billing is not configured yet' }, { status: 503 })
    }

    const supabase = await createServerSupabase()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user?.email) {
      return NextResponse.json({ error: 'You must be signed in to manage billing' }, { status: 401 })
    }

    const rate = await checkRateLimit(request, 'billing-checkout', 10, 1, user.id)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many checkout attempts. Please wait a minute.' },
        { status: 429, headers: { 'Retry-After': '60' } },
      )
    }

    const bodyResult = await readJsonBody<{ billingPeriod?: string }>(request, { maxBytes: 2_048 })
    if (!bodyResult.ok) return bodyResult.response
    const body = bodyResult.data
    const billingPeriod = body?.billingPeriod === 'yearly' ? 'yearly' : 'monthly'
    if (billingPeriod === 'yearly' && !env.DODO_PAYMENTS_PRO_YEARLY_PRODUCT_ID) {
      return NextResponse.json(
        {
          code: 'yearly_not_configured',
          error: 'Annual Pro billing is not enabled in this environment yet. Switch to Monthly ($19/mo) to continue.',
        },
        { status: 400 },
      )
    }
    const productId = billingPeriod === 'yearly'
      ? env.DODO_PAYMENTS_PRO_YEARLY_PRODUCT_ID
      : env.DODO_PAYMENTS_PRO_MONTHLY_PRODUCT_ID

    if (!productId) {
      return NextResponse.json({ error: 'Pro product is not configured' }, { status: 500 })
    }

    const summary = await getCurrentUserBillingSummary()
    if (!summary) {
      return NextResponse.json({ error: 'You must be signed in to manage billing' }, { status: 401 })
    }

    if (summary.account.plan_tier === 'pro' && ['active', 'trialing'].includes(summary.account.billing_status)) {
      return NextResponse.json({ error: 'Your account is already on Pro' }, { status: 400 })
    }

    const session = await createDodoCheckoutSession({
      productId,
      customerEmail: user.email,
      customerName:
        typeof user.user_metadata?.full_name === 'string'
          ? user.user_metadata.full_name
          : typeof user.user_metadata?.name === 'string'
            ? user.user_metadata.name
            : null,
      returnUrl: buildBillingReturnUrl(request, '/billing?checkout=return'),
      metadata: {
        user_id: user.id,
        billing_period: billingPeriod,
      },
    })

    await getOrCreateBillingAccount(user.id, user.email)

    if (session.customer?.customer_id) {
      const admin = await createAdminSupabase()
      const hasPaidThroughAccess = Boolean(
        summary.account.cancel_at_period_end
        && summary.account.current_period_end
        && Date.parse(summary.account.current_period_end) > Date.now(),
      )
      const hasComplimentaryPro = Boolean(
        summary.account.complimentary_pro_until
        && Date.parse(summary.account.complimentary_pro_until) > Date.now(),
      )
      const shouldSetPending =
        !hasPaidThroughAccess
        && !hasComplimentaryPro
        && ['free', 'inactive', 'expired', 'none', 'pending'].includes(summary.account.billing_status)

      const accountUpdate: Record<string, unknown> = {
        dodo_customer_id: session.customer.customer_id,
        billing_email: user.email,
        updated_at: new Date().toISOString(),
      }
      if (shouldSetPending) {
        accountUpdate.billing_status = 'pending'
      }

      await admin
        .from('billing_accounts')
        .update(accountUpdate)
        .eq('user_id', user.id)
    }

    const checkoutUrl = session.checkout_url || session.payment_link
    if (!checkoutUrl) {
      return NextResponse.json({ error: 'Dodo did not return a checkout URL' }, { status: 502 })
    }

    return NextResponse.json({ url: checkoutUrl })
  } catch (error) {
    console.error('[billing/checkout] failed:', error instanceof Error ? error.message.slice(0, 180) : 'unknown_error')
    return NextResponse.json(
      { code: 'checkout_unavailable', error: 'Checkout could not be started right now.' },
      { status: 500 },
    )
  }
}
