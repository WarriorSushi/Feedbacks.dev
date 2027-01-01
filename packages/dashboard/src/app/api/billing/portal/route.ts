import { NextRequest, NextResponse } from 'next/server'
import { createDodoCustomerPortalSession } from '@/lib/dodo'
import { isBillingEnabled } from '@/lib/env'
import { getCurrentUserBillingSummary } from '@/lib/billing'
import { buildBillingReturnUrl } from '@/lib/billing-return-url'
import { checkRateLimit } from '@/lib/rate-limit'

export async function POST(request: NextRequest) {
  try {
    if (!isBillingEnabled()) {
      return NextResponse.json({ error: 'Billing is not configured yet' }, { status: 503 })
    }

    const summary = await getCurrentUserBillingSummary()
    if (!summary) {
      return NextResponse.json({ error: 'You must be signed in to manage billing' }, { status: 401 })
    }

    const rate = await checkRateLimit(request, 'billing-portal', 10, 1, summary.account.user_id)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many portal requests. Please wait a minute.' },
        { status: 429, headers: { 'Retry-After': '60' } },
      )
    }

    if (!summary.account.dodo_customer_id) {
      return NextResponse.json({ error: 'No Dodo customer record exists yet for this account' }, { status: 400 })
    }

    const session = await createDodoCustomerPortalSession({
      customerId: summary.account.dodo_customer_id,
      returnUrl: buildBillingReturnUrl(request, '/billing?portal=return'),
    })

    const portalUrl = session.link || session.portal_url
    if (!portalUrl) {
      return NextResponse.json({ error: 'Dodo did not return a portal URL' }, { status: 502 })
    }

    return NextResponse.json({ url: portalUrl })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown_error'
    console.error('[billing/portal] failed:', message.slice(0, 180))
    const isMissingCustomer = /404|not\s+found|customer/i.test(message)
    if (isMissingCustomer) {
      return NextResponse.json(
        {
          code: 'portal_customer_missing',
          error: 'Your billing profile could not be found in the active payment environment. Start a fresh Pro checkout or contact support.',
        },
        { status: 404 },
      )
    }
    return NextResponse.json(
      { code: 'portal_unavailable', error: 'The billing portal could not be opened right now.' },
      { status: 500 },
    )
  }
}
