import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  buildDiscordBody,
  buildGitHubIssuePayload,
  buildSlackBody,
  escapeSlackMrkdwn,
  parseGitHubRepoSlug,
} from '../../src/lib/webhook-formatters.ts'

const repoRoot = path.resolve(import.meta.dirname, '../../../..')

function readRepo(relPath: string): string {
  return readFileSync(path.join(repoRoot, relPath), 'utf8')
}

test('Flight-Recorder safely handles non-Element click targets and excludes data-feedbacks-capture-exclude surfaces', () => {
  const fr = readRepo('packages/widget/src/flight-recorder.ts')
  assert.match(fr, /\(e\.target as Element \| null\)\?\.closest \? \(e\.target as Element\) : \(e\.target as Node \| null\)\?\.parentElement/)
  assert.match(fr, /t\.closest\('\[data-feedbacks-capture-exclude\]'\)/)
})

test('ProductUpdatesController.openUpdates prefers first unseen update and guards optional path/highlight arrays', () => {
  const pu = readRepo('packages/widget/src/product-updates.ts')
  assert.match(pu, /inc = s\.includePaths \|\| \[\], exc = s\.excludePaths \|\| \[\]/)
  assert.match(pu, /res\.updates\.find\(\(i\) => !seen\[i\.id\]\) \|\| res\.updates\[0\]/)
  assert.match(pu, /if \(u\.highlights\?\.length\)/)
})

