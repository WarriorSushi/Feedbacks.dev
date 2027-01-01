import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCsvRows, parseImportPayload } from '../../src/lib/feedback-importer.ts'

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
