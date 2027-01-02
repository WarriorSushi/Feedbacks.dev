import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { decodeFeedbackCursor, encodeFeedbackCursor } from '../../src/lib/cursor-pagination.ts'
import { sanitizeProductUpdateCta } from '../../../shared/src/product-updates.ts'
import { shouldSuppressEmail } from '../../src/lib/resend-webhooks.ts'
import { readJsonBody } from '../../src/lib/api-request.ts'
import { formatDate } from '../../src/lib/utils.ts'

const dashboardRoot = path.resolve(import.meta.dirname, '../..')

function read(relPath: string): string {
  return readFileSync(path.join(dashboardRoot, relPath), 'utf8')
}

test('unsubscribe route writes canonical email_suppressions schema and resubscription preserves bounce/complaint locks', () => {
  const unsub = read('src/app/api/unsubscribe/route.ts')
  assert.match(unsub, /provider_event_id:\s*`unsubscribe:\$\{crypto\.randomUUID\(\)\}`/)
  assert.doesNotMatch(unsub, /source_event_type|first_suppressed_at/)
  assert.match(unsub, /if \(upsertError\)/)

  const broadcast = read('src/lib/changelog-broadcast.ts')
  assert.doesNotMatch(broadcast, /from\('email_suppressions'\)\.delete\(\)/)
  assert.match(broadcast, /\.eq\('reason', 'user_unsubscribed'\)/)
  assert.match(broadcast, /skippedReason:\s*'scheduled_for_future'/)
  assert.match(broadcast, /claimQuery\.eq\('updated_at', projectRow\.updated_at\)/)

  assert.equal(shouldSuppressEmail({ reason: 'user_unsubscribed' }, 'optional'), true)
  assert.equal(shouldSuppressEmail({ reason: 'resubscribed' }, 'optional'), false)
  assert.equal(shouldSuppressEmail({ reason: 'email.bounced' }, 'service'), true)
})

test('Private Board viewer access and announcement tenant ownership are enforced across board & similarity endpoints', () => {
  for (const rel of [
    'src/app/api/boards/[slug]/comment/route.ts',
    'src/app/api/boards/[slug]/follow/route.ts',
    'src/app/api/boards/[slug]/watch/route.ts',
    'src/app/api/boards/[slug]/report/route.ts',
    'src/app/api/boards/[slug]/vote/route.ts',
  ]) {
    assert.match(read(rel), /evaluateBoardViewerAccess/, `${rel} must enforce evaluateBoardViewerAccess`)
  }

  const similar = read('src/app/api/widget/similar/route.ts')
  assert.match(similar, /if \(!board\?\.enabled \|\| !isBoardPubliclyAccessible\(board\)\)/)
  assert.match(similar, /isRestrictedBoardAccessMode\(postAccessCfg\.accessMode\)/)

  const boardPut = read('src/app/api/projects/[id]/board/route.ts')
  assert.match(boardPut, /ownedAnnouncementIds\.has\(candidateId\)/)
  assert.match(boardPut, /hidePoweredBy:\s*false/)
})

test('mapProductUpdate strips unsafe javascript: CTAs across primary and secondary ctas[]', () => {
  const service = read('src/lib/product-update-service.ts')
  assert.match(service, /sanitizeProductUpdateCta\(value\.url\)/)
  assert.match(service, /sanitizeProductUpdateCta\(row\.cta_url\)/)
  assert.equal(sanitizeProductUpdateCta('javascript:alert(1)'), undefined)
  assert.equal(sanitizeProductUpdateCta('https://www.feedbacks.dev/docs'), 'https://www.feedbacks.dev/docs')
  assert.equal(sanitizeProductUpdateCta('/docs/quickstart'), '/docs/quickstart')
})

test('decodeFeedbackCursor preserves Postgres microsecond timestamps and readJsonBody forwards CORS headers', async () => {
  const microTs = '2027-01-02T01:23:45.654321+00:00'
  const id = '11111111-2222-4333-8444-555555555555'
  const cursor = encodeFeedbackCursor({ createdAt: microTs, id })
  const decoded = decodeFeedbackCursor(cursor)
  assert.deepEqual(decoded, { createdAt: microTs, id })

  const badReq = new Request('https://app.feedbacks.dev/api/v1/feedback', {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: 'not json',
  })
  const res = await readJsonBody(badReq, { headers: { 'Access-Control-Allow-Origin': '*' } })
  assert.equal(res.ok, false)
  if (!res.ok) {
    assert.equal(res.response.headers.get('Access-Control-Allow-Origin'), '*')
  }
})

