import type { SupabaseClient } from '@supabase/supabase-js'
import { loadProjectExtraSecret } from '@/lib/integration-secrets'
import { computeImpactScore } from '@/lib/signals-engine'
import { checkScopedRateLimit } from '@/lib/rate-limit'
import { MRR_PROVIDER_LOOKUP_LIMIT_PER_HOUR } from '@/lib/board-anti-abuse'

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

export async function syncEndUserRecord(
  admin: SupabaseClient,
  input: {
    projectId: string
    externalId?: string | null
    email?: string | null
    name?: string | null
    company?: string | null
    plan?: string | null
    mrrCents: number
    mrrExplicit?: boolean
    verified: boolean
    mrrSource?: 'jwt' | 'stripe' | 'dodo' | null
    externalCustomerId?: string | null
    traits?: Record<string, unknown> | null
  },
): Promise<{ endUserId: string | null; effectiveMrrCents: number }> {
  const cleanEmail = input.email ? input.email.trim().toLowerCase() : null
  const cleanExternalId = input.externalId ? input.externalId.trim() : null
  const now = new Date().toISOString()

  if (!cleanEmail && !cleanExternalId) {
    return { endUserId: null, effectiveMrrCents: input.mrrCents }
  }

  type ExistingEndUser = {
    id: string
    mrr_cents?: number | null
    mrr_verified?: boolean | null
    traits?: Record<string, unknown> | null
  }

  let existing: ExistingEndUser | null = null
  const findExisting = async (by: 'external_id' | 'email', val: string) => {
    const ext = await admin
      .from('end_users')
      .select('id, mrr_cents, mrr_verified, traits')
      .eq('project_id', input.projectId)
      .eq(by, val)
      .maybeSingle()
    if (!ext.error) return (ext.data as ExistingEndUser | null) || null
    const legacy = await admin
      .from('end_users')
      .select('id, mrr_cents, traits')
      .eq('project_id', input.projectId)
      .eq(by, val)
      .maybeSingle()
    return (legacy.data as ExistingEndUser | null) || null
  }

  if (cleanExternalId) {
    existing = await findExisting('external_id', cleanExternalId)
  }
  if (!existing && cleanEmail) {
    existing = await findExisting('email', cleanEmail)
  }

  if (existing?.id) {
    const preserveVerifiedMrr = Boolean(existing.mrr_verified && !input.verified)
    const effectiveMrrCents = preserveVerifiedMrr
      ? existing.mrr_cents || 0
      : input.verified || input.mrrExplicit
        ? input.mrrCents
        : existing.mrr_cents || 0

    const hasIncomingTraits = Boolean(input.traits && Object.keys(input.traits).length > 0)
    const mergedTraits = hasIncomingTraits
      ? {
          ...(existing.traits && typeof existing.traits === 'object' ? existing.traits : {}),
          ...input.traits,
        }
      : undefined

    const baseUpdate: Record<string, unknown> = {
      ...(cleanExternalId ? { external_id: cleanExternalId } : {}),
      ...(cleanEmail ? { email: cleanEmail } : {}),
      ...(input.name ? { name: input.name } : {}),
      ...(!preserveVerifiedMrr && input.company ? { company: input.company } : {}),
      ...(!preserveVerifiedMrr && input.plan ? { plan: input.plan } : {}),
      ...(!preserveVerifiedMrr && (input.verified || input.mrrExplicit)
        ? { mrr_cents: input.mrrCents }
        : {}),
      ...(mergedTraits ? { traits: mergedTraits } : {}),
      last_seen_at: now,
    }

    if (input.verified) {
      const { error } = await admin
        .from('end_users')
        .update({
          ...baseUpdate,
          mrr_verified: true,
          ...(input.mrrSource ? { mrr_source: input.mrrSource } : {}),
          mrr_synced_at: now,
          ...(input.externalCustomerId ? { external_customer_id: input.externalCustomerId } : {}),
        })
        .eq('id', existing.id)
      if (error) {
        await admin.from('end_users').update(baseUpdate).eq('id', existing.id)
      }
    } else {
      await admin.from('end_users').update(baseUpdate).eq('id', existing.id)
    }

    return { endUserId: existing.id, effectiveMrrCents }
  }

  const baseInsert: Record<string, unknown> = {
    project_id: input.projectId,
    external_id: cleanExternalId,
    email: cleanEmail,
    name: input.name || null,
    company: input.company || null,
    plan: input.plan || null,
    mrr_cents: input.mrrCents,
    ...(input.traits ? { traits: input.traits } : {}),
    first_seen_at: now,
    last_seen_at: now,
  }

  if (input.verified) {
    const extIns = await admin
      .from('end_users')
      .insert({
        ...baseInsert,
        mrr_verified: true,
        ...(input.mrrSource ? { mrr_source: input.mrrSource } : {}),
        mrr_synced_at: now,
        ...(input.externalCustomerId ? { external_customer_id: input.externalCustomerId } : {}),
      })
      .select('id')
      .maybeSingle()
    if (!extIns.error) {
      return { endUserId: extIns.data?.id || null, effectiveMrrCents: input.mrrCents }
    }
  }

  const fallbackIns = await admin
    .from('end_users')
    .insert(baseInsert)
    .select('id')
    .maybeSingle()

  return { endUserId: fallbackIns.data?.id || null, effectiveMrrCents: input.mrrCents }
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
  if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail.includes('%') || cleanEmail.includes('_') && !/^[^\s@%]+@[^\s@%]+\.[^\s@%]+$/.test(cleanEmail)) {
    if (!cleanEmail || !/^[^\s@%]+@[^\s@%]+\.[^\s@%]+$/.test(cleanEmail)) return null
  }
  if (cleanEmail.includes('%')) return null

  // Exact lowercased match (never ILIKE, preventing % / _ wildcard MRR spoofing)
  const { data: cached } = await admin
    .from('end_users')
    .select('id, mrr_cents, plan, company, mrr_source, mrr_verified, mrr_synced_at, external_customer_id')
    .eq('project_id', projectId)
    .eq('email', cleanEmail)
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
    const lookupBudget = await checkScopedRateLimit({
      admin,
      route: 'mrr-provider-lookup',
      scopeKey: projectId,
      limit: MRR_PROVIDER_LOOKUP_LIMIT_PER_HOUR,
      windowSeconds: 3600,
    })
    if (!lookupBudget.allowed) return null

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

    await syncEndUserRecord(admin, {
      projectId,
      email: cleanEmail,
      mrrCents: result.mrrCents,
      plan: result.plan,
      company: result.company,
      verified: true,
      mrrSource: result.source,
      externalCustomerId: result.externalCustomerId,
    })
  }

  // Always write authoritative MRR (including 0) so spoofed unverified client identify() MRR is corrected
  await admin
    .from('feedback')
    .update({
      customer_mrr_cents: Math.max(0, result.mrrCents),
      ...(result.plan ? { customer_plan: result.plan } : {}),
      ...(result.company ? { customer_company: result.company } : {}),
    })
    .eq('id', feedbackId)
    .eq('project_id', projectId)

  if (signalId) {
    const [{ data: items }, { data: signal }] = await Promise.all([
      admin
        .from('feedback')
        .select('customer_mrr_cents, vote_count, priority')
        .eq('signal_id', signalId),
      admin
        .from('feedback_signals')
        .select('category, priority')
        .eq('id', signalId)
        .maybeSingle(),
    ])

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
