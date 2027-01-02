import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminSupabase } from '@/lib/supabase-server'
import { hasE2EBypass } from '@/lib/e2e'
import {
  buildRateLimitKey,
  checkInMemoryRateLimitCore,
  clearInMemoryRateLimits,
  getInMemoryRateLimitStats,
  resolveRateLimitIdentity,
} from './rate-limit-core.ts'
import {
  SIGNAL_BURST_INCREMENT_LIMIT,
  SIGNAL_BURST_WINDOW_SECONDS,
  SIGNAL_ACTOR_DEDUPE_WINDOW_SECONDS,
} from './board-anti-abuse.ts'

export { buildRateLimitKey, clearInMemoryRateLimits, getInMemoryRateLimitStats, resolveRateLimitIdentity }

interface RateLimitRpcResult {
  allowed?: unknown
  remaining?: unknown
}

function parseRateLimitResult(value: unknown, fallbackLimit: number): { allowed: boolean; remaining: number } | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const result = value as RateLimitRpcResult
  if (typeof result.allowed !== 'boolean') return null
  const remaining = typeof result.remaining === 'number' && Number.isFinite(result.remaining)
    ? Math.max(0, Math.floor(result.remaining))
    : result.allowed
      ? Math.max(0, fallbackLimit - 1)
      : 0
  return { allowed: result.allowed, remaining }
}

export function checkInMemoryRateLimit(
  request: Request,
  route: string,
  limit: number,
  windowSeconds: number,
  scope?: string,
  options?: { now?: number; env?: NodeJS.ProcessEnv },
): { allowed: boolean; remaining: number } {
  if (hasE2EBypass(request)) {
    return { allowed: true, remaining: limit }
  }
  return checkInMemoryRateLimitCore(request, route, limit, windowSeconds, scope, options)
}

async function checkRateLimitLegacy(
  request: Request,
  route: string,
  limit: number,
  windowMinutes: number,
  scope?: string,
): Promise<{ allowed: boolean; remaining: number }> {
  const identity = resolveRateLimitIdentity(request, route, scope)
  if (!identity) {
    return { allowed: false, remaining: 0 }
  }

  const key = buildRateLimitKey(identity, scope)
  const admin = await createAdminSupabase()
  const now = new Date()
  const windowStart = new Date(now.getTime() - windowMinutes * 60 * 1000).toISOString()

  await admin
    .from('rate_limits')
    .delete()
    .eq('key', key)
    .eq('route', route)
    .lt('created_at', windowStart)

  const { count } = await admin
    .from('rate_limits')
    .select('*', { count: 'exact', head: true })
    .eq('key', key)
    .eq('route', route)
    .gte('created_at', windowStart)

  const current = count ?? 0

  if (current >= limit) {
    return { allowed: false, remaining: 0 }
  }

  await admin.from('rate_limits').insert({
    id: crypto.randomUUID(),
    key,
    route,
    created_at: now.toISOString(),
  })

  return { allowed: true, remaining: limit - current - 1 }
}

export async function checkRateLimit(
  request: Request,
  route: string,
  limit: number = 10,
  windowMinutes: number = 1,
  scope?: string,
): Promise<{ allowed: boolean; remaining: number }> {
  if (hasE2EBypass(request)) {
    return { allowed: true, remaining: limit }
  }

  const identity = resolveRateLimitIdentity(request, route, scope)
  // Reject public unauthenticated requests with no identifiable IP in production
  if (!identity) {
    return { allowed: false, remaining: 0 }
  }

  const key = buildRateLimitKey(identity, scope)
  const admin = await createAdminSupabase()
  const { data, error } = await admin.rpc('check_rate_limit', {
    p_key: key,
    p_route: route,
    p_limit: limit,
    p_window_seconds: Math.max(1, Math.round(windowMinutes * 60)),
  })

  const parsed = parseRateLimitResult(data, limit)
  if (!error && parsed) return parsed

  return checkRateLimitLegacy(request, route, limit, windowMinutes, scope)
}

async function checkScopedRateLimitLegacy(
  admin: SupabaseClient,
  key: string,
  route: string,
  limit: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; remaining: number }> {
  const now = new Date()
  const windowStart = new Date(now.getTime() - windowSeconds * 1000).toISOString()

  await admin
    .from('rate_limits')
    .delete()
    .eq('key', key)
    .eq('route', route)
    .lt('created_at', windowStart)

  const { count } = await admin
    .from('rate_limits')
    .select('*', { count: 'exact', head: true })
    .eq('key', key)
    .eq('route', route)
    .gte('created_at', windowStart)

  const current = count ?? 0
  if (current >= limit) {
    return { allowed: false, remaining: 0 }
  }

  await admin.from('rate_limits').insert({
    id: crypto.randomUUID(),
    key,
    route,
    created_at: now.toISOString(),
  })

  return { allowed: true, remaining: Math.max(0, limit - current - 1) }
}

