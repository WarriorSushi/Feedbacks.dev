import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import {
  MCP_PROMPTS,
  MCP_PROTOCOL_VERSION,
  MCP_RESOURCES,
  MCP_TOOLS,
  getAuthorizedTools,
  getMcpPromptContent,
  hasAnyScope,
} from '../../src/lib/remote-mcp-spec.ts'
import {
  parseGitHubClosedIssue,
  parseLinearClosedIssue,
  verifyGitHubWebhookSignature,
  verifyLinearWebhookSignature,
} from '../../src/lib/closed-loop-webhooks.ts'
import {
  buildAgentFixPacket,
  clusterFeedbackDeterministic,
  computeImpactScore,
  computeTextSimilarity,
  extractCustomFields,
  extractMobileContext,
  formatCustomFieldLabel,
} from '../../src/lib/signals-engine.ts'
import { FORM_TEMPLATES, WIDGET_BUTTON_STYLES, WIDGET_HEADER_ART_OPTIONS } from '../../../shared/src/form-templates.ts'
import { sanitizeSavedWidgetConfig } from '../../../shared/src/widget-install.ts'
import {
  generateProjectApiKey,
  getPublicProjectLookup,
  isPrivateProjectApiKey,
} from '../../src/lib/project-api-keys.ts'
import { API_KEY_PRESETS, PROJECT_API_SCOPES } from '../../../shared/src/mcp.ts'
import type { Feedback } from '../../src/lib/types.ts'

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), 'utf8')

test('Remote MCP exposes 36 tools with MCP 2025-03-26 annotations covering chatbot, founder/PM, coding agent, and full-app control workflows', () => {
  assert.equal(MCP_TOOLS.length, 36, `Expected 36 tools, got ${MCP_TOOLS.length}`)
  const names = new Set(MCP_TOOLS.map((t) => t.name))

  const requiredTools = [
    'get_project_overview',
    'get_project_config',
    'check_known_issues',
    'search_public_roadmap',
    'submit_or_upvote_feedback',
    'get_recent_releases',
    'list_release_notes',
    'get_feedback_status',
    'list_top_signals',
    'update_signal',
    'get_weekly_digest',
    'search_feedback',
    'triage_feedback',
    'archive_feedback',
    'publish_to_board',
    'merge_into_signal',
    'draft_release_note',
    'publish_release_note',
    'get_agent_fix_packet',
    'list_actionable_bugs',
    'mark_shipped_and_notify',
    'get_analytics_summary',
    'get_public_roadmap',
    'get_feedback_detail',
    'list_feedback',
    'get_project_setup_packet',
    'list_form_templates',
    'configure_feedback_form',
  ]

  for (const name of requiredTools) {
    assert.ok(names.has(name), `Missing required MCP tool: ${name}`)
  }

  for (const tool of MCP_TOOLS) {
    assert.ok(tool.requiredScopes.length > 0, `${tool.name} must require at least one scope`)
    assert.equal(tool.inputSchema.type, 'object', `${tool.name} inputSchema must be an object`)
    assert.ok(tool.annotations && typeof tool.annotations.readOnlyHint === 'boolean', `${tool.name} must declare MCP annotations`)
  }

  assert.equal(MCP_RESOURCES.length, 4)
  assert.equal(MCP_PROMPTS.length, 3)
  assert.equal(MCP_PROTOCOL_VERSION, '2025-03-26')
})

