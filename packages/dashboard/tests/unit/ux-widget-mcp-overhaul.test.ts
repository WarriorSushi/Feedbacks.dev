import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  EMPTY_PLAYGROUND_CONTEXT,
  buildPlaygroundDefaultArgs,
  classifyMcpOutput,
  getPlaygroundTargetKind,
  patchPlaygroundTargetId,
} from '../../src/lib/mcp-playground.ts'

const read = (relPath: string) => readFileSync(new URL(relPath, import.meta.url), 'utf8')

function relLum([r, g, b]: [number, number, number]): number {
  const lin = (v: number) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
  const l1 = relLum(a)
  const l2 = relLum(b)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number]
}

function computeAccessibleAccent(fgHex: string, bgHex: string): string {
  const fg = parseHex(fgHex)
  const bg = parseHex(bgHex)
  const bgL = relLum(bg)
  if (contrastRatio(fg, bg) >= 4.5) return fgHex
  const target: [number, number, number] = bgL > 0.2 ? [17, 24, 39] : [255, 255, 255]
  for (let i = 1; i <= 8; i += 1) {
    const t = i / 8
    const candidate: [number, number, number] = [
      Math.round(fg[0] + (target[0] - fg[0]) * t),
      Math.round(fg[1] + (target[1] - fg[1]) * t),
      Math.round(fg[2] + (target[2] - fg[2]) * t),
    ]
    if (contrastRatio(candidate, bg) >= 4.5) {
      return `#${candidate.map((v) => v.toString(16).padStart(2, '0')).join('')}`
    }
  }
  return `#${target.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

test('Phase 1: install continuity, activation rail confirmation, verify aside, and empty states', () => {
  const installTab = read('../../src/app/(dashboard)/projects/[id]/install-tab.tsx')
  const activationRail = read('../../src/components/setup-activation-rail.tsx')
  const verifyClient = read('../../src/app/(dashboard)/projects/[id]/project-verify-client.tsx')
  const dashboardPage = read('../../src/app/(dashboard)/dashboard/page.tsx')
  const inboxComponents = read('../../src/app/(dashboard)/feedback/feedback-inbox-components.tsx')
  const inboxClient = read('../../src/app/(dashboard)/feedback/feedback-inbox-client.tsx')
  const signalsClient = read('../../src/app/(dashboard)/signals/signals-client.tsx')

  assert.match(installTab, /searchParams\.get\('created'\) === '1'/)
  assert.match(installTab, /Project ready: \{project\.name\}/)
  assert.match(installTab, /Jump to Mobile SDKs/)
  assert.match(installTab, /Web \+ Mobile unified setup/)

  assert.match(activationRail, /createdFeedbackId/)
  assert.match(activationRail, /setCreatedFeedbackId\(created\.id\)/)
  assert.match(activationRail, /Open test in Inbox/)

  assert.match(verifyClient, /Open inbox item/)
  assert.match(verifyClient, /Embed is live! Submit one message from your product or click Send live test feedback\./)

  assert.match(dashboardPage, /<SendTestFeedbackButton projectId=\{primaryProject\.id\} variant="outline" \/>/)
  assert.match(dashboardPage, /Verify embed/)

  assert.match(inboxComponents, /onTestFeedbackCreated/)
  assert.match(inboxClient, /onTestFeedbackCreated=\{\(\) => \{\s*void fetchFeedback\(\)/)

  assert.match(signalsClient, /filtered\.length === 0 && signals\.length > 0/)
  assert.match(signalsClient, /Show all signals/)
  assert.match(signalsClient, /<SendTestFeedbackButton projectId=\{projectId\}/)
})

test('Phase 1.2: Form Studio uses progressive disclosure, Cmd+S shortcut, and preview parity', () => {
  const customizeTab = read('../../src/app/(dashboard)/projects/[id]/customize-tab.tsx')
  const preview = read('../../src/app/(dashboard)/projects/[id]/widget-form-preview.tsx')

  assert.match(customizeTab, /Header artwork <span className="font-normal text-muted-foreground">· Optional<\/span>/)
  assert.match(customizeTab, /Custom fields · \{config\.customFields\?\.length \|\| 0\}\/3/)
  assert.match(customizeTab, /Advanced anti-spam &amp; origin security/)
  assert.match(customizeTab, /event\.key\.toLowerCase\(\) === 's'/)
  assert.match(customizeTab, /Published just now/)

  assert.match(preview, /export function getAccessibleAccentText/)
  assert.match(preview, /export function getPrimaryButtonBorder/)
  assert.match(preview, /Category/)
  assert.match(preview, /Rating/)
  assert.match(preview, /0 \/ 2,000/)
  assert.match(preview, /Capture screenshot/)
  assert.match(preview, /Choose image/)
  assert.match(preview, /cancelButtonText \|\| 'Cancel'/)
  assert.match(preview, /grid grid-cols-2 gap-1\.5/)
})

test('Phase 2: widget WCAG AA contrast, trigger focus return, and mobile CSS polish', () => {
  const widgetSrc = read('../../../widget/src/widget.ts')
  const stylesSrc = read('../../../widget/src/styles.css')
  const updatesSrc = read('../../../widget/src/product-updates.ts')

  assert.match(widgetSrc, /--fb-accent-text/)
  assert.match(widgetSrc, /--fb-soft-bg/)
  assert.match(widgetSrc, /--fb-primary-border/)
  assert.match(widgetSrc, /aria-haspopup', 'dialog'/)
  assert.match(widgetSrc, /open\(opener\?: HTMLElement \| null\)/)
  assert.match(widgetSrc, /this\._fb_lf\?\.isConnected/)

  assert.match(updatesSrc, /--fb-primary-fg/)
  assert.match(updatesSrc, /--fb-accent-text/)

  assert.match(stylesSrc, /100dvh/)
  assert.match(stylesSrc, /94dvh/)
  assert.match(stylesSrc, /\.fb-similar\[hidden\]\{display:none\}/)
  assert.match(stylesSrc, /env\(safe-area-inset-bottom/)
  assert.match(stylesSrc, /@container \(max-width:360px\)/)
  assert.match(stylesSrc, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/)
  assert.match(stylesSrc, /font-size:16px/)
  assert.match(stylesSrc, /min-height:44px/)
  assert.match(stylesSrc, /border:2px solid currentColor;border-right-color:transparent/)
  assert.match(stylesSrc, /var\(--fb-accent-text,var\(--fb-primary\)\)/)

  // Verify contrast math across bright & dark accents on light & dark surfaces
  for (const [accent, surface] of [
    ['#F2CA2C', '#FFFFFF'],
    ['#F386A1', '#FFFFFF'],
    ['#03AA5C', '#FFFFFF'],
    ['#18181B', '#1E1E1E'],
    ['#346BCB', '#1E1E1E'],
    ['#F2CA2C', '#1E1E1E'],
  ] as const) {
    const adjusted = computeAccessibleAccent(accent, surface)
    assert.ok(
      contrastRatio(parseHex(adjusted), parseHex(surface)) >= 4.5,
      `Expected adjusted ${adjusted} for ${accent} on ${surface} to achieve >= 4.5:1 contrast`,
    )
  }
})

test('Phase 3: MCP playground auto-populates real IDs, patches targets, and avoids dummy UUIDs', () => {
  const apiKeysRoute = read('../../src/app/api/projects/[id]/api-keys/route.ts')
  const apiDocs = [
    read('../../src/app/(dashboard)/projects/[id]/api-docs.tsx'),
    read('../../src/app/(dashboard)/projects/[id]/api-docs-snippets.ts'),
    read('../../src/app/(dashboard)/projects/[id]/api-docs-playground-drawer.tsx'),
  ].join('\n')

  assert.match(apiKeysRoute, /playground_context: playgroundContext/)
  assert.match(apiKeysRoute, /from\('feedback_signals'\)/)
  assert.match(apiKeysRoute, /from\('product_updates'\)/)

  assert.match(apiDocs, /Create Coding Agent key/)
  assert.match(apiDocs, /Create Support Bot key/)
  assert.match(apiDocs, /label: 'Support Bot'/)
  assert.match(apiDocs, /Use real project record/)
  assert.doesNotMatch(apiDocs, /00000000-0000-4000-8000-000000000000/)

  const ctx = {
    feedback: [{ id: '11111111-1111-4111-8111-111111111111', label: 'Crash on export', status: 'new', email: 'vip@acme.io' }],
    signals: [{ id: '22222222-2222-4222-8222-222222222222', label: 'Export cluster', status: 'open' }],
    updates: [{ id: '33333333-3333-4333-8333-333333333333', label: 'v2.4 draft', status: 'draft' }],
  }

  assert.deepEqual(JSON.parse(buildPlaygroundDefaultArgs('get_feedback_detail', ctx)), {
    feedback_id: ctx.feedback[0].id,
  })
  assert.deepEqual(JSON.parse(buildPlaygroundDefaultArgs('triage_feedback', ctx)), {
    feedback_id: ctx.feedback[0].id,
    status: 'planned',
    priority: 'high',
  })
  assert.deepEqual(JSON.parse(buildPlaygroundDefaultArgs('merge_into_signal', ctx)), {
    feedback_ids: [ctx.feedback[0].id],
    title: 'Export timeout cluster',
  })
  assert.deepEqual(JSON.parse(buildPlaygroundDefaultArgs('update_signal', ctx)), {
    signal_id: ctx.signals[0].id,
    status: 'in_progress',
  })
  assert.deepEqual(JSON.parse(buildPlaygroundDefaultArgs('get_agent_fix_packet', ctx)), {
    signal_id: ctx.signals[0].id,
  })
  assert.deepEqual(JSON.parse(buildPlaygroundDefaultArgs('publish_release_note', ctx)), {
    update_id: ctx.updates[0].id,
  })
  assert.deepEqual(JSON.parse(buildPlaygroundDefaultArgs('get_feedback_status', ctx)), {
    email: 'vip@acme.io',
  })

  // Empty project falls back safely without dummy UUIDs
  assert.ok(!buildPlaygroundDefaultArgs('get_feedback_detail', EMPTY_PLAYGROUND_CONTEXT).includes('00000000'))
  assert.ok(!buildPlaygroundDefaultArgs('update_signal', EMPTY_PLAYGROUND_CONTEXT).includes('00000000'))
  assert.deepEqual(JSON.parse(buildPlaygroundDefaultArgs('publish_release_note', EMPTY_PLAYGROUND_CONTEXT)), {
    title: 'Release title',
    body: 'Concise release summary.',
  })

  // Target kind detection & patching
  assert.equal(getPlaygroundTargetKind('triage_feedback'), 'feedback_id')
  assert.equal(getPlaygroundTargetKind('merge_into_signal'), 'feedback_ids')
  assert.equal(getPlaygroundTargetKind('update_signal'), 'signal_id')
  assert.equal(getPlaygroundTargetKind('publish_release_note'), 'update_id')
  assert.equal(getPlaygroundTargetKind('list_feedback'), null)

  assert.deepEqual(
    JSON.parse(patchPlaygroundTargetId('{"status":"planned"}', 'feedback_id', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')),
    { status: 'planned', feedback_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
  )
  assert.deepEqual(
    JSON.parse(patchPlaygroundTargetId('{"title":"New","body":"Summary"}', 'update_id', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')),
    { update_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' },
  )

  assert.equal(classifyMcpOutput(false, '{}'), 'ok')
  assert.equal(classifyMcpOutput(true, 'API key lacks required scope'), 'scope_denied')
  assert.equal(classifyMcpOutput(true, 'Invalid UUID'), 'error')
})