/**
 * Atomic global/entity-scoped rate limit (independent of client IP).
 * Uses the existing `check_rate_limit` RPC and `public.rate_limits` table.
 */
export async function checkScopedRateLimit(input: {
  request?: Request
  route: string
  scopeKey: string
  limit: number
  windowSeconds: number
  admin?: SupabaseClient
}): Promise<{ allowed: boolean; remaining: number }> {
  if (input.request && hasE2EBypass(input.request)) {
    return { allowed: true, remaining: input.limit }
  }

  const normalizedWindowSeconds = Math.max(1, Math.min(86400, Math.round(input.windowSeconds)))
  const key = buildRateLimitKey('global', `${input.route}:${input.scopeKey}`)
  const admin = input.admin ?? (await createAdminSupabase())

  const { data, error } = await admin.rpc('check_rate_limit', {
    p_key: key,
    p_route: input.route,
    p_limit: input.limit,
    p_window_seconds: normalizedWindowSeconds,
  })

  const parsed = parseRateLimitResult(data, input.limit)
  if (!error && parsed) return parsed

  return checkScopedRateLimitLegacy(admin, key, input.route, input.limit, normalizedWindowSeconds)
}

/**
 * Read-only count of active rate-limit hits for a scoped key within windowSeconds.
 */
export async function peekScopedRateLimitCount(
  admin: SupabaseClient,
  route: string,
  scopeKey: string,
  windowSeconds: number,
): Promise<number> {
  const normalizedWindowSeconds = Math.max(1, Math.min(86400, Math.round(windowSeconds)))
  const key = buildRateLimitKey('global', `${route}:${scopeKey}`)
  const windowStart = new Date(Date.now() - normalizedWindowSeconds * 1000).toISOString()

  const { count } = await admin
    .from('rate_limits')
    .select('*', { count: 'exact', head: true })
    .eq('key', key)
    .eq('route', route)
    .gte('created_at', windowStart)

  return count ?? 0
}

/**
 * Deletes active rows for a scoped rate-limit marker (e.g. after flushing a pending hourly rollup).
 */
export async function clearScopedRateLimit(
  admin: SupabaseClient,
  route: string,
  scopeKey: string,
): Promise<void> {
  const key = buildRateLimitKey('global', `${route}:${scopeKey}`)
  await admin.from('rate_limits').delete().eq('key', key).eq('route', route)
}

/**
 * Returns the set of hashed scoped keys currently active within windowSeconds for a route.
 */
export async function listActiveScopedRateLimitKeys(
  admin: SupabaseClient,
  route: string,
  windowSeconds: number,
): Promise<Set<string>> {
  const normalizedWindowSeconds = Math.max(1, Math.min(86400, Math.round(windowSeconds)))
  const windowStart = new Date(Date.now() - normalizedWindowSeconds * 1000).toISOString()

  const { data } = await admin
    .from('rate_limits')
    .select('key')
    .eq('route', route)
    .gte('created_at', windowStart)
    .limit(500)

  return new Set((data || []).map((row) => String(row.key)))
}

/**
 * Anti-poisoning guard for signal auto-clustering:
 * - At most 1 signal count/MRR/impact bump per actor (email or IP) per signal per 24h
 * - At most SIGNAL_BURST_INCREMENT_LIMIT bumps per signal per 10 min globally
 */
export async function evaluateSignalAutoClusterGuard(input: {
  admin: SupabaseClient
  request?: Request
  signalId: string
  actorFingerprint: string
}): Promise<{ allowIncrement: boolean; reason?: 'actor_dedupe' | 'burst_cap' }> {
  if (input.request && hasE2EBypass(input.request)) {
    return { allowIncrement: true }
  }

  const actorCheck = await checkScopedRateLimit({
    admin: input.admin,
    route: 'signal-actor-dedupe',
    scopeKey: `${input.signalId}:${input.actorFingerprint}`,
    limit: 1,
    windowSeconds: SIGNAL_ACTOR_DEDUPE_WINDOW_SECONDS,
  })
  if (!actorCheck.allowed) {
    return { allowIncrement: false, reason: 'actor_dedupe' }
  }

  const burstCheck = await checkScopedRateLimit({
    admin: input.admin,
    route: 'signal-burst-cap',
    scopeKey: input.signalId,
    limit: SIGNAL_BURST_INCREMENT_LIMIT,
    windowSeconds: SIGNAL_BURST_WINDOW_SECONDS,
  })
  if (!burstCheck.allowed) {
    return { allowIncrement: false, reason: 'burst_cap' }
  }

  return { allowIncrement: true }
}
