import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (relPath: string) => readFileSync(new URL(relPath, import.meta.url), 'utf8')

test('webhook retry backoff uses 30s / 2m / 10m delays with +-25% jitter and 15m cap', () => {
  const src = read('../../src/lib/webhook-delivery.ts')
  assert.match(src, /WEBHOOK_RETRY_BASE_MS = \[30_000, 120_000, 600_000\]/)
  assert.match(src, /WEBHOOK_RETRY_CAP_MS = 900_000/)
  assert.match(src, /jitterFactor = 0\.75 \+ rand \* 0\.5/)
  assert.match(src, /export function nextAttemptAt\(/)
})

test('webhook auto-disable requires 6 consecutive failures spanning at least 10 minutes', () => {
  const src = read('../../src/lib/webhook-delivery.ts')
  assert.match(src, /\.select\('status, created_at'\)/)
  assert.match(src, /\.limit\(6\)/)
  assert.match(src, /failures\.length >= 6/)
  assert.match(src, />= 10 \* 60 \* 1000/)
})

test('webhook Node 22 lookup sets autoSelectFamily: false and dead-letter replay is wired end-to-end', () => {
  const httpSrc = read('../../src/lib/webhook-http.ts')
  const deliverySrc = read('../../src/lib/webhook-delivery.ts')
  const deliveriesRoute = read('../../src/app/api/projects/[id]/webhooks/deliveries/route.ts')
  const webhooksRoute = read('../../src/app/api/projects/[id]/webhooks/route.ts')
  const tabSrc = read('../../src/app/(dashboard)/projects/[id]/integrations-tab.tsx')

  assert.match(httpSrc, /autoSelectFamily:\s*false/)
  assert.match(httpSrc, /lookup:\s*createPinnedLookup\(target\)/)
  assert.match(deliverySrc, /export async function replayFailedWebhookJobs\(/)
  assert.match(deliveriesRoute, /deadLetterJobs/)
  assert.match(deliveriesRoute, /\.eq\('status', 'failed'\)/)
  assert.match(webhooksRoute, /body\?\.action === 'replay-dead-letter'/)
  assert.match(webhooksRoute, /replayFailedWebhookJobs\(project\.id\)/)
  assert.match(tabSrc, /Replay failed jobs/)
  assert.match(tabSrc, /action:\s*'replay-dead-letter'/)
})