test('MCP scope enforcement restricts tools strictly to authorized scopes', () => {
  const analyticsPreset = API_KEY_PRESETS.find((p) => p.id === 'analytics')!
  const analyticsTools = getAuthorizedTools(analyticsPreset.scopes).map((t) => t.name)

  // Read-only analytics bot can read digests, signals, roadmap, and analytics
  assert.ok(analyticsTools.includes('get_weekly_digest'))
  assert.ok(analyticsTools.includes('list_top_signals'))
  assert.ok(analyticsTools.includes('search_public_roadmap'))
  assert.ok(analyticsTools.includes('get_analytics_summary'))

  // Read-only analytics bot MUST NOT be authorized to mutate feedback, signals, or release notes
  assert.ok(!analyticsTools.includes('submit_or_upvote_feedback'))
  assert.ok(!analyticsTools.includes('triage_feedback'))
  assert.ok(!analyticsTools.includes('merge_into_signal'))
  assert.ok(!analyticsTools.includes('publish_release_note'))
  assert.ok(!analyticsTools.includes('mark_shipped_and_notify'))

  const chatbotPreset = API_KEY_PRESETS.find((p) => p.id === 'chatbot')!
  const chatbotTools = getAuthorizedTools(chatbotPreset.scopes).map((t) => t.name)
  assert.ok(chatbotTools.includes('check_known_issues'))
  assert.ok(chatbotTools.includes('search_public_roadmap'))
  assert.ok(chatbotTools.includes('submit_or_upvote_feedback'))
  assert.ok(chatbotTools.includes('get_feedback_status'))
  assert.ok(chatbotTools.includes('get_recent_releases'))
  assert.ok(!chatbotTools.includes('publish_release_note'))
  assert.ok(!chatbotTools.includes('merge_into_signal'))
  assert.ok(!chatbotTools.includes('triage_feedback'), 'Chatbot preset must not triage internal feedback status')
  assert.ok(!chatbotTools.includes('mark_shipped_and_notify'), 'Chatbot preset must not ship signals or notify customers')
  assert.ok(!chatbotTools.includes('configure_feedback_form'), 'Chatbot preset must not mutate form configuration')
  assert.ok(!chatbotTools.includes('publish_to_board'), 'Chatbot preset must not publish items to the public board')

  // setup:read alone must NOT grant configure_feedback_form (requires project:write)
  const setupReadTools = getAuthorizedTools(['setup:read']).map((t) => t.name)
  assert.ok(setupReadTools.includes('get_project_setup_packet'))
  assert.ok(setupReadTools.includes('list_form_templates'))
  assert.ok(setupReadTools.includes('get_project_config'))
  assert.ok(!setupReadTools.includes('configure_feedback_form'))

  // Empty scopes authorize zero tools
  assert.equal(getAuthorizedTools([]).length, 0)
  assert.equal(hasAnyScope([], ['feedback:read']), false)

  // Full scopes authorize every tool
  assert.equal(getAuthorizedTools(PROJECT_API_SCOPES).length, MCP_TOOLS.length)
})

test('MCP prompts return structured prompt messages and reject unknown prompt names', () => {
  const triage = getMcpPromptContent('triage_inbox', { focus: 'billing' })
  assert.match(triage.messages[0].content.text, /billing/)

  const weekly = getMcpPromptContent('weekly_product_brief')
  assert.match(weekly.messages[0].content.text, /get_weekly_digest/)

  const bug = getMcpPromptContent('fix_top_bug')
  assert.match(bug.messages[0].content.text, /list_actionable_bugs/)

  assert.throws(() => getMcpPromptContent('nonexistent_prompt'), /Unknown prompt/)
})

test('packages/mcp-server stdio bridge stays 100% synced with all Remote MCP tools', () => {
  const stdioSource = read('../../../mcp-server/src/index.ts')
  for (const tool of MCP_TOOLS) {
    assert.ok(
      stdioSource.includes(`'${tool.name}'`),
      `packages/mcp-server/src/index.ts is missing Remote MCP tool "${tool.name}"`,
    )
  }
})

