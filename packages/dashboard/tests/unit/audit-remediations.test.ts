import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { normalizeFeedbackMetadata } from '../../src/lib/feedback-submissions.ts'
import { buildMobileStackGuides } from '../../src/lib/mobile-snippets.ts'

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), 'utf8')

test('normalizeFeedbackMetadata rejects arrays and primitives, preserving only plain objects', () => {
  assert.deepEqual(normalizeFeedbackMetadata(['a', 'b']), {})
  assert.deepEqual(normalizeFeedbackMetadata('not-an-object'), {})
  assert.deepEqual(normalizeFeedbackMetadata(42), {})
  assert.deepEqual(normalizeFeedbackMetadata(null), {})
  assert.deepEqual(normalizeFeedbackMetadata({ screen: 'Checkout', ok: true }), {
    screen: 'Checkout',
    ok: true,
  })
})

test('webhook endpoint ID validation rejects reserved closed-loop IDs and PostgREST metacharacters', () => {
  const webhookConfigSrc = read('../../src/lib/webhook-config.ts')
  const secretsSrc = read('../../src/lib/integration-secrets.ts')
  const deliverySrc = read('../../src/lib/webhook-delivery.ts')

  assert.match(webhookConfigSrc, /closed_loop_github/, 'webhook-config.ts must reserve closed_loop_github')
  assert.match(webhookConfigSrc, /closed_loop_linear/, 'webhook-config.ts must reserve closed_loop_linear')
  assert.match(webhookConfigSrc, /\^\[a-z0-9_-\]\{4,80\}\$/i, 'webhook-config.ts must restrict endpoint.id to safe characters')
  assert.doesNotMatch(secretsSrc, /\.not\('endpoint_id',\s*'in'/, 'Must not interpolate endpoint IDs into raw PostgREST filter strings')
  assert.match(deliverySrc, /!feedback\.type \|\| !rules\.types\.includes\(feedback\.type\)/, 'matchesWebhookRules must reject null/undefined type when types rule is configured')
  assert.match(deliverySrc, /AbortSignal\.timeout\(WEBHOOK_REQUEST_TIMEOUT_MS\)/, 'GitHub webhook fetches must enforce timeout')
})

test('closed-loop and remote MCP product_updates writes use canonical summary/is_enabled columns', () => {
  const closedLoopSrc = read('../../src/lib/closed-loop.ts')
  const remoteMcpSrc = read('../../src/lib/remote-mcp.ts')

  for (const [name, src] of [['closed-loop.ts', closedLoopSrc], ['remote-mcp.ts', remoteMcpSrc]] as const) {
    assert.match(src, /from\('product_updates'\)/, `${name} should query product_updates`)
    assert.doesNotMatch(src, /\bis_visible\b/, `${name} must not reference nonexistent product_updates.is_visible column`)
    assert.match(src, /\bis_enabled\b/, `${name} must use product_updates.is_enabled`)
    assert.match(src, /\bsummary\b/, `${name} must use product_updates.summary`)
  }
})

test('widget runtime escapes attribute quotes and computes WCAG foreground contrast', () => {
  const widgetSrc = read('../../../widget/src/widget.ts')
  const stylesSrc = read('../../../widget/src/styles.css')

  assert.match(widgetSrc, /'"':\s*'&quot;'/, 'escapeHtml must escape double quotes for HTML attributes')
  assert.match(widgetSrc, /"'":\s*'&#39;'/, 'escapeHtml must escape single quotes for HTML attributes')
  assert.match(widgetSrc, /--fb-primary-fg/, 'Widget must set dynamic WCAG foreground color token')
  assert.match(stylesSrc, /var\(--fb-primary-fg/, 'Widget CSS must consume --fb-primary-fg on primary surfaces')
  assert.match(stylesSrc, /\.fb-launcher\.fb-btn-edge-tab:hover/, 'Edge-tab hover must preserve -90deg rotation')
})

test('mobile SDK snippets avoid iOS SIGABRT, Android API <28 crashes, RN JPEG hardcoding, and Flutter controller leaks', () => {
  const guides = buildMobileStackGuides(
    'fb_pub_test1234567890abcdef1234567890',
    'https://app.feedbacks.dev/api/feedback',
  )

  const rn = guides.find((g) => g.id === 'react-native')!
  const flutter = guides.find((g) => g.id === 'flutter')!
  const ios = guides.find((g) => g.id === 'ios-swift')!
  const android = guides.find((g) => g.id === 'android-kotlin')!

  assert.match(ios.clientCode, /JSONEncoder\(\)\.encode/, 'Swift client must use Encodable + JSONEncoder instead of [String: Any] JSONSerialization')
  assert.match(ios.clientCode, /@MainActor/, 'Swift client must annotate UIDevice access with @MainActor')
  assert.match(rn.sheetCode, /KeyboardAvoidingView/, 'React Native modal must avoid keyboard overlap')
  assert.match(rn.clientCode, /image\/png/, 'React Native client must detect PNG screenshots instead of hardcoding JPEG')
  assert.match(android.clientCode, /Build\.VERSION_CODES\.P/, 'Kotlin client must guard longVersionCode for Android API < 28')
  assert.match(android.clientCode, /conn\.disconnect\(\)/, 'Kotlin client must disconnect HttpURLConnection in finally')
  assert.match(flutter.sheetCode, /controller\.dispose/, 'Flutter sheet must dispose TextEditingController')
  assert.match(flutter.sheetCode, /if \(mounted\)|context\.mounted|ctx\.mounted/, 'Flutter sheet must guard mounted before using BuildContext after await')
})

test('dashboard shell prevents /projects/new cookie corruption and covers all sidebar labels in project-required', () => {
  const sidebarSrc = read('../../src/components/sidebar.tsx')
  const projectRequiredSrc = read('../../src/app/(dashboard)/project-required/page.tsx')
  const projectSectionSrc = read('../../src/app/(dashboard)/projects/[id]/[section]/page.tsx')

  assert.match(sidebarSrc, /rawRouteProjectId !== 'new'/, 'Sidebar must never treat /projects/new as a project ID')
  for (const label of ['Install & SDKs', 'Form & templates', 'Public board', 'Changelog', 'Remote MCP & API', 'Integrations', 'Project settings']) {
    assert.ok(projectRequiredSrc.includes(label), `project-required/page.tsx is missing copy for "${label}"`)
  }
  assert.doesNotMatch(projectSectionSrc, /\.select\('\*'\)/, 'projects/[id]/[section]/page.tsx must not select(*) raw project secrets')
  assert.match(projectSectionSrc, /toSafeWebhookConfig/, 'projects/[id]/[section]/page.tsx must redact webhook secrets before passing to client components')
})
