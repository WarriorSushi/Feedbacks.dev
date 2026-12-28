import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildAgentFixPacket,
  clusterFeedbackDeterministic,
  computeImpactScore,
  computeTextSimilarity,
  sanitizeCustomerIdentify,
  sanitizeTelemetryPayload,
} from '../../src/lib/signals-engine.ts'
import { API_KEY_PRESETS, PROJECT_API_SCOPES } from '../../../shared/src/mcp.ts'
import type { Feedback } from '../../src/lib/types.ts'

function makeFeedback(overrides: Partial<Feedback> = {}): Feedback {
  return {
    id: overrides.id || crypto.randomUUID(),
    project_id: '00000000-0000-0000-0000-000000000001',
    message: overrides.message || 'CSV export fails on large tables',
    email: overrides.email ?? 'founder@acme.com',
    url: overrides.url ?? 'https://app.acme.com/billing/export',
    user_agent: 'Mozilla/5.0',
    type: overrides.type ?? 'bug',
    rating: overrides.rating ?? 2,
    priority: overrides.priority ?? 'high',
    status: overrides.status ?? 'new',
    tags: overrides.tags ?? ['export'],
    screenshot_url: null,
    screenshot_path: null,
    attachments: null,
    metadata: null,
    is_archived: false,
    is_public: false,
    vote_count: overrides.vote_count ?? 1,
    agent_name: null,
    agent_session_id: null,
    structured_data: null,
    telemetry: overrides.telemetry ?? null,
    customer_mrr_cents: overrides.customer_mrr_cents ?? 0,
    customer_plan: overrides.customer_plan ?? null,
    customer_company: overrides.customer_company ?? null,
    resolved_at: null,
    read_at: null,
    created_at: overrides.created_at || new Date().toISOString(),
    updated_at: overrides.updated_at || new Date().toISOString(),
  }
}

test('computeImpactScore prioritizes higher MRR and higher urgency', () => {
  const freeScore = computeImpactScore({
    feedbackCount: 3,
    voteCount: 5,
    totalMrrCents: 0,
    priority: 'medium',
  })
  const enterpriseScore = computeImpactScore({
    feedbackCount: 3,
    voteCount: 5,
    totalMrrCents: 250_000, // $2,500/mo
    priority: 'high',
  })
  assert.ok(enterpriseScore > freeScore * 3)
})

test('clusterFeedbackDeterministic groups similar reports and sums MRR & votes', () => {
  const items: Feedback[] = [
    makeFeedback({
      id: 'fb-1',
      message: 'CSV export crashes when exporting more than 10k invoice rows',
      customer_mrr_cents: 120_000,
      vote_count: 4,
    }),
    makeFeedback({
      id: 'fb-2',
      message: 'Exporting large invoice rows to CSV crashes with timeout',
      customer_mrr_cents: 80_000,
      vote_count: 3,
    }),
    makeFeedback({
      id: 'fb-3',
      message: 'Add dark mode toggle for keyboard shortcuts modal',
      type: 'idea',
      priority: 'low',
      customer_mrr_cents: 0,
      vote_count: 1,
    }),
  ]

  const clusters = clusterFeedbackDeterministic(items)
  assert.equal(clusters.length, 2)
  assert.equal(clusters[0].feedbackCount, 2)
  assert.equal(clusters[0].voteCount, 7)
  assert.equal(clusters[0].totalMrrCents, 200_000)
  assert.ok(clusters[0].impactScore > clusters[1].impactScore)
})

test('sanitizeTelemetryPayload strips query strings and bounds array sizes', () => {
  const sanitized = sanitizeTelemetryPayload({
    consoleErrors: Array.from({ length: 25 }, (_, i) => ({
      level: 'error',
      message: `Error #${i}`,
      timestamp: '2026-12-28T00:00:00Z',
    })),
    failedRequests: [
      {
        method: 'post',
        path: 'https://api.acme.com/v1/export?token=super_secret_123&email=user@acme.com#frag',
        status: 504,
        durationMs: 12050,
        timestamp: '2026-12-28T00:00:00Z',
      },
    ],
    viewport: { width: 1440, height: 900 },
  })

  assert.ok(sanitized)
  assert.equal(sanitized.consoleErrors?.length, 15)
  assert.equal(sanitized.failedRequests?.[0].method, 'POST')
  assert.equal(sanitized.failedRequests?.[0].path, '/v1/export')
  assert.ok(!sanitized.failedRequests?.[0].path.includes('super_secret_123'))
})

