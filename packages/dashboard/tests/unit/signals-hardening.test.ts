import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  clusterFeedbackDeterministic,
  computeTextSimilarity,
  findBestMatchingSignal,
  normalizeKeyword,
} from '../../src/lib/signals-engine.ts'
import type { Feedback } from '../../src/lib/types.ts'

test('normalizeKeyword stems feedback verbs and maps common synonyms', () => {
  assert.equal(normalizeKeyword('crashed'), 'crash')
  assert.equal(normalizeKeyword('crashing'), 'crash')
  assert.equal(normalizeKeyword('sign-in'), 'login')
  assert.equal(normalizeKeyword('SSO'), 'login')
  assert.equal(normalizeKeyword('invoices'), 'billing')
  assert.equal(normalizeKeyword('downloading'), 'export')
  assert.equal(normalizeKeyword('iPhone'), 'mobile')

  assert.ok(
    computeTextSimilarity('login crashes on Safari', 'sign-in crashed') >= 0.45,
    'expected synonym + stemmed login crash reports to score strongly',
  )
})

test('substring containment bonus does not merge unrelated reports on single generic words', () => {
  const genericScore = computeTextSimilarity(
    'broken',
    'The checkout coupon input looks broken after switching billing currency',
  )
  assert.ok(genericScore < 0.24, `expected low similarity for single generic word, got ${genericScore}`)

  const buttonScore = computeTextSimilarity(
    'button',
    'Export CSV button stays disabled when filtering by archived rows',
  )
  assert.ok(buttonScore < 0.24, `expected low similarity for single generic word, got ${buttonScore}`)
})

test('clusterFeedbackDeterministic matches against accumulated cluster keywords, not only seedText', () => {
  const base = {
    project_id: 'p1',
    email: null,
    url: null,
    user_agent: 'test',
    type: 'bug' as const,
    rating: 2,
    priority: 'medium' as const,
    status: 'new' as const,
    tags: [],
    metadata: {},
    is_public: false,
    is_archived: false,
    read_at: null,
    created_at: '2027-01-01T10:00:00.000Z',
    updated_at: '2027-01-01T10:00:00.000Z',
  }
  const items = [
    { ...base, id: '1', message: 'Billing invoice PDF fails' },
    { ...base, id: '2', message: 'Billing invoice PDF export times out' },
    { ...base, id: '3', message: 'CSV export times out on large tables' },
  ] as unknown as Feedback[]

  const clusters = clusterFeedbackDeterministic(items)
  assert.equal(clusters.length, 1, 'expected keyword-bag matching to unify chained cluster items')
  assert.equal(clusters[0].feedbackCount, 3)
})

test('findBestMatchingSignal returns highest match above threshold or null', () => {
  const signals = [
    { id: 'sig-1', title: 'Login crash on Safari', summary: 'Sign-in crashes after redirect', keywords: ['login', 'crash', 'safari'] },
    { id: 'sig-2', title: 'CSV export timeout', summary: 'Large download hangs', keywords: ['csv', 'export', 'timeout'] },
  ]

  const match = findBestMatchingSignal('sign-in crashed on Safari mobile', signals, 0.34)
  assert.equal(match?.signal.id, 'sig-1')

  const none = findBestMatchingSignal('Add keyboard shortcuts for dark theme', signals, 0.34)
  assert.equal(none, null)
})

test('POST /api/feedback auto-links new submissions into persisted signals inside after()', () => {
  const src = readFileSync(new URL('../../src/app/api/feedback/route.ts', import.meta.url), 'utf8')
  assert.match(src, /findBestMatchingSignal\(/)
  assert.match(src, /after\(async \(\) => \{[\s\S]*feedback_signals[\s\S]*findBestMatchingSignal/)
})
