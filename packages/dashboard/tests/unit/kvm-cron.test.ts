import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  DEFAULT_JOBS,
  createCronRunner,
  msUntilNextUtcMinute,
} from '../../../../scripts/kvm-cron.mjs'

const read = (relPath: string) => readFileSync(new URL(relPath, import.meta.url), 'utf8')

test('msUntilNextUtcMinute anchors to UTC minute boundaries without drift', () => {
  assert.equal(msUntilNextUtcMinute(Date.parse('2027-01-01T03:15:00.000Z')), 60_050)
  assert.equal(msUntilNextUtcMinute(Date.parse('2027-01-01T03:15:12.400Z')), 47_650)
  assert.equal(msUntilNextUtcMinute(Date.parse('2027-01-01T03:15:59.900Z')), 150)
})

test('daily jobs fire on time even while webhook_jobs is slow and never overlap', async () => {
  const calls: string[] = []
  const logs: Array<{ stream: string; entry: Record<string, unknown> }> = []
  let releaseWebhook!: () => void
  const webhookGate = new Promise<void>((resolve) => { releaseWebhook = resolve })

  const runner = createCronRunner({
    baseUrl: 'http://feedbacks-web:3000',
    cronSecret: 'test-secret',
    jobs: DEFAULT_JOBS,
    log: (stream, entry) => logs.push({ stream, entry }),
    fetchImpl: async (url) => {
      const path = new URL(String(url)).pathname
      calls.push(path)
      if (path === '/api/cron/webhook-jobs') {
        await webhookGate
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    },
  })

  // Start tick at 03:14 UTC so webhook_jobs hangs across 03:15 UTC
  const tick1 = runner.tick(Date.parse('2027-01-01T03:14:00.050Z'))
  await Promise.resolve()
  assert.equal(runner.getInFlightCount(), 1)

  // Tick at 03:15 UTC must still run billing_lifecycle immediately without waiting for webhook_jobs
  await runner.tick(Date.parse('2027-01-01T03:15:00.050Z'))
  assert.ok(calls.includes('/api/cron/billing-lifecycle'))
  assert.equal(runner.getLastSucceededDate('billing_lifecycle'), '2027-01-01')
  assert.equal(calls.filter((p) => p === '/api/cron/webhook-jobs').length, 1)
  assert.ok(logs.some((l) => l.entry.event === 'cron.skipped_in_flight' && l.entry.job === 'webhook_jobs'))

  // Re-ticking at 03:15 UTC does not duplicate billing_lifecycle once succeeded
  await runner.tick(Date.parse('2027-01-01T03:15:05.000Z'))
  assert.equal(calls.filter((p) => p === '/api/cron/billing-lifecycle').length, 1)

  releaseWebhook()
  await tick1
  assert.equal(runner.getInFlightCount(), 0)
})

test('daily jobs log structured errors on failure and retry after backoff', async () => {
  let attempt = 0
  const logs: Array<{ stream: string; entry: Record<string, unknown> }> = []
  let fakeNow = Date.parse('2027-01-01T03:30:00.050Z')

  const runner = createCronRunner({
    baseUrl: 'http://feedbacks-web:3000',
    cronSecret: 'test-secret',
    jobs: [{ name: 'early_adopter', path: '/api/cron/early-adopter', schedule: '03:30', timeoutMs: 5_000 }],
    now: () => fakeNow,
    log: (stream, entry) => logs.push({ stream, entry }),
    fetchImpl: async () => {
      attempt += 1
      if (attempt === 1) return new Response('boom', { status: 500 })
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    },
  })

  await runner.tick(fakeNow)
  assert.equal(attempt, 1)
  assert.equal(runner.getLastSucceededDate('early_adopter'), null)
  assert.ok(logs.some((l) => l.stream === 'stderr' && l.entry.event === 'cron.failed'))

  // Before 5-minute retry window -> no retry
  fakeNow = Date.parse('2027-01-01T03:32:00.050Z')
  await runner.tick(fakeNow)
  assert.equal(attempt, 1)

  // At 5-minute retry window -> succeeds and logs info
  fakeNow = Date.parse('2027-01-01T03:35:01.000Z')
  await runner.tick(fakeNow)
  assert.equal(attempt, 2)
  assert.equal(runner.getLastSucceededDate('early_adopter'), '2027-01-01')
  assert.ok(logs.some((l) => l.stream === 'stdout' && l.entry.event === 'cron.succeeded'))
})

test('Docker, compose, and health endpoint satisfy production hardening checks', () => {
  const dockerfile = read('../../../../Dockerfile')
  const compose = read('../../../../docker-compose.kvm.yml')
  const healthRoute = read('../../src/app/api/internal/health/route.ts')

  assert.doesNotMatch(dockerfile, /--no-frozen-lockfile/)
  assert.match(dockerfile, /pnpm install --frozen-lockfile/)
  assert.match(dockerfile, /STOPSIGNAL SIGTERM/)

  assert.doesNotMatch(compose, /sleep 60/)
  assert.match(compose, /stop_grace_period:\s*35s/)
  assert.match(compose, /kvm-cron\.mjs/)
  assert.match(compose, /api\/cron\/early-adopter/)
  assert.match(compose, /api\/cron\/billing-lifecycle/)

  assert.match(healthRoute, /process\.env\.VERCEL === '1'/)
  assert.match(healthRoute, /kvm-docker/)
  assert.match(healthRoute, /getWidgetBootstrapCacheStats\(\)/)
  assert.match(healthRoute, /getInMemoryRateLimitStats\(\)/)
  assert.match(healthRoute, /\.eq\('job_name',/)
  assert.match(healthRoute, /\.limit\(1\)/)
  assert.doesNotMatch(healthRoute, /from\('cron_runs'\)[\s\S]*?\.limit\(20\)/)
})

test('cron runner fires alert webhook when daily retries exhaust or every-minute job fails 5 times', async () => {
  const alerts: Array<Record<string, unknown>> = []
  let fakeNow = Date.parse('2027-01-01T03:15:00.050Z')
  const logs: Array<{ stream: string; entry: Record<string, unknown> }> = []

  const runner = createCronRunner({
    baseUrl: 'http://feedbacks-web:3000',
    cronSecret: 'test-secret',
    alertWebhookUrl: 'https://alerts.example.test/webhook',
    jobs: [
      { name: 'billing_lifecycle', path: '/api/cron/billing-lifecycle', schedule: '03:15', timeoutMs: 5_000 },
      { name: 'webhook_jobs', path: '/api/cron/webhook-jobs', schedule: 'every-minute', timeoutMs: 5_000 },
    ],
    now: () => fakeNow,
    log: (stream, entry) => logs.push({ stream, entry }),
    fetchImpl: async (url, init) => {
      if (String(url) === 'https://alerts.example.test/webhook') {
        alerts.push(JSON.parse(String(init?.body || '{}')))
        return new Response('ok', { status: 200 })
      }
      return new Response('fail', { status: 500 })
    },
  })

  // Trigger 5 consecutive minutes so webhook_jobs hits streak=5 and billing_lifecycle runs attempt 1 (03:15) + attempt 2 (03:20)
  for (let i = 0; i < 6; i += 1) {
    await runner.tick(fakeNow)
    fakeNow += 60_000
  }
  // 03:25 triggers billing_lifecycle attempt 3 (MAX_DAILY_RETRIES)
  fakeNow = Date.parse('2027-01-01T03:26:00.050Z')
  await runner.tick(fakeNow)

  assert.equal(alerts.length, 2)
  assert.ok(alerts.some((a) => a.job === 'webhook_jobs' && a.attempts === 5))
  assert.ok(alerts.some((a) => a.job === 'billing_lifecycle' && a.attempts === 3))
  assert.ok(logs.some((l) => l.entry.event === 'cron.alert_sent'))
})

test('cron runner sends Resend email alert when retry budget exhausts', async () => {
  const emails: Array<Record<string, unknown>> = []
  let fakeNow = Date.parse('2027-01-01T03:30:00.050Z')
  const logs: Array<{ stream: string; entry: Record<string, unknown> }> = []

  const runner = createCronRunner({
    baseUrl: 'http://feedbacks-web:3000',
    cronSecret: 'test-secret',
    alertEmail: 'ops@example.test',
    resendApiKey: 're_test_key',
    resendFromEmail: 'alerts@feedbacks.dev',
    jobs: [{ name: 'early_adopter', path: '/api/cron/early-adopter', schedule: '03:30', timeoutMs: 5_000 }],
    now: () => fakeNow,
    log: (stream, entry) => logs.push({ stream, entry }),
    fetchImpl: async (url, init) => {
      if (String(url) === 'https://api.resend.com/emails') {
        emails.push(JSON.parse(String(init?.body || '{}')))
        return new Response(JSON.stringify({ id: 'email_1' }), { status: 200 })
      }
      return new Response('db down', { status: 500 })
    },
  })

  await runner.tick(fakeNow) // attempt 1
  fakeNow += 5 * 60 * 1000 + 100
  await runner.tick(fakeNow) // attempt 2
  fakeNow += 5 * 60 * 1000 + 100
  await runner.tick(fakeNow) // attempt 3 -> sends email alert

  assert.equal(emails.length, 1)
  assert.deepEqual(emails[0].to, ['ops@example.test'])
  assert.match(String(emails[0].subject), /early_adopter/)
  assert.ok(logs.some((l) => l.entry.event === 'cron.alert_email_sent'))
})

test('cron runner pings external heartbeat URL on webhook_jobs success with throttling and failure safety', async () => {
  let heartbeatHits = 0
  let shouldFailHeartbeat = false
  let fakeNow = Date.parse('2027-01-01T10:00:00.050Z')
  const logs: Array<{ stream: string; entry: Record<string, unknown> }> = []

  const runner = createCronRunner({
    baseUrl: 'http://feedbacks-web:3000',
    cronSecret: 'test-secret',
    heartbeatUrl: 'https://hc-ping.example.test/abc',
    heartbeatIntervalMs: 5 * 60 * 1000,
    jobs: [{ name: 'webhook_jobs', path: '/api/cron/webhook-jobs', schedule: 'every-minute', timeoutMs: 5_000 }],
    now: () => fakeNow,
    log: (stream, entry) => logs.push({ stream, entry }),
    fetchImpl: async (url) => {
      if (String(url) === 'https://hc-ping.example.test/abc') {
        heartbeatHits += 1
        if (shouldFailHeartbeat) return new Response('down', { status: 503 })
        return new Response('OK', { status: 200 })
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    },
  })

  await runner.tick(fakeNow) // first success -> pings
  assert.equal(heartbeatHits, 1)
  assert.ok(logs.some((l) => l.entry.event === 'cron.heartbeat_sent'))

  fakeNow += 2 * 60 * 1000 // within 5m window -> throttled
  await runner.tick(fakeNow)
  assert.equal(heartbeatHits, 1)

  fakeNow += 4 * 60 * 1000 // past 5m window -> pings again, even if heartbeat endpoint fails it must not fail job
  shouldFailHeartbeat = true
  await runner.tick(fakeNow)
  assert.equal(heartbeatHits, 2)
  assert.ok(logs.some((l) => l.entry.event === 'cron.heartbeat_failed'))
  assert.ok(!logs.some((l) => l.entry.event === 'cron.failed'))
})

test('hourly jobs fire once at :00 UTC and skip duplicates within the same hour', async () => {
  const calls: string[] = []
  const runner = createCronRunner({
    baseUrl: 'http://feedbacks-web:3000',
    cronSecret: 'test-secret',
    jobs: [{ name: 'hourly_email_rollups', path: '/api/cron/notification-digests?mode=hourly', schedule: 'hourly', timeoutMs: 5_000 }],
    fetchImpl: async (url) => {
      calls.push(String(url))
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    },
  })

  await runner.tick(Date.parse('2027-01-02T10:00:00.050Z'))
  assert.equal(calls.length, 1)
  assert.equal(runner.getLastSucceededHour('hourly_email_rollups'), '2027-01-02T10')

  await runner.tick(Date.parse('2027-01-02T10:00:30.000Z'))
  assert.equal(calls.length, 1)

  await runner.tick(Date.parse('2027-01-02T10:15:00.000Z'))
  assert.equal(calls.length, 1)

  await runner.tick(Date.parse('2027-01-02T11:00:00.050Z'))
  assert.equal(calls.length, 2)
  assert.equal(runner.getLastSucceededHour('hourly_email_rollups'), '2027-01-02T11')
})
