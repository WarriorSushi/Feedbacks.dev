import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { buildAgentFixPacket, sanitizeCustomerIdentify } from '../../src/lib/signals-engine.ts'
import type { Feedback, FeedbackSignal } from '../../src/lib/types.ts'

const read = (relPath: string) => readFileSync(new URL(relPath, import.meta.url), 'utf8')

test('Track 1: onboarding redirects with ?redirect= and verify page uses <code> instead of raw backticks', () => {
  const onboardingPage = read('../../src/app/onboarding/page.tsx')
  assert.match(onboardingPage, /redirect\('\/auth\?redirect=\/onboarding'\)/)
  assert.doesNotMatch(onboardingPage, /\?next=\/onboarding/)

  const onboardingClient = read('../../src/app/onboarding/onboarding-client.tsx')
  assert.doesNotMatch(onboardingClient, /data-style-preset=/)
  assert.doesNotMatch(onboardingClient, /19\.4 KB/)

  const verifyClient = read('../../src/app/(dashboard)/projects/[id]/project-verify-client.tsx')
  assert.doesNotMatch(verifyClient, /`fb_pub_/)
  assert.match(verifyClient, /<code[^>]*>fb_pub_/)
})

test('Track 2: consistent ~20 KB claims, tabpanel ARIA wiring, no nested <Link><Button> on /boards', () => {
  const landing = read('../../src/app/page.tsx')
  const layout = read('../../src/app/layout.tsx')
  const og = read('../../src/app/opengraph-image.tsx')
  const pricing = read('../../src/app/pricing/page.tsx')
  const pricingMd = read('../../src/app/pricing.md/route.ts')
  const widgetLanding = read('../../src/app/feedback-widget/page.tsx')
  const nextjsLanding = read('../../src/app/feedback-widget/nextjs/page.tsx')
  const cannyAlt = read('../../src/app/canny-alternative/page.tsx')
  const featurebaseAlt = read('../../src/app/featurebase-alternative/page.tsx')
  const userjotAlt = read('../../src/app/userjot-alternative/page.tsx')
  const docsContent = read('../../src/lib/docs-content.ts')
  const hero = read('../../src/components/landing-yc-hero.tsx')
  const features = read('../../src/components/landing-features-install.tsx')
  const dashboard = read('../../src/app/(dashboard)/dashboard/page.tsx')
  const boards = read('../../src/app/boards/page.tsx')
  const shell = read('../../src/components/marketing-acquisition-shell.tsx')

  for (const [name, src] of [
    ['app/page.tsx', landing],
    ['app/layout.tsx', layout],
    ['app/opengraph-image.tsx', og],
    ['app/pricing/page.tsx', pricing],
    ['app/pricing.md/route.ts', pricingMd],
    ['app/feedback-widget/page.tsx', widgetLanding],
    ['app/feedback-widget/nextjs/page.tsx', nextjsLanding],
    ['app/canny-alternative/page.tsx', cannyAlt],
    ['app/featurebase-alternative/page.tsx', featurebaseAlt],
    ['app/userjot-alternative/page.tsx', userjotAlt],
    ['lib/docs-content.ts', docsContent],
    ['landing-yc-hero.tsx', hero],
    ['landing-features-install.tsx', features],
    ['dashboard/page.tsx', dashboard],
  ] as const) {
    assert.doesNotMatch(
      src,
      /18\.9 KB|19\.4 KB|19,305 bytes|<20\s*KB|&lt;20\s*KB|sub-20KB/,
      `${name} must not contain stale widget byte claims`,
    )
  }

  assert.match(featurebaseAlt, /TechArticle/)
  assert.match(featurebaseAlt, /BreadcrumbList/)
  assert.match(userjotAlt, /TechArticle/)
  assert.match(userjotAlt, /BreadcrumbList/)

  assert.match(landing, /annotated screenshots/)
  assert.match(landing, /365-day Analytics/)
  assert.match(pricing, /Changelog subscriber email broadcasts/)
  assert.match(features, /id="stage-panel-changelog"\s+role="tabpanel"\s+aria-labelledby="stage-tab-changelog"/)
  assert.match(features, /data-feedbacks-host="fb_pub_your_project_key"/)
  assert.doesNotMatch(hero, /\/feedbacks\/fb_91a/)
  assert.doesNotMatch(hero, /smaller than a favicon|lol\)/)
  assert.match(shell, /aria-label="feedbacks\.dev home"/)
  assert.doesNotMatch(boards, /<Link[^>]*>\s*<Button/)
})

test('Track 3 & 6: RightDrawer uses onCloseRef, focus traps wired, skip links present, BoardHero pluralization & BiDi', () => {
  const drawer = read('../../src/components/ui/right-drawer.tsx')
  assert.match(drawer, /onCloseRef\.current = onClose/)
  assert.match(drawer, /\}, \[open\]\)/)

  for (const rel of [
    '../../src/components/command-palette.tsx',
    '../../src/components/keyboard-shortcuts-modal.tsx',
    '../../src/components/board-settings/BoardLogoCropModal.tsx',
    '../../src/components/unsaved-changes-guard.tsx',
    '../../src/components/console-context-rail.tsx',
  ]) {
    assert.match(read(rel), /useDialogFocusTrap/, `${rel} must wire useDialogFocusTrap`)
  }

  const dashLayout = read('../../src/app/(dashboard)/layout.tsx')
  const boardLayout = read('../../src/app/p/[slug]/layout.tsx')
  assert.match(dashLayout, /Skip to main content/)
  assert.match(boardLayout, /Skip to main content/)
  assert.match(boardLayout, /id="main-content"/)

  const hero = read('../../src/components/boards/BoardHero.tsx')
  assert.match(hero, /changelogCount === 1 \? 'release' : 'releases'/)
  assert.match(hero, /<bdi>\{brandName\}<\/bdi>/)
  assert.match(hero, /tabular-nums/)

  const inspector = read('../../src/components/board-settings/BoardVisualInspector.tsx')
  assert.match(inspector, /live page on the right immediately/)

  const boardTabs = read('../../src/components/board-settings/BoardSettingsTabs.tsx')
  assert.match(boardTabs, /Unsaved/)
})

test('Track 4 & 5: skeleton keyframes defined, valid inset-inline CSS, zero dead bg-surface-hover or bg-lapis solid light-text pairs', () => {
  const css = read('../../src/app/globals.css')
  assert.match(css, /@keyframes pulse-subtle/)
  assert.doesNotMatch(css, /\binset-x:\s*0/)
  assert.match(css, /inset-inline:\s*0/)

  const checkedFiles = [
    '../../src/components/ui/info-tip.tsx',
    '../../src/app/(dashboard)/feedback/feedback-inbox-client.tsx',
    '../../src/app/onboarding/onboarding-client.tsx',
    '../../src/components/sidebar.tsx',
    '../../src/app/(dashboard)/signals/signals-client.tsx',
    '../../src/components/boards/BoardFeedbackCard.tsx',
    '../../src/components/boards/BoardFilters.tsx',
    '../../src/components/board-settings/BoardVisualInspector.tsx',
    '../../src/components/board-settings/BoardVisualCanvas.tsx',
    '../../src/components/console-context-rail.tsx',
    '../../src/app/(dashboard)/projects/[id]/install-tab.tsx',
    '../../src/app/(dashboard)/projects/[id]/customize-tab-templates.tsx',
  ]
  for (const rel of checkedFiles) {
    const src = read(rel)
    assert.doesNotMatch(src, /bg-surface-hover/, `${rel} must not use undefined bg-surface-hover token`)
    assert.doesNotMatch(
      src,
      /bg-lapis\b[^"'`\n]*\btext-(?:white|\[#FAF9F5\]|primary-foreground)/,
      `${rel} must use bg-primary text-primary-foreground instead of low-contrast dark-mode bg-lapis`,
    )
  }

  const copyBtn = read('../../src/components/copy-button.tsx')
  assert.match(copyBtn, /text-primary-foreground/)
})