test('sanitizeCustomerIdentify normalizes MRR dollars to cents and validates email', () => {
  const customer = sanitizeCustomerIdentify({
    userId: 'usr_123',
    email: 'CTO@ACME.IO',
    company: 'Acme Corp',
    plan: 'enterprise',
    mrr: 1499.5,
  })
  assert.ok(customer)
  assert.equal(customer.email, 'cto@acme.io')
  assert.equal(customer.mrrCents, 149950)
  assert.equal(customer.company, 'Acme Corp')

  const invalid = sanitizeCustomerIdentify({ email: 'not-an-email' })
  assert.equal(invalid, null)
})

test('buildAgentFixPacket compiles telemetry, MRR weight, and customer quotes into Markdown', () => {
  const item = makeFeedback({
    id: 'fb-99999999',
    message: 'Billing export throws 504 timeout',
    customer_company: 'Acme Corp',
    customer_plan: 'enterprise',
    customer_mrr_cents: 140_000,
    telemetry: {
      consoleErrors: [{ level: 'error', message: 'TypeError: rows undefined', timestamp: '2026-12-28T00:00:00Z' }],
      failedRequests: [{ method: 'POST', path: '/api/export', status: 504, timestamp: '2026-12-28T00:00:00Z' }],
      breadcrumbs: [{ type: 'click', label: 'button: Export CSV', timestamp: '2026-12-28T00:00:00Z' }],
    },
  })

  const packet = buildAgentFixPacket({ projectName: 'Acme SaaS', items: [item] })
  assert.equal(packet.totalMrrUsd, 1400)
  assert.equal(packet.consoleErrors.length, 1)
  assert.equal(packet.failedRequests.length, 1)
  assert.match(packet.markdownSpec, /# Agent Fix Spec:/)
  assert.match(packet.markdownSpec, /\$1,400\/mo MRR impacted/)
  assert.match(packet.markdownSpec, /TypeError: rows undefined/)
  assert.match(packet.markdownSpec, /POST \/api\/export.*HTTP 504/)
})

test('API key presets enforce least-privilege scopes for chatbots and analytics bots', () => {
  const chatbot = API_KEY_PRESETS.find((p) => p.id === 'chatbot')
  const analytics = API_KEY_PRESETS.find((p) => p.id === 'analytics')
  const full = API_KEY_PRESETS.find((p) => p.id === 'full')

  assert.ok(chatbot && analytics && full)
  assert.ok(chatbot.scopes.includes('feedback:write'))
  assert.ok(!chatbot.scopes.includes('updates:write'))
  assert.ok(!analytics.scopes.includes('feedback:write'))
  assert.equal(full.scopes.length, PROJECT_API_SCOPES.length)
  assert.ok(computeTextSimilarity('csv export fails', 'csv export fails on big data') > 0.4)
})

test('Flight-Recorder widget captures fetch + XHR failures, SPA breadcrumbs, and live duplicate deflection', async () => {
  const { readFile } = await import('node:fs/promises')
  const flightSrc = await readFile(new URL('../../../widget/src/flight-recorder.ts', import.meta.url), 'utf8')
  const widgetSrc = await readFile(new URL('../../../widget/src/widget.ts', import.meta.url), 'utf8')
  const similarRoute = await readFile(new URL('../../src/app/api/widget/similar/route.ts', import.meta.url), 'utf8')

  assert.match(flightSrc, /XMLHttpRequest\.prototype/)
  assert.match(flightSrc, /history\.pushState/)
  assert.match(flightSrc, /history\.replaceState/)
  assert.match(flightSrc, /popstate/)
  assert.match(flightSrc, /scrubSecrets/)
  assert.match(flightSrc, /identifyCustomer/)
  assert.match(flightSrc, /clearCustomerIdentity/)

  assert.match(widgetSrc, /\/api\/widget\/similar/)
  assert.match(widgetSrc, /\+1 Me too/)
  assert.match(similarRoute, /export async function GET/)
  assert.match(similarRoute, /export async function POST/)
})