test('MCP tools guard frozen projects, filter embargoed scheduled releases, and require board:write for public v1 notes', () => {
  const mcp = read('src/lib/remote-mcp.ts')
  const mcpFb = read('src/lib/remote-mcp-feedback-handlers.ts')
  const mcpSig = read('src/lib/remote-mcp-signals-handlers.ts')
  const mcpCtrl = read('src/lib/remote-mcp-control-handlers.ts')
  const v1Notes = read('src/app/api/v1/feedback/[id]/notes/route.ts')

  assert.match(mcp, /!tool\.annotations\.readOnlyHint && ctx\.project\.plan_frozen_at/)
  assert.match(mcp, /\.lte\('published_at', nowIso\)/)
  assert.match(mcpFb, /if \(!voteErr\)/)
  assert.match(mcpSig, /\.lte\('published_at', nowIso\)/)
  assert.match(mcpCtrl, /sanitizeWidgetOriginRestriction/)
  assert.match(mcpCtrl, /entitlements\.webhookEndpointLimit/)
  assert.match(v1Notes, /Missing board:write scope for public reply/)
})

test('WidgetPreviewSurface uses textContent instead of innerHTML and Updates/Form Studio guard dirty state & CAPTCHA completeness', () => {
  const previewSurface = read('src/app/(dashboard)/projects/[id]/widget-preview-surface.tsx')
  assert.doesNotMatch(previewSurface, /content\.innerHTML\s*=/)
  assert.match(previewSurface, /bodyEl\.textContent = instruction/)

  const updatesTab = read('src/components/product-updates/ProductUpdatesTab.tsx')
  assert.match(updatesTab, /const summary = data\?\.audience \?\? data/)
  assert.match(updatesTab, /summary\.totalSubscribers/)
  assert.match(updatesTab, /data\?\.broadcastScheduled/)
  assert.match(updatesTab, /data\?\.recipientEmail \|\| data\?\.sentTo/)
  assert.match(updatesTab, /onSave=\{async \(\) => Boolean\(await saveDraft\(\)\)\}/)
  assert.match(updatesTab, /expiresAt:\s*form\.expiresAt \? new Date\(form\.expiresAt\)\.toISOString\(\) : null/)

  const customize = read('src/app/(dashboard)/projects/[id]/customize-tab.tsx')
  assert.match(customize, /hasRawInvalidOrPendingDraft/)
  assert.match(customize, /saveCaptchaSecret\(\)/)
  assert.match(customize, /moveCustomField/)
})

test('formatDate renders deterministic UTC timestamps and Commit 10 detail/mobile/palette/tutorial fixes stay intact', () => {
  assert.equal(formatDate('2026-12-31T21:15:00.000Z'), 'Dec 31, 2026, 09:15 PM')

  const fbPage = read('src/app/(dashboard)/feedback/[id]/page.tsx')
  assert.match(fbPage, /initialArchived=\{Boolean\(fb\.is_archived\)\}/)
  assert.match(fbPage, /feedbackMessage=\{fb\.message\}/)

  const fbActions = read('src/app/(dashboard)/feedback/[id]/feedback-actions.tsx')
  assert.match(fbActions, /setPendingChangelogDraft\(\{/)
  assert.match(fbActions, /if \(!user\)/)

  const fbLive = read('src/app/(dashboard)/feedback/[id]/feedback-live-state.tsx')
  assert.match(fbLive, /note\.is_public \? 'Public reply' : 'Internal note'/)

  const earlyAccess = read('src/app/early-access/page.tsx')
  const leadForm = read('src/app/early-access/lead-form.tsx')
  assert.match(earlyAccess, /section className="min-w-0"/)
  assert.match(earlyAccess, /aside className="relative min-w-0/)
  assert.match(leadForm, /v3-os-window max-w-full overflow-hidden/)

  const palette = read('src/components/command-palette.tsx')
  assert.match(palette, /role="combobox"/)
  assert.match(palette, /role="listbox"/)
  assert.match(palette, /scrollIntoView\(\{\s*block:\s*'nearest'\s*\}\)/)
  assert.match(palette, /CURRENT_PROJECT_COOKIE/)
  assert.match(palette, /dl-capture-links/)

  const tutorialsPage = read('src/app/(dashboard)/tutorials/page.tsx')
  const tutorialCenter = read('src/app/(dashboard)/tutorials/tutorial-center.tsx')
  assert.match(tutorialsPage, /getOwnedProjects\(user\.id\)/)
  assert.match(tutorialsPage, /getSelectedProject\(projects,/)
  assert.match(tutorialCenter, /tutorial\.steps\[resumeStepIndex\]\.href/)
})
