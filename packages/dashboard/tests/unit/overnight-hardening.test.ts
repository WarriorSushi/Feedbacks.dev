import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { sanitizeCustomBoardCss } from '../../src/lib/board-custom-css.ts'
import {
  extractBillingEventContext,
  isSupportedBillingEvent,
} from '../../src/lib/billing-webhooks.ts'
import { getCanonicalHostRedirect, isAppSurfacePath, isMarketingSurfacePath } from '../../src/lib/domain-routing.ts'
import { buildAgentFixPacket } from '../../src/lib/signals-engine.ts'
import { DOCS_PAGES } from '../../src/lib/docs-content.ts'
import { MCP_TOOLS } from '../../src/lib/remote-mcp-spec.ts'
import type { Feedback } from '../../src/lib/types.ts'

const read = (relPath: string) => readFileSync(new URL(relPath, import.meta.url), 'utf8')

test('sanitizeCustomBoardCss blocks style breakouts, escapes, image-set, src, and strips comments', () => {
  assert.throws(() => sanitizeCustomBoardCss('.a { color: "</style><script>alert(1)</script>"; }'))
  assert.throws(() => sanitizeCustomBoardCss('/* comment </style> */ .hero { color: #111111; }'))
  assert.throws(() => sanitizeCustomBoardCss('.a { background: \\75rl(https://evil.test/x); }'))
  assert.throws(() => sanitizeCustomBoardCss('.a { background-image: image-set("https://evil.test/x" 1x); }'))
  assert.throws(() => sanitizeCustomBoardCss('.a { src: src("https://evil.test/x"); }'))
  assert.throws(() => sanitizeCustomBoardCss('.a { color: red; } <script>alert(1)</script>'))

  const clean = sanitizeCustomBoardCss('/* benign comment */ .hero { color: #111111; }')
  assert.equal(clean, '[data-public-board] .hero { color: #111111; }')
  assert.ok(!clean?.includes('comment'))
  assert.ok(!clean?.includes('<'))
})

test('billing webhooks extract product_cart IDs and accept payment.failed with subscription/customer ID', () => {
  const fromCart = extractBillingEventContext({
    type: 'subscription.active',
    timestamp: '2026-12-30T00:00:00Z',
    data: {
      customer_id: 'cus_1',
      subscription_id: 'sub_1',
      product_cart: [{ product_id: 'prod_pro_monthly' }],
    },
  })
  assert.equal(fromCart.dodoProductId, 'prod_pro_monthly')
  assert.equal(isSupportedBillingEvent(fromCart, ['prod_pro_monthly']), true)

  const paymentFailedNoProduct = extractBillingEventContext({
    type: 'payment.failed',
    timestamp: '2026-12-30T00:00:00Z',
    data: {
      customer_id: 'cus_1',
      subscription_id: 'sub_1',
    },
  })
  assert.equal(paymentFailedNoProduct.billingStatus, 'past_due')
  assert.equal(isSupportedBillingEvent(paymentFailedNoProduct, ['prod_pro_monthly']), true)

  const unrelatedSubNoProduct = extractBillingEventContext({
    type: 'subscription.active',
    timestamp: '2026-12-30T00:00:00Z',
    data: { customer_id: 'cus_1', subscription_id: 'sub_1' },
  })
  assert.equal(isSupportedBillingEvent(unrelatedSubNoProduct, ['prod_pro_monthly']), false)
})

test('buildAgentFixPacket preserves short titles and reads metadata fallbacks', () => {
  const shortItem = {
    id: '11111111-1111-4111-8111-111111111111',
    project_id: '22222222-2222-4222-8222-222222222222',
    message: 'Checkout button broken',
    email: 'buyer@acme.test',
    url: 'https://acme.test/checkout',
    user_agent: 'Mozilla/5.0',
    type: 'bug',
    priority: 'high',
    status: 'new',
    rating: 2,
    tags: [],
    vote_count: 3,
    metadata: {
      customer_mrr_usd: 250,
      telemetry: {
        consoleErrors: [{ level: 'error', message: 'TypeError: boom', timestamp: '2026-12-30T00:00:00Z' }],
        failedRequests: [{ method: 'POST', path: '/api/pay', status: 500, timestamp: '2026-12-30T00:00:00Z' }],
        breadcrumbs: [],
      },
    },
    is_public: false,
    is_archived: false,
    read_at: null,
    created_at: '2026-12-30T00:00:00Z',
    updated_at: '2026-12-30T00:00:00Z',
  } as unknown as Feedback

  const packet = buildAgentFixPacket({ projectName: 'Acme', items: [shortItem] })
  assert.equal(packet.title, 'Checkout button broken')
  assert.equal(packet.totalMrrUsd, 250)
  assert.equal(packet.consoleErrors.length, 1)
  assert.equal(packet.failedRequests.length, 1)
})

test('domain routing covers pricing, llms endpoints, and all dashboard routes', () => {
  for (const path of ['/pricing', '/pricing.md', '/llms.txt', '/llms-full.txt']) {
    assert.equal(isMarketingSurfacePath(path), true, `Expected ${path} to be marketing surface`)
    const redirect = getCanonicalHostRedirect(new URL(`https://app.feedbacks.dev${path}`))
    assert.equal(redirect?.toString(), `https://www.feedbacks.dev${path}`)
  }

  for (const path of ['/early-adopter', '/tutorials', '/updates']) {
    assert.equal(isAppSurfacePath(path), true, `Expected ${path} to be app surface`)
    const redirect = getCanonicalHostRedirect(new URL(`https://www.feedbacks.dev${path}`))
    assert.equal(redirect?.toString(), `https://app.feedbacks.dev${path}`)
  }
})

test('AI discovery routes, MCP count, OG card, and landing guardrails stay accurate', () => {
  const llmsSrc = read('../../src/app/llms.txt/route.ts')
  const llmsFullSrc = read('../../src/app/llms-full.txt/route.ts')
  const pricingMdSrc = read('../../src/app/pricing.md/route.ts')
  const ogSrc = read('../../src/app/opengraph-image.tsx')
  const homeSrc = read('../../src/app/page.tsx')
  const featuresSrc = read('../../src/components/landing-features-install.tsx')
  const mcpRouteSrc = read('../../src/app/api/mcp/route.ts')

  assert.equal(MCP_TOOLS.length, 36)
  assert.equal(DOCS_PAGES.length, 18)
  assert.match(llmsSrc, /DOCS_PAGES\.map/)
  assert.match(llmsSrc, /pricing\.md/)
  assert.match(llmsSrc, /llms-full\.txt/)
  assert.match(llmsFullSrc, /MCP_TOOLS/)
  assert.match(llmsFullSrc, /FORM_TEMPLATES/)
  assert.match(pricingMdSrc, /PLAN_MATRIX/)
  assert.match(ogSrc, /36 MCP TOOLS/)
  assert.match(mcpRouteSrc, /toolCount: MCP_TOOLS\.length/)
  assert.match(featuresSrc, /get_agent_fix_packet/)
  assert.match(featuresSrc, /\/api\/feedback/)
  assert.doesNotMatch(featuresSrc, /npx feedbacks init/)
  assert.match(homeSrc, /Canny|Featurebase|UserJot/, 'Main landing page compares against legacy boards as approved')
  assert.doesNotMatch(homeSrc, /LandingRetroPreloader/, 'Blocking preloader must stay removed from /')
})
