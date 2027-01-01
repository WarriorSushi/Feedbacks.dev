import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  clearInstallHeartbeatCache,
  clearWidgetBootstrapCache,
  getCachedWidgetBootstrap,
  getWidgetBootstrapCacheSize,
  getWidgetBootstrapCacheStats,
  invalidateWidgetBootstrapCache,
  markInstallHeartbeatRecorded,
  setCachedWidgetBootstrap,
  shouldRecordInstallHeartbeat,
} from '../../src/lib/widget-bootstrap-cache.ts'

const read = (relPath: string) => readFileSync(new URL(relPath, import.meta.url), 'utf8')

function makeEntry(projectId: string, ownerUserId: string, etag: string) {
  return {
    projectId,
    ownerUserId,
    originRestriction: null,
    response: {
      configVersion: 2 as const,
      modules: { feedback: true, updates: false },
      feedbackConfig: {
        configVersion: 1 as const,
        projectKey: `fb_pub_${projectId}`,
        apiUrl: 'https://app.feedbacks.dev/api/feedback',
        embedMode: 'modal' as const,
        position: 'bottom-right' as const,
        primaryColor: '#346BCB',
        showPoweredBy: true,
      },
    },
    etag,
    responseCacheHeader: 'public, max-age=60, stale-while-revalidate=300',
    feedback: true,
    updates: false,
  }
}

test('widget bootstrap cache serves hits, respects TTL expiry, and evicts LRU entries', () => {
  clearWidgetBootstrapCache()

  setCachedWidgetBootstrap('k1', makeEntry('p1', 'u1', '"etag-1"'), { ttlMs: 20_000, maxEntries: 2, now: 1_000 })
  setCachedWidgetBootstrap('k2', makeEntry('p2', 'u2', '"etag-2"'), { ttlMs: 20_000, maxEntries: 2, now: 1_000 })
  assert.equal(getWidgetBootstrapCacheSize(), 2)

  // Touch k1 so k2 becomes least-recently-used
  const hit1 = getCachedWidgetBootstrap('k1', 5_000)
  assert.equal(hit1?.etag, '"etag-1"')

  // Adding k3 evicts k2 (LRU), keeps k1
  setCachedWidgetBootstrap('k3', makeEntry('p3', 'u3', '"etag-3"'), { ttlMs: 20_000, maxEntries: 2, now: 5_000 })
  assert.equal(getCachedWidgetBootstrap('k2', 5_000), null)
  assert.equal(getCachedWidgetBootstrap('k1', 5_000)?.etag, '"etag-1"')
  assert.equal(getCachedWidgetBootstrap('k3', 5_000)?.etag, '"etag-3"')

  // TTL expiry evicts k1 after 20s (at t=21_000) while k3 (inserted at 5_000) remains fresh
  assert.equal(getCachedWidgetBootstrap('k1', 21_000), null)
  assert.equal(getCachedWidgetBootstrap('k3', 21_000)?.etag, '"etag-3"')
  assert.equal(getCachedWidgetBootstrap('k3', 25_000), null)
  assert.equal(getWidgetBootstrapCacheSize(), 0)
})

