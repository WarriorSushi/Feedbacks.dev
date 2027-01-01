import { createHash, createHmac } from 'node:crypto'
import { extractClientIp } from './client-ip.ts'

let warnedMissingRateLimitSecret = false
const MAX_IN_MEMORY_RATE_LIMIT_ENTRIES = 10_000
const inMemoryRateLimitBuckets = new Map<string, { count: number; resetAt: number }>()
let inMemoryAllowed = 0
let inMemoryBlocked = 0

export function resolveRateLimitIdentity(
  request: Request,
  route: string,
  scope?: string,
  options?: { env?: NodeJS.ProcessEnv },
): string | null {
  const ip = extractClientIp(request, options)
  if (ip) return ip

  // Authenticated API-key / project-scoped routes can safely rate-limit by scope when proxy headers are absent (e.g. local dev or direct server-to-server calls).
  if (scope && (route.startsWith('mcp-key-') || route.startsWith('v1-') || route === 'signals-synthesize')) {
    return `scope:${scope}`
  }

  if ((options?.env ?? process.env).NODE_ENV !== 'production') {
    return 'local-dev'
  }

  return null
}

export function buildRateLimitKey(ip: string, scope?: string): string {
  const secret =
    process.env.RATE_LIMIT_HMAC_SECRET ||
    process.env.VOTE_HMAC_SECRET ||
    process.env.BOARD_REPORT_SALT ||
    process.env.CRON_SECRET
  if (!secret) {
    if (!warnedMissingRateLimitSecret) {
      warnedMissingRateLimitSecret = true
      console.warn('[rate-limit] RATE_LIMIT_HMAC_SECRET is not configured; falling back to SHA-256 keyed per caller.')
    }
    return createHash('sha256')
      .update(`fallback\n${ip}\n${scope || 'global'}`)
      .digest('hex')
  }
  return createHmac('sha256', secret)
    .update(`${ip}\n${scope || 'global'}`)
    .digest('hex')
}

function pruneInMemoryRateLimits(now: number): void {
  for (const [bucketKey, bucket] of inMemoryRateLimitBuckets) {
    if (bucket.resetAt <= now) {
      inMemoryRateLimitBuckets.delete(bucketKey)
    }
  }
  while (inMemoryRateLimitBuckets.size >= MAX_IN_MEMORY_RATE_LIMIT_ENTRIES) {
    const oldestKey = inMemoryRateLimitBuckets.keys().next().value
    if (oldestKey === undefined) break
    inMemoryRateLimitBuckets.delete(oldestKey)
  }
}

export function clearInMemoryRateLimits(): void {
  inMemoryRateLimitBuckets.clear()
  inMemoryAllowed = 0
  inMemoryBlocked = 0
}

export function getInMemoryRateLimitStats() {
  return {
    buckets: inMemoryRateLimitBuckets.size,
    allowed: inMemoryAllowed,
    blocked: inMemoryBlocked,
  }
}

export function checkInMemoryRateLimitCore(
  request: Request,
  route: string,
  limit: number,
  windowSeconds: number,
  scope?: string,
  options?: { now?: number; env?: NodeJS.ProcessEnv },
): { allowed: boolean; remaining: number } {
  const identity = resolveRateLimitIdentity(request, route, scope, options)
  if (!identity) {
    inMemoryBlocked += 1
    return { allowed: false, remaining: 0 }
  }

  const now = options?.now ?? Date.now()
  const windowMs = Math.max(1, Math.round(windowSeconds)) * 1000
  const bucketKey = buildRateLimitKey(identity, `${route}:${scope || 'global'}`)
  const existing = inMemoryRateLimitBuckets.get(bucketKey)

  if (!existing || existing.resetAt <= now) {
    if (!existing && inMemoryRateLimitBuckets.size >= MAX_IN_MEMORY_RATE_LIMIT_ENTRIES) {
      pruneInMemoryRateLimits(now)
    }
    inMemoryRateLimitBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs })
    inMemoryAllowed += 1
    return { allowed: true, remaining: Math.max(0, limit - 1) }
  }

  if (existing.count >= limit) {
    inMemoryBlocked += 1
    return { allowed: false, remaining: 0 }
  }

  existing.count += 1
  inMemoryAllowed += 1
  return { allowed: true, remaining: Math.max(0, limit - existing.count) }
}
