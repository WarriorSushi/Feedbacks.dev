import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { buildAgentFixPacket } from '../../src/lib/signals-engine.ts'
import {
  buildProjectShortcutPath,
  resolveRequestedProjectId,
} from '../../src/lib/project-selection.ts'
import type { Feedback, FeedbackSignal } from '../../src/lib/types.ts'

const dashboardRoot = path.resolve(import.meta.dirname, '../..')

function read(relPath: string): string {
  return readFileSync(path.join(dashboardRoot, relPath), 'utf8')
}

test('BillingClient uses UTC date formatting for hydration parity and renders Feedbacks this month meter', () => {
  const billing = read('src/app/(dashboard)/billing/billing-client.tsx')
  assert.match(billing, /timeZone:\s*'UTC'/)
  assert.match(billing, /item\.label === 'Feedbacks this month'/)
  assert.doesNotMatch(billing, /item\.label === 'Feedback this month'/)
})

test('Capture Link route enforces noindex and supports clipboard paste, drag-drop, and getDisplayMedia feature detection', () => {
  const page = read('src/app/report/[token]/page.tsx')
  const client = read('src/app/report/[token]/report-capture-client.tsx')
  assert.match(page, /robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/)
  assert.match(client, /onPaste=\{handlePaste\}/)
  assert.match(client, /onDrop=/)
  assert.match(client, /canCaptureScreen/)
})

test('Inbox triage drawer previews attached screenshots, wraps mobile footer actions, and labels multi-channel sources', () => {
  const inbox = read('src/app/(dashboard)/feedback/feedback-inbox-components.tsx')
  assert.match(inbox, /\/media\/screenshot/)
  assert.match(inbox, /flex flex-wrap items-center justify-between gap-2/)
  assert.match(inbox, /return "Capture link"/)
  assert.match(inbox, /return "Slack"/)
  assert.match(inbox, /return "Mobile SDK"/)
  assert.match(inbox, /return "Canny import"/)
})

test('SignalsClient binds keydown effect dependencies and BoardSettingsTabs scopes Next step CTA to designer mode', () => {
  const signals = read('src/app/(dashboard)/signals/signals-client.tsx')
  assert.match(signals, /return \(\) => window\.removeEventListener\('keydown', handleShortcut\)\s*\},\s*\[/)
  assert.match(signals, /filterStatus/)

  const boardTabs = read('src/components/board-settings/BoardSettingsTabs.tsx')
  assert.match(boardTabs, /viewMode === 'designer' && nextBoardStep/)
})

test('buildAgentFixPacket surfaces screenshot report paths, capture context, and linked issue keys', () => {
  const signal: FeedbackSignal = {
    id: '11111111-1111-4111-8111-111111111111',
    project_id: '22222222-2222-4222-8222-222222222222',
    title: 'Checkout button freezes on Safari',
    summary: 'Safari users cannot complete checkout.',
    category: 'bug',
    status: 'open',
    priority: 'high',
    feedback_count: 1,
    vote_count: 4,
    total_mrr_cents: 19900,
    impact_score: 210,
    keywords: ['checkout', 'safari'],
    external_issue_provider: 'jira',
    external_issue_id: 'PAY-402',
    external_issue_url: 'https://acme.atlassian.net/browse/PAY-402',
    shipped_at: null,
    created_at: '2027-01-02T00:00:00.000Z',
    updated_at: '2027-01-02T00:00:00.000Z',
  }
  const items: Feedback[] = [
    {
      id: '33333333-3333-4333-8333-333333333333',
      project_id: signal.project_id,
      message: 'Clicking Pay Now hangs forever on Safari.',
      email: 'vip@customer.io',
      url: 'https://app.acme.com/checkout',
      user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X) Version/18.0 Safari/605.1.15',
      type: 'bug',
      rating: null,
      priority: 'high',
      status: 'new',
      tags: ['capture-link'],
      screenshot_url: null,
      screenshot_path: 'proj/shot.webp',
      attachments: null,
      metadata: {
        source: 'capture_link',
        client_context: { screen: '1512x982@2x', locale: 'en-US', timezone: 'America/New_York' },
      },
      is_archived: false,
      is_public: false,
      vote_count: 4,
      agent_name: null,
      agent_session_id: null,
      structured_data: null,
      customer_mrr_cents: 19900,
      resolved_at: null,
      read_at: null,
      created_at: '2027-01-02T00:00:00.000Z',
      updated_at: '2027-01-02T00:00:00.000Z',
    },
  ]

  const packet = buildAgentFixPacket({ projectName: 'Acme Cloud', signal, items })
  assert.match(packet.markdownSpec, /\/feedback\/33333333-3333-4333-8333-333333333333/)
  assert.match(packet.markdownSpec, /Capture Context:.*Screen 1512x982@2x/)
  assert.match(packet.markdownSpec, /PAY-402 \(https:\/\/acme\.atlassian\.net\/browse\/PAY-402\)/)
})

