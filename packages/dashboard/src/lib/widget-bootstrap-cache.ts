import type { WidgetBootstrapResponse } from '@feedbacks/shared'
import type { WidgetOriginRestriction } from './origin-allowlist.ts'

export const DEFAULT_BOOTSTRAP_CACHE_TTL_MS = 20_000
export const UNAVAILABLE_BOOTSTRAP_CACHE_TTL_MS = 15_000
export const DEFAULT_BOOTSTRAP_CACHE_MAX_ENTRIES = 1_000
export const INSTALL_HEARTBEAT_INTERVAL_MS = 15 * 60 * 1000
const MAX_HEARTBEAT_ENTRIES = 2_000

export interface CachedWidgetBootstrap {
  projectId: string | null
  ownerUserId: string | null
  originRestriction?: WidgetOriginRestriction | null
  response: WidgetBootstrapResponse
  etag: string
  responseCacheHeader: string
  feedback: boolean
  updates: boolean
  expiresAt: number
}

const bootstrapCache = new Map<string, CachedWidgetBootstrap>()
const installHeartbeatAt = new Map<string, number>()
let cacheHits = 0
let cacheMisses = 0
let cacheInvalidations = 0

export function getCachedWidgetBootstrap(
  projectKey: string,
  now = Date.now(),
): CachedWidgetBootstrap | null {
  const entry = bootstrapCache.get(projectKey)
  if (!entry) {
    cacheMisses += 1
    return null
  }
  if (entry.expiresAt <= now) {
    bootstrapCache.delete(projectKey)
    cacheMisses += 1
    return null
  }
  // Refresh LRU recency
  bootstrapCache.delete(projectKey)
  bootstrapCache.set(projectKey, entry)
  cacheHits += 1
  return entry
}

export function setCachedWidgetBootstrap(
  projectKey: string,
  entry: Omit<CachedWidgetBootstrap, 'expiresAt'>,
  options?: { ttlMs?: number; maxEntries?: number; now?: number },
): void {
  const ttlMs = options?.ttlMs ?? DEFAULT_BOOTSTRAP_CACHE_TTL_MS
  const maxEntries = options?.maxEntries ?? DEFAULT_BOOTSTRAP_CACHE_MAX_ENTRIES
  const now = options?.now ?? Date.now()

  if (bootstrapCache.has(projectKey)) {
    bootstrapCache.delete(projectKey)
  } else if (bootstrapCache.size >= maxEntries) {
    // Evict expired entries first, then oldest (LRU) entry
    for (const [k, v] of bootstrapCache) {
      if (v.expiresAt <= now) bootstrapCache.delete(k)
    }
    while (bootstrapCache.size >= maxEntries) {
      const oldestKey = bootstrapCache.keys().next().value
      if (oldestKey === undefined) break
      bootstrapCache.delete(oldestKey)
    }
  }

  bootstrapCache.set(projectKey, {
    ...entry,
    expiresAt: now + ttlMs,
  })
}

export function invalidateWidgetBootstrapCache(target: {
  projectKey?: string
  projectId?: string
  ownerUserId?: string
}): number {
  let removed = 0
  if (target.projectKey && bootstrapCache.delete(target.projectKey)) {
    removed += 1
  }
  if (target.projectId || target.ownerUserId) {
    for (const [key, entry] of bootstrapCache) {
      if (
        (target.projectId && entry.projectId === target.projectId)
        || (target.ownerUserId && entry.ownerUserId === target.ownerUserId)
      ) {
        bootstrapCache.delete(key)
        removed += 1
      }
    }
  }
  cacheInvalidations += removed
  return removed
}

export function clearWidgetBootstrapCache(): void {
  bootstrapCache.clear()
  cacheHits = 0
  cacheMisses = 0
  cacheInvalidations = 0
}

export function getWidgetBootstrapCacheStats() {
  const total = cacheHits + cacheMisses
  return {
    size: bootstrapCache.size,
    hits: cacheHits,
    misses: cacheMisses,
    hitRate: total > 0 ? Number((cacheHits / total).toFixed(4)) : 0,
    invalidations: cacheInvalidations,
    heartbeatTracked: installHeartbeatAt.size,
  }
}

export function getWidgetBootstrapCacheSize(): number {
  return bootstrapCache.size
}

export function shouldRecordInstallHeartbeat(
  projectId: string,
  now = Date.now(),
  intervalMs = INSTALL_HEARTBEAT_INTERVAL_MS,
): boolean {
  const lastRecorded = installHeartbeatAt.get(projectId)
  if (lastRecorded === undefined) return true
  return now - lastRecorded > intervalMs
}

export function markInstallHeartbeatRecorded(
  projectId: string,
  now = Date.now(),
): void {
  if (installHeartbeatAt.has(projectId)) {
    installHeartbeatAt.delete(projectId)
  } else if (installHeartbeatAt.size >= MAX_HEARTBEAT_ENTRIES) {
    const oldestKey = installHeartbeatAt.keys().next().value
    if (oldestKey !== undefined) installHeartbeatAt.delete(oldestKey)
  }
  installHeartbeatAt.set(projectId, now)
}

export function clearInstallHeartbeatCache(): void {
  installHeartbeatAt.clear()
}
