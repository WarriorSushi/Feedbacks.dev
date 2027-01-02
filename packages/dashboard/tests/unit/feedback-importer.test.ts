import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  parseCsvRows,
  parseImportPayload,
  sanitizeExternalHttpUrl,
} from '../../src/lib/feedback-importer.ts'
import {
  buildCaptureLinkMediaRow,
  sanitizeCapturePageUrl,
} from '../../src/lib/capture-links.ts'

const dashboardRoot = path.resolve(import.meta.dirname, '../..')

test('parseCsvRows handles quoted commas and escaped quotes', () => {
  const rows = parseCsvRows('title,description,votes\n"Fix, export","Say ""hi""",12\n')
  assert.equal(rows.length, 2)
  assert.equal(rows[1][0], 'Fix, export')
  assert.equal(rows[1][1], 'Say "hi"')
  assert.equal(rows[1][2], '12')
})

test('parseImportPayload parses Canny JSON and deduplicates', () => {
  const json = JSON.stringify([
    { title: 'Dark Mode', details: 'Add dark mode', status: 'planned', score: 42, author: { email: 'u@acme.com' } },
    { title: 'Dark Mode', details: 'Add dark mode', status: 'planned', score: 42, author: { email: 'u@acme.com' } },
    { title: 'CSV Crash', details: 'Breaks on 10k rows', status: 'open', score: 8, board: { name: 'Bug Reports' } },
  ])
  const result = parseImportPayload('canny', json)
  assert.equal(result.items.length, 2)
  assert.equal(result.skipped, 1)
  assert.equal(result.items[0].status, 'planned')
  assert.equal(result.items[0].votes, 42)
  assert.equal(result.items[1].type, 'bug')
})

test('parseImportPayload parses Featurebase CSV and GitHub Issues JSON', () => {
  const csv = 'title,description,status,upvotes,type,email\nSSO Login,Need SAML SSO,In Progress,19,idea,ceo@acme.io'
  const fb = parseImportPayload('featurebase', csv)
  assert.equal(fb.items.length, 1)
  assert.equal(fb.items[0].status, 'planned')
  assert.equal(fb.items[0].votes, 19)

  const gh = JSON.stringify([
    {
      title: 'Export returns 504',
      body: 'Times out on large sets',
      state: 'closed',
      html_url: 'https://github.com/acme/app/issues/42',
      labels: [{ name: 'bug' }],
      reactions: { '+1': 11 },
    },
  ])
  const parsedGh = parseImportPayload('github', gh)
  assert.equal(parsedGh.items.length, 1)
  assert.equal(parsedGh.items[0].type, 'bug')
  assert.equal(parsedGh.items[0].status, 'closed')
  assert.equal(parsedGh.items[0].votes, 11)
})

test('sanitizeExternalHttpUrl strips javascript and data URLs across all import formats', () => {
  assert.equal(sanitizeExternalHttpUrl('javascript:alert(1)'), null)
  assert.equal(sanitizeExternalHttpUrl('data:text/html,<script>alert(1)</script>'), null)
  assert.equal(sanitizeExternalHttpUrl('https://github.com/acme/app/issues/99'), 'https://github.com/acme/app/issues/99')

  const maliciousGh = JSON.stringify([
    { title: 'XSS issue', body: 'Payload test', state: 'open', html_url: 'javascript:alert(document.cookie)' },
  ])
  const parsedGh = parseImportPayload('github', maliciousGh)
  assert.equal(parsedGh.items[0].externalUrl, null)

  const maliciousCsv = 'title,description,url\nXSS row,Details,javascript:alert(1)'
  const parsedCsv = parseImportPayload('csv', maliciousCsv)
  assert.equal(parsedCsv.items[0].externalUrl, null)
})

test('sanitizeCapturePageUrl normalizes bare domains and rejects non-http schemes', () => {
  assert.deepEqual(sanitizeCapturePageUrl(''), { ok: true, url: null })
  assert.deepEqual(sanitizeCapturePageUrl(undefined), { ok: true, url: null })
  assert.deepEqual(sanitizeCapturePageUrl('app.acme.com/billing'), {
    ok: true,
    url: 'https://app.acme.com/billing',
  })
  assert.deepEqual(sanitizeCapturePageUrl('http://localhost:3000/checkout'), {
    ok: true,
    url: 'http://localhost:3000/checkout',
  })
  assert.equal(sanitizeCapturePageUrl('javascript:alert(1)').ok, false)
  assert.equal(sanitizeCapturePageUrl('data:text/html,hi').ok, false)
})

test('buildCaptureLinkMediaRow matches insert_feedback_with_quota feedback_media schema', () => {
  const row = buildCaptureLinkMediaRow({
    mediaId: '00000000-0000-4000-8000-000000000001',
    feedbackId: '00000000-0000-4000-8000-000000000002',
    projectId: '00000000-0000-4000-8000-000000000003',
    storagePath: 'proj/fb.webp',
    safeFilename: 'capture-link-screenshot.webp',
    mimeType: 'image/webp',
    sizeBytes: 12040,
    sha256: 'abc123',
    scannedAt: '2027-01-02T00:00:00.000Z',
  })
  assert.equal(row.bucket, 'feedback_screenshots')
  assert.equal(row.original_filename, 'capture-link-screenshot')
  assert.equal(row.safe_filename, 'capture-link-screenshot.webp')
  assert.equal(row.size_bytes, 12040)
  assert.equal(row.sha256, 'abc123')
  assert.equal(row.scan_status, 'clean')
  assert.equal('storage_bucket' in row, false)
})

test('analytics, bulk MCP triage, and importer route obey public.feedback schema invariants', () => {
  const analyticsSource = readFileSync(path.join(dashboardRoot, 'src/lib/project-analytics.ts'), 'utf8')
  assert.doesNotMatch(analyticsSource, /\bis_read\b/)
  assert.match(analyticsSource, /\bread_at\b/)

  const mcpControlSource = readFileSync(path.join(dashboardRoot, 'src/lib/remote-mcp-control-handlers.ts'), 'utf8')
  assert.doesNotMatch(mcpControlSource, /updates\.is_read/)
  assert.match(mcpControlSource, /updates\.read_at\s*=/)

  const importRouteSource = readFileSync(path.join(dashboardRoot, 'src/app/api/projects/[id]/import/route.ts'), 'utf8')
  assert.doesNotMatch(importRouteSource, /\bsource:\s*'api'/)
  assert.match(importRouteSource, /user_agent:\s*'feedbacks-importer\/1\.0'/)
  assert.match(importRouteSource, /incrementFeedbackUsage\(/)
  assert.match(importRouteSource, /plan_frozen_at/)
  assert.match(importRouteSource, /\.update\(\{\s*signal_id:\s*sig\.id\s*\}\)/)
})