test('Mobile acquisition shell prevents Start free header clipping, deduplicates floating theme toggles, and adds docs/boards footers', () => {
  const shell = read('src/components/marketing-acquisition-shell.tsx')
  assert.match(shell, /aria-label="feedbacks\.dev home"/)
  assert.match(shell, /whitespace-nowrap[^>]*><Link href=\{authHref\}>Start free/)
  assert.match(shell, /href="\/featurebase-alternative"/)
  assert.match(shell, /href="\/userjot-alternative"/)
  assert.match(shell, /href="\/pricing\.md"/)

  const themeControl = read('src/components/public-theme-control.tsx')
  assert.match(themeControl, /'\/featurebase-alternative'/)
  assert.match(themeControl, /'\/userjot-alternative'/)
  assert.match(themeControl, /'\/report'/)

  const docsPage = read('src/app/docs/[[...slug]]/page.tsx')
  assert.doesNotMatch(docsPage, /label=\{`\$\{block\.label\} · docs \$\{DOCS_REVISION\}`\}/)
  assert.match(docsPage, /aria-label="Documentation footer"/)

  const boardsPage = read('src/app/boards/page.tsx')
  assert.match(boardsPage, /aria-label="Boards directory footer"/)
})

test('Project shortcut routes preserve query parameters (/board?panel=manage, /install?section=capture) and /signals accepts projectId', () => {
  assert.equal(
    buildProjectShortcutPath('/projects/proj_1/board', { panel: 'manage', projectId: 'proj_1' }),
    '/projects/proj_1/board?panel=manage',
  )
  assert.equal(
    buildProjectShortcutPath('/projects/proj_1/install', { section: 'capture', created: '1' }),
    '/projects/proj_1/install?section=capture&created=1',
  )
  assert.equal(
    resolveRequestedProjectId({ projectId: 'proj_override' }, 'proj_cookie'),
    'proj_override',
  )
  assert.equal(
    resolveRequestedProjectId({ project: 'proj_legacy' }, 'proj_cookie'),
    'proj_legacy',
  )
  assert.equal(resolveRequestedProjectId({}, 'proj_cookie'), 'proj_cookie')

  for (const rel of [
    'src/app/(dashboard)/board/page.tsx',
    'src/app/(dashboard)/install/page.tsx',
    'src/app/(dashboard)/api/page.tsx',
    'src/app/(dashboard)/api-docs/page.tsx',
    'src/app/(dashboard)/integrations/page.tsx',
    'src/app/(dashboard)/feedback-form/page.tsx',
    'src/app/(dashboard)/release-notes/page.tsx',
    'src/app/(dashboard)/updates/page.tsx',
  ]) {
    assert.match(read(rel), /buildProjectShortcutPath/, `${rel} must preserve query strings on shortcut redirect`)
  }

  const signalsPage = read('src/app/(dashboard)/signals/page.tsx')
  assert.match(signalsPage, /resolveRequestedProjectId/)

  const billing = read('src/app/(dashboard)/billing/billing-client.tsx')
  assert.match(billing, /<th scope="col"/)
})
