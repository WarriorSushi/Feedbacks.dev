import type { SupabaseClient } from '@supabase/supabase-js'
import { loadProjectExtraSecret } from '@/lib/integration-secrets'
import { computeImpactScore } from '@/lib/signals-engine'

export type MrrProvider = 'stripe' | 'dodo'

export interface MrrLookupResult {
  mrrCents: number
  plan: string | null
  company: string | null
  externalCustomerId: string | null
  source: MrrProvider
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000

function normalizePriceToMonthlyCents(unitAmount: number, interval?: string, intervalCount = 1): number {
  const count = Math.max(1, intervalCount || 1)
  if (!Number.isFinite(unitAmount) || unitAmount <= 0) return 0
  switch (interval) {
    case 'year':
      return Math.round(unitAmount / (12 * count))
    case 'week':
      return Math.round((unitAmount * 52) / (12 * count))
    case 'day':
      return Math.round((unitAmount * 30) / count)
    case 'month':
    default:
      return Math.round(unitAmount / count)
  }
}

export async function lookupStripeMrrByEmail(email: string, apiKey: string): Promise<MrrLookupResult | null> {
  const cleanEmail = email.trim().toLowerCase()
  if (!cleanEmail || !cleanEmail.includes('@')) return null

  const url = new URL('https://api.stripe.com/v1/customers')
  url.searchParams.set('email', cleanEmail)
  url.searchParams.set('limit', '3')
  url.searchParams.append('expand[]', 'data.subscriptions')

  const res = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(5_000),
  })
  if (!res.ok) return null

  const json = (await res.json()) as {
    data?: Array<{
      id?: string
      name?: string | null
      subscriptions?: {
        data?: Array<{
          status?: string
          items?: {
            data?: Array<{
              quantity?: number
              price?: {
                unit_amount?: number | null
                nickname?: string | null
                recurring?: { interval?: string; interval_count?: number } | null
              }
            }>
          }
        }>
      }
    }>
  }

  const customers = json.data || []
  if (customers.length === 0) return null

  let totalMrrCents = 0
  let plan: string | null = null
  const primary = customers[0]

  for (const customer of customers) {
    for (const sub of customer.subscriptions?.data || []) {
      if (sub.status !== 'active' && sub.status !== 'trialing' && sub.status !== 'past_due') continue
      for (const item of sub.items?.data || []) {
        const unitAmount = item.price?.unit_amount ?? 0
        const qty = Math.max(1, item.quantity ?? 1)
        const monthly = normalizePriceToMonthlyCents(
          unitAmount * qty,
          item.price?.recurring?.interval,
          item.price?.recurring?.interval_count,
        )
        totalMrrCents += monthly
        if (!plan && item.price?.nickname) plan = item.price.nickname
      }
    }
  }

  return {
    mrrCents: Math.max(0, totalMrrCents),
    plan,
    company: primary.name || null,
    externalCustomerId: primary.id || null,
    source: 'stripe',
  }
}

export async function lookupDodoMrrByEmail(email: string, apiKey: string): Promise<MrrLookupResult | null> {
  const cleanEmail = email.trim().toLowerCase()
  if (!cleanEmail || !cleanEmail.includes('@')) return null

  const baseUrl = apiKey.startsWith('live_') || process.env.DODO_PAYMENTS_ENVIRONMENT === 'live'
    ? 'https://live.dodopayments.com'
    : 'https://test.dodopayments.com'

  const res = await fetch(`${baseUrl}/subscriptions?customer_email=${encodeURIComponent(cleanEmail)}&status=active`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(5_000),
  })
  if (!res.ok) return null

  const json = (await res.json()) as {
    items?: Array<{
      subscription_id?: string
      customer?: { customer_id?: string; name?: string | null }
      product_id?: string
      recurring_pre_tax_amount?: number
      payment_frequency_interval?: string
      payment_frequency_count?: number
    }>
  }

  const items = json.items || []
  if (items.length === 0) return null

  let totalMrrCents = 0
  for (const sub of items) {
    const rawInterval = (sub.payment_frequency_interval || 'Month').toLowerCase()
    totalMrrCents += normalizePriceToMonthlyCents(
      sub.recurring_pre_tax_amount ?? 0,
      rawInterval,
      sub.payment_frequency_count ?? 1,
    )
  }

  return {
    mrrCents: Math.max(0, totalMrrCents),
    plan: items[0].product_id || null,
    company: items[0].customer?.name || null,
    externalCustomerId: items[0].customer?.customer_id || null,
    source: 'dodo',
  }
}