test('Track 7: sanitizeCustomerIdentify accepts mrrCents, buildAgentFixPacket dedupes & emits full UUIDs, MCP presets stay synced', () => {
  const identifiedCamel = sanitizeCustomerIdentify({ userId: 'u_1', mrrCents: 4900 })
  assert.equal(identifiedCamel?.mrrCents, 4900)

  const identifiedSnake = sanitizeCustomerIdentify({ userId: 'u_2', mrr_cents: 9900 })
  assert.equal(identifiedSnake?.mrrCents, 9900)

  const identifiedDollars = sanitizeCustomerIdentify({ userId: 'u_3', mrr: 149 })
  assert.equal(identifiedDollars?.mrrCents, 14900)

  const sigId = '11111111-2222-4333-8444-555555555555'
  const fbId = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'
  const mockSignal = {
    id: sigId,
    project_id: 'p1',
    title: 'CSV export times out',
    summary: '504 on large exports',
    category: 'bug',
    status: 'open',
    priority: 'high',
    feedback_count: 2,
    vote_count: 5,
    total_mrr_cents: 24900,
    impact_score: 120,
    keywords: ['csv', 'export'],
    external_issue_provider: null,
    external_issue_id: null,
    external_issue_url: null,
    shipped_at: null,
    created_at: '2027-01-01T00:00:00.000Z',
    updated_at: '2027-01-01T00:00:00.000Z',
  } as FeedbackSignal

  const mockItem = {
    id: fbId,
    project_id: 'p1',
    message: 'CSV export timed out with 504',
    type: 'bug',
    priority: 'high',
    status: 'new',
    tags: ['export'],
    url: 'https://app.example.com/exports',
    user_agent: 'Mozilla/5.0 Chrome/130',
    vote_count: 5,
    customer_mrr_cents: 0,
    metadata: { customer_mrr_usd: 249 },
    telemetry: {
      consoleErrors: [
        { level: 'error', message: 'Timeout reading stream', timestamp: '2027-01-01T00:00:00Z' },
        { level: 'error', message: 'Timeout reading stream', timestamp: '2027-01-01T00:00:01Z' },
      ],
      failedRequests: [
        { method: 'POST', path: '/api/export', status: 504, durationMs: 30000, timestamp: '2027-01-01T00:00:00Z' },
        { method: 'POST', path: '/api/export', status: 504, durationMs: 30010, timestamp: '2027-01-01T00:00:01Z' },
      ],
    },
    created_at: '2027-01-01T00:00:00.000Z',
    updated_at: '2027-01-01T00:00:00.000Z',
  } as unknown as Feedback

  const packet = buildAgentFixPacket({ projectName: 'Acme', signal: mockSignal, items: [mockItem] })
  assert.equal(packet.signal_id, sigId)
  assert.deepEqual(packet.feedback_ids, [fbId])
  assert.equal(packet.consoleErrors.length, 1)
  assert.equal(packet.consoleErrors[0].count, 2)
  assert.equal(packet.failedRequests.length, 1)
  assert.equal(packet.failedRequests[0].count, 2)
  assert.equal(packet.customerQuotes[0].mrrUsd, 249)
  assert.match(packet.markdownSpec, new RegExp(sigId))
  assert.match(packet.markdownSpec, new RegExp(fbId))

  const mcpBridge = read('../../../mcp-server/src/index.ts')
  assert.match(mcpBridge, /art-thames-pastel/)
  assert.doesNotMatch(mcpBridge, /art-great-wave/)

  const closedLoop = read('../../src/lib/closed-loop.ts')
  assert.match(closedLoop, /excludeEmails:\s*new Set\(requesterEmails\)/)

  const notifications = read('../../src/lib/notifications.ts')
  assert.match(notifications, /result\.status === 'fulfilled' && result\.value === true/)

  const mcpSpec = read('../../src/lib/remote-mcp-spec.ts')
  assert.match(mcpSpec, /name:\s*'mark_shipped_and_notify'[\s\S]*?requiredScopes:\s*\['signals:write'\]/)
})