test('FeedbacksWidget preserves host body overflow, guards unmounted destroy, checks modal identity on 4s auto-close, supports WebP, and awaits in-flight captcha scripts', () => {
  const widget = readRepo('packages/widget/src/widget.ts')
  assert.match(widget, /this\._fb_bo = doc\.body\.style\.overflow;\s*doc\.body\.style\.overflow = 'hidden'/)
  assert.match(widget, /if \(this\._fb_bo !== null\) \{ doc\.body\.style\.overflow = this\._fb_bo; this\._fb_bo = null; \}/)
  assert.match(widget, /if \(this\._fb_mt && \(this\._fb_mt = false,/)
  assert.match(widget, /if \(this\._fb_io && this\._fb_ov === ov\) this\.close\(\)/)
  assert.match(widget, /accept="image\/png,image\/jpeg,image\/webp"/)
  assert.match(widget, /\/\^image\\\/\(png\|jpeg\|webp\)\$\/\.test\(file\.type\)/)
  assert.match(widget, /let s = doc\.querySelector<HTMLScriptElement>\(`script\[src="\$\{src\}"\]`\)/)
})

test('Screenshot PII annotator traps Tab focus, stops Escape from closing parent feedback modal, ignores Shift+Cmd+Z, and scales HiDPI mosaic blur', () => {
  const annotator = readRepo('packages/widget/src/capture-annotator.ts')
  assert.match(annotator, /Math\.max\(12, Math\.round\(Math\.max\(base\.width, base\.height\) \/ 110\)\)/)
  assert.match(annotator, /overlay\.setAttribute\('role', 'dialog'\)/)
  assert.match(annotator, /overlay\.setAttribute\('aria-modal', 'true'\)/)
  assert.match(annotator, /toolButtons\[k\]\.setAttribute\('aria-pressed', String\(active\)\)/)
  assert.match(annotator, /ev\.stopImmediatePropagation\(\)/)
  assert.match(annotator, /!ev\.shiftKey && ev\.key\.toLowerCase\(\) === 'z'/)
})

test('Webhook formatters escape Slack mrkdwn entities, enforce Slack 3000-char & Discord 4096/1024-char limits, and harden GitHub Issue repo slugs', () => {
  assert.equal(escapeSlackMrkdwn('TypeError: Array<string> & <script>'), 'TypeError: Array&lt;string&gt; &amp; &lt;script&gt;')

  const hugeMessage = '<script>alert(1)&foo=bar</script> ' + 'x'.repeat(5000)
  const slackSingle = buildSlackBody({
    version: '2026-06-22',
    event: 'feedback.new',
    project: { id: 'p1', name: 'Acme <Prod> & Co' },
    feedback: { type: 'bug', message: hugeMessage, email: 'a&b@acme.com', rating: 5 },
    timestamp: '2027-01-02T00:00:00.000Z',
  })
  const firstSectionText = (slackSingle.blocks[0] as { text: { text: string } }).text.text
  assert.ok(firstSectionText.length <= 2900, `Slack section length ${firstSectionText.length} must stay under 3000`)
  assert.doesNotMatch(firstSectionText, /<script>/)
  assert.match(firstSectionText, /&lt;script&gt;/)

  const discordDigest = buildDiscordBody({
    version: '2026-06-22',
    event: 'feedback.digest',
    project: { id: 'p1', name: 'Acme' },
    feedbacks: Array.from({ length: 8 }, (_, idx) => ({
      type: 'bug',
      message: `Item ${idx}: ${'y'.repeat(1200)}`,
    })),
    window: { start: '2027-01-01T00:00:00Z', end: '2027-01-02T00:00:00Z' },
    count: 8,
    timestamp: '2027-01-02T00:00:00.000Z',
  })
  assert.ok(discordDigest.embeds[0].description.length <= 3900)

  const discordLongUrl = buildDiscordBody({
    version: '2026-06-22',
    event: 'feedback.new',
    project: { id: 'p1', name: 'Acme' },
    feedback: { type: 'bug', message: 'Crash', url: `https://acme.com/${'a'.repeat(1600)}` },
    timestamp: '2027-01-02T00:00:00.000Z',
  })
  assert.ok(discordLongUrl.embeds[0].fields[0].value.length <= 1000)

  assert.deepEqual(parseGitHubRepoSlug('WarriorSushi/Feedbacks.dev'), {
    owner: 'WarriorSushi',
    repo: 'Feedbacks.dev',
  })
  assert.throws(() => parseGitHubRepoSlug('../evil/path'), /Invalid GitHub repository format/)
  assert.throws(() => parseGitHubRepoSlug('only-owner'), /Invalid GitHub repository format/)

  const ghIssue = buildGitHubIssuePayload(
    {
      version: '2026-06-22',
      event: 'feedback.new',
      project: { id: 'p1', name: 'Acme' },
      feedback: { type: 'bug', message: 'Line 1\nLine 2\n' + 'z'.repeat(70_000) },
      timestamp: '2027-01-02T00:00:00.000Z',
    },
    'triage, bug',
  )
  assert.doesNotMatch(ghIssue.title, /[\r\n]/)
  assert.ok(ghIssue.body.length <= 60_000)
  assert.deepEqual(ghIssue.labels, ['triage', 'bug'])
})

test('Public Board submissions fan out to webhooks/MRR/signals and /p/[slug] filters expired updates, syncs pagination state, and blocks frozen boards', () => {
  const boardSubmit = readRepo('packages/dashboard/src/app/api/boards/[slug]/submit/route.ts')
  assert.match(boardSubmit, /enqueueWebhookJobs\(/)
  assert.match(boardSubmit, /findBestMatchingSignal\(/)
  assert.match(boardSubmit, /enrichFeedbackMrrFromProviders\(/)
  assert.match(boardSubmit, /syncEndUserRecord\(/)

  const boardPage = readRepo('packages/dashboard/src/app/p/[slug]/page.tsx')
  assert.match(boardPage, /expires_at\.is\.null,expires_at\.gt\.\$\{nowIso\}/)
  assert.match(boardPage, /sanitizeProductUpdateCta/)
  assert.match(boardPage, /projectInfo\?\.plan_frozen_at && !accessState\.isOwner/)

  const boardApi = readRepo('packages/dashboard/src/app/api/boards/[slug]/route.ts')
  assert.match(boardApi, /canCustomBrand \? safeCustomCss\(board\.custom_css\) : null/)
  assert.match(boardApi, /projectInfo\?\.plan_frozen_at && !access\.isOwner/)

  const publicBoardClient = readRepo('packages/dashboard/src/app/p/[slug]/public-board.tsx')
  assert.match(publicBoardClient, /setFeedback\(initialFeedback\)/)
  assert.match(publicBoardClient, /setComments\(initialComments\)/)
  assert.match(publicBoardClient, /setLocalTotalFeedback\(\(count\) => count \+ 1\)/)

  const webhooksRoute = readRepo('packages/dashboard/src/app/api/projects/[id]/webhooks/route.ts')
  assert.match(webhooksRoute, /!hasE2EBypass\(request\) && project\.plan_frozen_at/)
})