export async function enrichFeedbackMrrFromProviders({
  admin,
  projectId,
  feedbackId,
  signalId,
  email,
}: {
  admin: SupabaseClient
  projectId: string
  feedbackId: string
  signalId?: string | null
  email: string
}): Promise<MrrLookupResult | null> {
  const cleanEmail = email.trim().toLowerCase()
  if (!cleanEmail || !cleanEmail.includes('@')) return null

  // Check cached verified MRR in end_users first (24h TTL)
  const { data: cached } = await admin
    .from('end_users')
    .select('id, mrr_cents, plan, company, mrr_source, mrr_verified, mrr_synced_at, external_customer_id')
    .eq('project_id', projectId)
    .ilike('email', cleanEmail)
    .maybeSingle()

  let result: MrrLookupResult | null = null
  if (
    cached &&
    cached.mrr_verified &&
    cached.mrr_synced_at &&
    Date.now() - Date.parse(cached.mrr_synced_at) < CACHE_TTL_MS &&
    (cached.mrr_source === 'stripe' || cached.mrr_source === 'dodo')
  ) {
    result = {
      mrrCents: cached.mrr_cents || 0,
      plan: cached.plan || null,
      company: cached.company || null,
      externalCustomerId: cached.external_customer_id || null,
      source: cached.mrr_source,
    }
  } else {
    const [stripeKey, dodoKey] = await Promise.all([
      loadProjectExtraSecret(admin, projectId, 'stripe_mrr'),
      loadProjectExtraSecret(admin, projectId, 'dodo_mrr'),
    ])
    if (stripeKey) {
      result = await lookupStripeMrrByEmail(cleanEmail, stripeKey).catch(() => null)
    }
    if (!result && dodoKey) {
      result = await lookupDodoMrrByEmail(cleanEmail, dodoKey).catch(() => null)
    }
    if (!result) return null

    // Best-effort cache write (gracefully ignores missing migration 070 columns)
    await admin
      .from('end_users')
      .upsert({
        project_id: projectId,
        email: cleanEmail,
        mrr_cents: result.mrrCents,
        plan: result.plan,
        company: result.company,
        mrr_source: result.source,
        mrr_verified: true,
        mrr_synced_at: new Date().toISOString(),
        external_customer_id: result.externalCustomerId,
        last_seen_at: new Date().toISOString(),
      }, { onConflict: 'project_id,email' })
  }

  if (result.mrrCents <= 0) return result

  await admin
    .from('feedback')
    .update({
      customer_mrr_cents: result.mrrCents,
      ...(result.plan ? { customer_plan: result.plan } : {}),
      ...(result.company ? { customer_company: result.company } : {}),
    })
    .eq('id', feedbackId)
    .eq('project_id', projectId)

  if (signalId) {
    const { data: items } = await admin
      .from('feedback')
      .select('customer_mrr_cents, vote_count, priority')
      .eq('signal_id', signalId)
    const { data: signal } = await admin
      .from('feedback_signals')
      .select('category, priority')
      .eq('id', signalId)
      .maybeSingle()

    if (items && signal) {
      const totalMrrCents = items.reduce((sum, row) => sum + (row.customer_mrr_cents || 0), 0)
      const voteCount = items.reduce((sum, row) => sum + (row.vote_count || 0), 0)
      const impactScore = computeImpactScore({
        feedbackCount: items.length,
        voteCount,
        totalMrrCents,
        priority: signal.priority,
      })
      await admin
        .from('feedback_signals')
        .update({ total_mrr_cents: totalMrrCents, impact_score: impactScore, updated_at: new Date().toISOString() })
        .eq('id', signalId)
    }
  }

  return result
}