test('Track 8 & 9: billing return polling & clean error copy, BoardCoverBanner reset & LCP fetchPriority, next/image AVIF/WebP', () => {
  const billing = read('../../src/app/(dashboard)/billing/billing-client.tsx')
  assert.match(billing, /Confirming your Pro activation/)
  assert.doesNotMatch(billing, /Dodo API key, monthly product, or webhook secret/)
  assert.match(billing, /Open Analytics/)

  const cover = read('../../src/components/boards/BoardCoverBanner.tsx')
  assert.match(cover, /setImgFailed\(false\)/)
  assert.match(cover, /fetchPriority=\{isMini \? undefined : 'high'\}/)

  const nextConfig = read('../../next.config.js')
  assert.match(nextConfig, /image\/avif/)
  assert.match(nextConfig, /image\/webp/)

  const poweredBanner = read('../../src/components/landing-powered-by-banner.tsx')
  assert.doesNotMatch(poweredBanner, /museum-art board/)
  assert.match(poweredBanner, /initialUtm/)
})

test('Form Designer card elevation, Board Designer + Manage workspace, and plural Feedbacks brand copy', () => {
  const customize = read('../../src/app/(dashboard)/projects/[id]/customize-tab.tsx')
  assert.match(customize, /data-tour="widget-settings" className="min-w-0 overflow-visible bg-surface-soft\/80 dark:bg-surface-canvas"/)
  assert.match(customize, /data-tour="widget-appearance" className="overflow-hidden rounded-lg border border-border border-l-2 border-l-lapis bg-card shadow-\[var\(--shadow-card\)\]"/)
  assert.match(customize, /border-l-teal bg-card shadow-\[var\(--shadow-card\)\]/)

  const sidebar = read('../../src/components/sidebar.tsx')
  assert.match(sidebar, /label: 'Board Designer'/)
  assert.match(sidebar, /label: 'Manage'/)
  assert.match(sidebar, /panel=manage/)
  assert.match(sidebar, /label: 'Feedbacks'/)
  assert.match(sidebar, /label: 'Feedbacks Form'/)

  const topbar = read('../../src/components/dashboard-topbar.tsx')
  assert.match(topbar, /Board Designer/)
  assert.match(topbar, /Feedbacks Form/)

  const boardTabs = read('../../src/components/board-settings/BoardSettingsTabs.tsx')
  assert.match(boardTabs, /'Board Designer'/)
  assert.match(boardTabs, /'Manage Public Board'/)
  assert.match(boardTabs, /<BoardManageView/)
  assert.match(boardTabs, /panel === 'manage'/)

  const manageView = read('../../src/components/board-settings/BoardManageView.tsx')
  assert.match(manageView, /\/api\/projects\/\$\{encodeURIComponent\(projectId\)\}\/board\/posts/)
  assert.match(manageView, /Total upvotes/)
  assert.match(manageView, /Official replies/)
  assert.match(manageView, /Add from Feedbacks Inbox/)

  const postsRoute = read('../../src/app/api/projects/[id]/board/posts/route.ts')
  assert.match(postsRoute, /export async function GET/)
  assert.match(postsRoute, /export async function PATCH/)
  assert.match(postsRoute, /notifyPublicBoardSubscribersOfStatusChange/)
})