test('widget bootstrap cache invalidates by projectId, projectKey, or ownerUserId', () => {
  clearWidgetBootstrapCache()

  setCachedWidgetBootstrap('pub_p1', makeEntry('p1', 'owner-a', '"e1"'), { now: 1_000 })
  setCachedWidgetBootstrap('legacy_p1', makeEntry('p1', 'owner-a', '"e1"'), { now: 1_000 })
  setCachedWidgetBootstrap('pub_p2', makeEntry('p2', 'owner-a', '"e2"'), { now: 1_000 })
  setCachedWidgetBootstrap('pub_p3', makeEntry('p3', 'owner-b', '"e3"'), { now: 1_000 })

  const removedProject = invalidateWidgetBootstrapCache({ projectId: 'p1' })
  assert.equal(removedProject, 2)
  assert.equal(getCachedWidgetBootstrap('pub_p1', 1_500), null)
  assert.equal(getCachedWidgetBootstrap('legacy_p1', 1_500), null)
  assert.equal(getCachedWidgetBootstrap('pub_p2', 1_500)?.etag, '"e2"')
  assert.equal(getCachedWidgetBootstrap('pub_p3', 1_500)?.etag, '"e3"')

  const removedOwner = invalidateWidgetBootstrapCache({ ownerUserId: 'owner-a' })
  assert.equal(removedOwner, 1)
  assert.equal(getCachedWidgetBootstrap('pub_p2', 1_500), null)
  assert.equal(getCachedWidgetBootstrap('pub_p3', 1_500)?.etag, '"e3"')

  const stats = getWidgetBootstrapCacheStats()
  assert.equal(stats.hits, 3)
  assert.equal(stats.misses, 3)
  assert.equal(stats.invalidations, 3)
  assert.equal(stats.hitRate, 0.5)
  assert.equal(stats.size, 1)
})

test('install heartbeat throttle suppresses repeated DB heartbeats within 15 minutes', () => {
  clearInstallHeartbeatCache()

  assert.equal(shouldRecordInstallHeartbeat('p1', 0), true)
  markInstallHeartbeatRecorded('p1', 0)
  assert.equal(shouldRecordInstallHeartbeat('p1', 60_000), false)
  assert.equal(shouldRecordInstallHeartbeat('p1', 15 * 60 * 1000), false)
  assert.equal(shouldRecordInstallHeartbeat('p1', 15 * 60 * 1000 + 1), true)
  assert.equal(shouldRecordInstallHeartbeat('p2', 1_000), true)
})

test('bootstrap route checks in-memory cache and origin allowlist before hitting Supabase and returns 304', () => {
  const bootstrapSrc = read('../../src/app/api/widget/bootstrap/route.ts')
  assert.match(bootstrapSrc, /checkInMemoryRateLimit\(request,\s*'widget-bootstrap-read',\s*300,\s*60/)
  assert.doesNotMatch(bootstrapSrc, /await checkRateLimit\(/)

  const cacheCheckIdx = bootstrapSrc.indexOf('getCachedWidgetBootstrap(projectKey!)')
  const originCheckIdx = bootstrapSrc.indexOf('isWidgetRequestOriginAllowed(request, cached.originRestriction', cacheCheckIdx)
  const etag304Idx = bootstrapSrc.indexOf('status: 304', originCheckIdx)
  const supabaseInitIdx = bootstrapSrc.indexOf('const admin = await createAdminSupabase()', etag304Idx)

  assert.ok(cacheCheckIdx > 0, 'bootstrap must check cache')
  assert.ok(originCheckIdx > cacheCheckIdx, 'cache hit must enforce origin allowlist')
  assert.ok(etag304Idx > originCheckIdx, 'cache hit must short-circuit 304 ETag')
  assert.ok(supabaseInitIdx > etag304Idx, 'cache hit + 304 must happen before createAdminSupabase()')

  const mutationFiles = [
    '../../src/app/api/projects/[id]/route.ts',
    '../../src/app/api/projects/[id]/modules/route.ts',
    '../../src/app/api/projects/[id]/rotate-key/route.ts',
    '../../src/app/api/projects/[id]/updates/settings/route.ts',
    '../../src/app/api/projects/[id]/updates/[updateId]/route.ts',
    '../../src/app/api/projects/[id]/updates/[updateId]/publish/route.ts',
    '../../src/app/api/projects/[id]/updates/[updateId]/visibility/route.ts',
    '../../src/app/api/projects/[id]/updates/[updateId]/archive/route.ts',
    '../../src/app/api/projects/[id]/updates/[updateId]/restore/route.ts',
    '../../src/app/api/projects/[id]/updates/[updateId]/image/route.ts',
    '../../src/lib/remote-mcp.ts',
  ]
  for (const file of mutationFiles) {
    assert.match(read(file), /invalidateWidgetBootstrapCache\(/, `${file} must invalidate bootstrap cache`)
  }
})