test('Remote MCP endpoint enforces auth, rate limits, JSON-RPC 2.0, and audit logging', async () => {
  const routeSource = read('../../src/app/api/mcp/route.ts')
  const implSource = [
    read('../../src/lib/remote-mcp.ts'),
    read('../../src/lib/remote-mcp-resources.ts'),
  ].join('\n')

  assert.match(routeSource, /authenticateApiKey\(request, 'any'\)/)
  assert.match(routeSource, /status:\s*401|rpcError\(null,\s*-32001[\s\S]*401/)
  assert.match(routeSource, /checkRateLimit\(/)
  assert.match(routeSource, /status:\s*429/)
  assert.match(routeSource, /readRequestBodyWithLimit/)
  assert.match(routeSource, /export async function DELETE/)
  assert.match(routeSource, /status:\s*405/)
  assert.match(routeSource, /MCP-Protocol-Version/)
  assert.match(implSource, /from\('mcp_tool_logs'\)\.insert/)
  assert.match(implSource, /if \(res\.isError\)/)

  // Private key prefix enforcement: private keys rejected on public widget lookup
  const liveKey = generateProjectApiKey()
  assert.equal(isPrivateProjectApiKey(liveKey), true)
  assert.equal(await getPublicProjectLookup(liveKey), null)
  assert.equal(isPrivateProjectApiKey('fb_pub_00000000000000000000000000000001'), false)
})

test('Linear webhook HMAC verification accepts valid signatures and fails closed otherwise', () => {
  const secret = 'lin_whsec_test_secret_12345'
  const rawBody = JSON.stringify({
    type: 'Issue',
    action: 'update',
    data: {
      id: 'issue-1',
      identifier: 'ENG-42',
      title: 'Fix CSV export 504 timeout',
      url: 'https://linear.app/acme/issue/ENG-42',
      state: { type: 'completed', name: 'Done' },
    },
  })
  const validSig = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')

  assert.equal(verifyLinearWebhookSignature(rawBody, validSig, secret), true)
  assert.equal(verifyLinearWebhookSignature(rawBody, validSig.toUpperCase(), secret), true)
  assert.equal(verifyLinearWebhookSignature(`${rawBody} `, validSig, secret), false)
  assert.equal(verifyLinearWebhookSignature(rawBody, validSig, 'wrong_secret'), false)
  assert.equal(verifyLinearWebhookSignature(rawBody, validSig, undefined), false)
  assert.equal(verifyLinearWebhookSignature(rawBody, null, secret), false)
  assert.equal(verifyLinearWebhookSignature(rawBody, 'not-hex', secret), false)

  const parsed = parseLinearClosedIssue(JSON.parse(rawBody))
  assert.deepEqual(parsed, {
    provider: 'linear',
    issueId: 'ENG-42',
    issueUrl: 'https://linear.app/acme/issue/ENG-42',
    title: 'Fix CSV export 504 timeout',
  })

  // Non-completed Linear states are ignored
  assert.equal(
    parseLinearClosedIssue({
      type: 'Issue',
      data: { identifier: 'ENG-42', state: { type: 'started' } },
    }),
    null,
  )
})

test('GitHub webhook HMAC verification accepts valid sha256 signatures and parses closed issues safely', () => {
  const secret = 'gh_whsec_test_secret_67890'
  const rawBody = JSON.stringify({
    action: 'closed',
    repository: { full_name: 'acme/webapp' },
    issue: {
      number: 184,
      title: 'SAML SSO redirect drops state param',
      html_url: 'https://github.com/acme/webapp/issues/184',
      state_reason: 'completed',
    },
  })
  const validSig = `sha256=${createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')}`

  assert.equal(verifyGitHubWebhookSignature(rawBody, validSig, secret), true)
  assert.equal(verifyGitHubWebhookSignature(`${rawBody}!`, validSig, secret), false)
  assert.equal(verifyGitHubWebhookSignature(rawBody, validSig.replace('sha256=', ''), secret), false)
  assert.equal(verifyGitHubWebhookSignature(rawBody, validSig, undefined), false)
  assert.equal(verifyGitHubWebhookSignature(rawBody, null, secret), false)

  const parsed = parseGitHubClosedIssue('issues', JSON.parse(rawBody))
  assert.deepEqual(parsed, {
    provider: 'github',
    issueId: 'acme/webapp#184',
    issueUrl: 'https://github.com/acme/webapp/issues/184',
    title: 'SAML SSO redirect drops state param',
  })

  // Ignore "not_planned" closures and non-issue events
  assert.equal(
    parseGitHubClosedIssue('issues', {
      action: 'closed',
      issue: { number: 185, html_url: 'https://github.com/acme/webapp/issues/185', state_reason: 'not_planned' },
    }),
    null,
  )
  assert.equal(parseGitHubClosedIssue('push', JSON.parse(rawBody)), null)
})

test('Linear and GitHub webhook routes use bounded readers, fail-closed HMAC, and safe closed-loop execution', () => {
  const linearRoute = read('../../src/app/api/webhooks/linear/route.ts')
  const githubRoute = read('../../src/app/api/webhooks/github/route.ts')

  for (const [name, src] of [['linear', linearRoute], ['github', githubRoute]] as const) {
    assert.match(src, /readRequestBodyWithLimit/, `${name} must use bounded body reader`)
    assert.doesNotMatch(src, /request\.text\(\)|request\.json\(\)/, `${name} must not call unbounded body readers`)
    assert.match(src, /closeFeedbackLoop/, `${name} must close feedback loop via shared helper`)
    assert.match(src, /status:\s*503/, `${name} must fail closed when secret is unset`)
    assert.match(src, /status:\s*401/, `${name} must return 401 on invalid HMAC`)
  }
})

test('Trigram + keyword clustering groups inflected/typo reports accurately and ranks by MRR impact', () => {
  assert.ok(
    computeTextSimilarity('CSV exporting timeout error', 'CSV export timeouts errors') >= 0.45,
    'Inflected technical phrases should have strong similarity',
  )
  assert.ok(
    computeTextSimilarity('CSV exporting timeout error', 'Add dark mode keyboard shortcuts') < 0.2,
    'Unrelated topics should stay well below clustering threshold',
  )

  const makeItem = (overrides: Partial<Feedback>): Feedback => ({
    id: crypto.randomUUID(),
    project_id: '00000000-0000-0000-0000-000000000001',
    message: 'Default',
    email: null,
    url: 'https://app.acme.com/billing',
    user_agent: 'Chrome',
    type: 'bug',
    rating: 2,
    priority: 'high',
    status: 'new',
    tags: [],
    screenshot_url: null,
    screenshot_path: null,
    attachments: null,
    metadata: null,
    is_archived: false,
    is_public: false,
    vote_count: 1,
    agent_name: null,
    agent_session_id: null,
    structured_data: null,
    telemetry: null,
    customer_mrr_cents: 0,
    customer_plan: null,
    customer_company: null,
    resolved_at: null,
    read_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  })

  const clusters = clusterFeedbackDeterministic([
    makeItem({ message: 'Billing invoice exporting crashes on large tables', customer_mrr_cents: 150_000, vote_count: 5 }),
    makeItem({ message: 'Invoice export crash when table is large', customer_mrr_cents: 90_000, vote_count: 2 }),
    makeItem({ message: 'Add Slack slash command for quick ideas', type: 'idea', priority: 'low', customer_mrr_cents: 2_000, vote_count: 1 }),
  ])

  assert.equal(clusters.length, 2)
  assert.equal(clusters[0].feedbackCount, 2)
  assert.equal(clusters[0].totalMrrCents, 240_000)
  assert.ok(
    computeImpactScore({ feedbackCount: 2, voteCount: 7, totalMrrCents: 240_000, priority: 'high' }) >
      computeImpactScore({ feedbackCount: 1, voteCount: 1, totalMrrCents: 2_000, priority: 'low' }),
  )

  const packet = buildAgentFixPacket({
    projectName: 'Acme Cloud',
    items: [
      makeItem({
        message: 'Billing invoice exporting crashes on large tables',
        customer_company: 'MegaCorp',
        customer_mrr_cents: 150_000,
      }),
    ],
  })
  assert.match(packet.markdownSpec, /Acme Cloud/)
  assert.match(packet.markdownSpec, /MegaCorp/)
  assert.match(packet.markdownSpec, /mark_shipped_and_notify/)
})

test('extractMobileContext, extractCustomFields, and buildAgentFixPacket surface mobile & custom field telemetry', () => {
  const mobile = extractMobileContext({
    mobile: {
      platform: 'iOS',
      device: 'iPhone 16 Pro',
      os_version: '18.2',
      app_version: '2.4.0',
      build_number: '412',
      screen: 'CheckoutScreen',
      locale: 'en_US',
    },
  })
  assert.deepEqual(mobile, {
    platform: 'ios',
    device: 'iPhone 16 Pro',
    os_version: '18.2',
    app_version: '2.4.0',
    build_number: '412',
    screen: 'CheckoutScreen',
    locale: 'en_US',
  })
  assert.equal(extractMobileContext({}), null)
  assert.equal(extractMobileContext({ mobile: [] }), null)

  const customFields = extractCustomFields({
    custom_fields: {
      order_id: 'ORD-9921',
      blocking_release: true,
      empty_val: '   ',
      repro_area: 'Apple Pay Sheet',
    },
  })
  assert.deepEqual(customFields, {
    order_id: 'ORD-9921',
    blocking_release: true,
    repro_area: 'Apple Pay Sheet',
  })
  assert.equal(formatCustomFieldLabel('blocking_release'), 'Blocking release')
  assert.equal(formatCustomFieldLabel('feature-area'), 'Feature area')
  assert.equal(extractCustomFields(null), null)

  const item: Feedback = {
    id: '11111111-2222-4333-8444-555555555555',
    project_id: '00000000-0000-0000-0000-000000000001',
    message: 'Apple Pay cancel freezes checkout screen',
    email: 'ios@acme.example',
    url: null,
    user_agent: 'AcmeApp/2.4.0 (iOS 18.2)',
    type: 'bug',
    rating: 2,
    priority: 'critical',
    status: 'new',
    tags: ['mobile', 'checkout'],
    screenshot_url: null,
    screenshot_path: null,
    attachments: null,
    metadata: {
      channel: 'mobile',
      mobile: {
        platform: 'ios',
        device: 'iPhone 16 Pro',
        os_version: '18.2',
        app_version: '2.4.0',
        build_number: '412',
        screen: 'CheckoutScreen',
      },
      custom_fields: {
        order_id: 'ORD-9921',
        blocking_release: true,
      },
    },
    is_archived: false,
    is_public: false,
    vote_count: 3,
    agent_name: null,
    agent_session_id: null,
    structured_data: null,
    telemetry: null,
    customer_mrr_cents: 49_900,
    customer_plan: 'pro',
    customer_company: 'Northstar Mobile',
    resolved_at: null,
    read_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  const packet = buildAgentFixPacket({ projectName: 'Acme iOS', items: [item, item] })
  assert.equal(packet.mobileContexts.length, 1, 'duplicate mobile contexts should be deduplicated')
  assert.equal(packet.mobileContexts[0].device, 'iPhone 16 Pro')
  assert.equal(packet.customFieldResponses.length, 2)
  assert.match(packet.markdownSpec, /## Mobile Device & App Context/)
  assert.match(packet.markdownSpec, /IOS · iPhone 16 Pro · OS 18\.2 · App v2\.4\.0 \(412\) · Screen: CheckoutScreen/)
  assert.match(packet.markdownSpec, /## Custom Field Responses/)
  assert.match(packet.markdownSpec, /\*\*Order id:\*\* ORD-9921/)
  assert.match(packet.markdownSpec, /\*\*Blocking release:\*\* Yes/)
})

test('Remote MCP exposes list_form_templates and configure_feedback_form with strict scopes', () => {
  assert.ok(MCP_TOOLS.length >= 23, `Expected >= 23 tools, got ${MCP_TOOLS.length}`)
  const listTemplates = MCP_TOOLS.find((t) => t.name === 'list_form_templates')
  const configureForm = MCP_TOOLS.find((t) => t.name === 'configure_feedback_form')
  assert.ok(listTemplates, 'Missing list_form_templates tool')
  assert.ok(configureForm, 'Missing configure_feedback_form tool')
  assert.ok(FORM_TEMPLATES.length >= 12, 'Expected at least 12 curated form templates')
  assert.equal(WIDGET_BUTTON_STYLES.length, 7, 'Expected 7 trigger button styles')
  assert.ok(
    WIDGET_HEADER_ART_OPTIONS.every((o) => o.id !== ('mascot' as string)),
    'Form header artwork should not include the feedbacks.dev mascot',
  )
  assert.ok(
    FORM_TEMPLATES.every((t) => t.config.headerArt !== ('mascot' as string)),
    'No curated form template should default to mascot header art',
  )
  assert.equal(
    sanitizeSavedWidgetConfig({ headerArt: 'mascot' as unknown as 'none' }).headerArt,
    'none',
    'Legacy mascot headerArt values must normalize cleanly to none',
  )
  assert.equal(
    sanitizeSavedWidgetConfig({ buttonStyle: 'edge-tab' }).buttonStyle,
    'edge-tab',
    'buttonStyle must persist through config sanitization',
  )

  const bootstrapSource = read('../../src/app/api/widget/bootstrap/route.ts')
  assert.match(bootstrapSource, /showPoweredBy:\s*!billing\.entitlements\.customBranding/)

  const analyticsScopes = API_KEY_PRESETS.find((p) => p.id === 'analytics')!.scopes
  const analyticsNames = getAuthorizedTools(analyticsScopes).map((t) => t.name)
  assert.ok(!analyticsNames.includes('configure_feedback_form'), 'Read-only analytics preset must not mutate form config')

  const implSource = read('../../src/lib/remote-mcp.ts')
  assert.match(implSource, /case 'list_form_templates':/)
  assert.match(implSource, /case 'configure_feedback_form':/)
})

test('Per-project closed-loop GitHub and Linear webhooks verify project-scoped HMAC secrets and isolate projects', () => {
  const githubProjectRoute = read('../../src/app/api/webhooks/github/[projectId]/route.ts')
  const linearProjectRoute = read('../../src/app/api/webhooks/linear/[projectId]/route.ts')

  for (const [name, src, header, verifyFn] of [
    ['github/[projectId]', githubProjectRoute, 'x-hub-signature-256', 'verifyGitHubWebhookSignature'],
    ['linear/[projectId]', linearProjectRoute, 'linear-signature', 'verifyLinearWebhookSignature'],
  ] as const) {
    assert.match(src, /UUID_RE\.test\(projectId\)/, `${name} must validate projectId UUID`)
    assert.match(src, /loadClosedLoopWebhookSecret\(admin,\s*projectId/, `${name} must load encrypted per-project secret`)
    assert.match(src, /status:\s*404/, `${name} must fail closed with 404 when secret is absent`)
    assert.match(src, /readRequestBodyWithLimit/, `${name} must use bounded body reader`)
    assert.match(src, new RegExp(header), `${name} must read ${header}`)
    assert.match(src, new RegExp(verifyFn), `${name} must verify HMAC signature`)
    assert.match(src, /status:\s*401/, `${name} must reject invalid HMAC signatures with 401`)
    assert.match(src, /\.filter\(\(sig\)\s*=>\s*sig\.project_id === projectId\)/, `${name} must isolate matched signals to projectId`)
    assert.match(src, /closeFeedbackLoop/, `${name} must run closeFeedbackLoop on matched signals`)
  }
  assert.match(githubProjectRoute, /eventName\?\.toLowerCase\(\) === 'ping'/, 'GitHub per-project webhook should handle ping events')
})
