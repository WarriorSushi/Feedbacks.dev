import assert from 'node:assert/strict'
import test from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import { pruneOperationalTables } from '../../src/lib/operational-retention.ts'

test('pruneOperationalTables deletes expired idempotency keys and terminal 30-day rows without touching active jobs', async () => {
  const operations: Array<{ table: string; filters: Array<[string, unknown, unknown?]> }> = []

  const fakeAdmin = {
    from(table: string) {
      const filters: Array<[string, unknown, unknown?]> = []
      const builder = {
        delete() { return builder },
        lt(col: string, val: unknown) { filters.push(['lt', col, val]); return builder },
        in(col: string, val: unknown) { filters.push(['in', col, val]); return builder },
        then(resolve: (v: { count: number; error: null }) => void) {
          operations.push({ table, filters })
          const counts: Record<string, number> = {
            api_idempotency_keys: 7,
            webhook_jobs: 12,
            cron_runs: 30,
          }
          resolve({ count: counts[table] ?? 0, error: null })
        },
      }
      return builder
    },
  } as unknown as SupabaseClient

  const now = new Date('2027-02-01T04:00:00.000Z')
  const result = await pruneOperationalTables(fakeAdmin, now)

  assert.equal(result.apiIdempotencyKeys, 7)
  assert.equal(result.webhookJobs, 12)
  assert.equal(result.cronRuns, 30)
  assert.deepEqual(result.warnings, [])

  const idempOp = operations.find((op) => op.table === 'api_idempotency_keys')
  assert.deepEqual(idempOp?.filters, [['lt', 'expires_at', '2027-02-01T04:00:00.000Z']])

  const webhookOp = operations.find((op) => op.table === 'webhook_jobs')
  assert.deepEqual(webhookOp?.filters, [
    ['in', 'status', ['succeeded', 'failed']],
    ['lt', 'updated_at', '2027-01-02T04:00:00.000Z'],
  ])

  const cronOp = operations.find((op) => op.table === 'cron_runs')
  assert.deepEqual(cronOp?.filters, [['lt', 'started_at', '2026-11-03T04:00:00.000Z']])
})

test('pruneOperationalTables continues pruning other tables if one table errors', async () => {
  const fakeAdmin = {
    from(table: string) {
      const builder = {
        delete() { return builder },
        lt() { return builder },
        in() { return builder },
        then(resolve: (v: { count: number | null; error: { message: string } | null }) => void) {
          if (table === 'webhook_jobs') {
            resolve({ count: null, error: { message: 'timeout' } })
            return
          }
          resolve({ count: 4, error: null })
        },
      }
      return builder
    },
  } as unknown as SupabaseClient

  const result = await pruneOperationalTables(fakeAdmin)
  assert.equal(result.apiIdempotencyKeys, 4)
  assert.equal(result.webhookJobs, 0)
  assert.equal(result.cronRuns, 4)
  assert.equal(result.warnings.length, 1)
  assert.match(result.warnings[0], /webhook_jobs: timeout/)
})
