import assert from 'node:assert/strict'
import test from 'node:test'
import { extractClientIp } from '../../src/lib/client-ip.ts'
import {
  buildRateLimitKey,
  checkInMemoryRateLimitCore as checkInMemoryRateLimit,
  clearInMemoryRateLimits,
  getInMemoryRateLimitStats,
  resolveRateLimitIdentity,
} from '../../src/lib/rate-limit-core.ts'

function makeRequest(headers: Record<string, string>) {
  return new Request('https://app.feedbacks.dev/api/feedback', { headers })
}

test('cf-connecting-ip takes precedence over spoofed x-vercel-forwarded-for and x-forwarded-for', () => {
  const reqV4 = makeRequest({
    'cf-connecting-ip': '198.51.100.42',
    'x-vercel-forwarded-for': '203.0.113.99',
    'x-forwarded-for': '192.0.2.77, 10.0.0.1',
    'x-real-ip': '192.0.2.88',
  })
  assert.equal(extractClientIp(reqV4, { env: { NODE_ENV: 'production' } }), '198.51.100.42')
  assert.equal(extractClientIp(reqV4, { env: { NODE_ENV: 'production', VERCEL: '1' } }), '198.51.100.42')

  const reqV6 = makeRequest({
    'cf-connecting-ip': '2001:db8::42',
    'x-vercel-forwarded-for': '203.0.113.99',
  })
  assert.equal(extractClientIp(reqV6, { env: { NODE_ENV: 'production' } }), '2001:db8::42')
})

test('spoofed x-vercel-forwarded-for cannot bypass rate limits when cf-connecting-ip is present', () => {
  clearInMemoryRateLimits()
  const env = { NODE_ENV: 'production' } as NodeJS.ProcessEnv
  const reqA = makeRequest({
    'cf-connecting-ip': '198.51.100.10',
    'x-vercel-forwarded-for': '203.0.113.1',
  })
  const reqB = makeRequest({
    'cf-connecting-ip': '198.51.100.10',
    'x-vercel-forwarded-for': '203.0.113.2',
  })
  const reqC = makeRequest({
    'cf-connecting-ip': '198.51.100.10',
    'x-vercel-forwarded-for': '203.0.113.3',
    'x-forwarded-for': '192.0.2.99',
  })

  const idA = resolveRateLimitIdentity(reqA, 'feedback', 'proj-1', { env })
  const idB = resolveRateLimitIdentity(reqB, 'feedback', 'proj-1', { env })
  const idC = resolveRateLimitIdentity(reqC, 'feedback', 'proj-1', { env })
  assert.equal(idA, '198.51.100.10')
  assert.equal(idA, idB)
  assert.equal(idB, idC)
  assert.equal(buildRateLimitKey(idA!, 'proj-1'), buildRateLimitKey(idB!, 'proj-1'))

  const r1 = checkInMemoryRateLimit(reqA, 'widget-bootstrap-read', 2, 60, 'fb_pub_test', { now: 1_000, env })
  const r2 = checkInMemoryRateLimit(reqB, 'widget-bootstrap-read', 2, 60, 'fb_pub_test', { now: 1_001, env })
  const r3 = checkInMemoryRateLimit(reqC, 'widget-bootstrap-read', 2, 60, 'fb_pub_test', { now: 1_002, env })

  assert.equal(r1.allowed, true)
  assert.equal(r1.remaining, 1)
  assert.equal(r2.allowed, true)
  assert.equal(r2.remaining, 0)
  assert.equal(r3.allowed, false)
  assert.equal(r3.remaining, 0)

  // Window reset restores capacity
  const r4 = checkInMemoryRateLimit(reqC, 'widget-bootstrap-read', 2, 60, 'fb_pub_test', { now: 62_000, env })
  assert.equal(r4.allowed, true)
  assert.equal(r4.remaining, 1)

  const stats = getInMemoryRateLimitStats()
  assert.equal(stats.allowed, 3)
  assert.equal(stats.blocked, 1)
  assert.equal(stats.buckets, 1)
})

test('x-vercel-forwarded-for is ignored outside Vercel and honored only when VERCEL === 1', () => {
  const spoofedOnly = makeRequest({
    'x-vercel-forwarded-for': '203.0.113.55',
  })
  assert.equal(extractClientIp(spoofedOnly, { env: { NODE_ENV: 'production' } }), null)
  assert.equal(resolveRateLimitIdentity(spoofedOnly, 'feedback', undefined, { env: { NODE_ENV: 'production' } }), null)
  assert.equal(resolveRateLimitIdentity(spoofedOnly, 'feedback', undefined, { env: { NODE_ENV: 'development' } }), 'local-dev')
  assert.equal(extractClientIp(spoofedOnly, { env: { NODE_ENV: 'production', VERCEL: '1' } }), '203.0.113.55')

  const localFallback = makeRequest({
    'x-vercel-forwarded-for': '203.0.113.55',
    'x-real-ip': '127.0.0.1',
    'x-forwarded-for': '192.0.2.5',
  })
  assert.equal(extractClientIp(localFallback, { env: { NODE_ENV: 'production' } }), '127.0.0.1')

  const forwardedFallback = makeRequest({
    'x-vercel-forwarded-for': '203.0.113.55',
    'x-forwarded-for': '192.0.2.5, 10.0.0.2',
  })
  assert.equal(extractClientIp(forwardedFallback, { env: { NODE_ENV: 'production' } }), '192.0.2.5')
})

test('invalid or injected IP header values are rejected safely', () => {
  const junk = makeRequest({
    'cf-connecting-ip': 'not-an-ip; drop table rate_limits',
    'x-real-ip': '999.999.999.999',
    'x-forwarded-for': '[bad-ipv6',
  })
  assert.equal(extractClientIp(junk, { env: { NODE_ENV: 'production' } }), null)

  const bracketedWithPort = makeRequest({
    'x-forwarded-for': '198.51.100.7:443',
  })
  assert.equal(extractClientIp(bracketedWithPort, { env: { NODE_ENV: 'production' } }), '198.51.100.7')

  const bracketedV6 = makeRequest({
    'cf-connecting-ip': '[2001:db8::9]:8080',
  })
  assert.equal(extractClientIp(bracketedV6, { env: { NODE_ENV: 'production' } }), '2001:db8::9')
})
