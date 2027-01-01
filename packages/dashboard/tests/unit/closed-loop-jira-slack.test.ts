import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import test from 'node:test'
import {
  parseJiraClosedIssue,
  parseSlackSlashCommand,
  verifyJiraWebhookSecret,
  verifySlackSignature,
} from '../../src/lib/closed-loop-webhooks.ts'

test('parseJiraClosedIssue detects Done status category and builds browse URL', () => {
  const issue = parseJiraClosedIssue({
    issue: {
      key: 'ENG-108',
      self: 'https://acme.atlassian.net/rest/api/2/issue/10001',
      fields: {
        summary: 'Fix CSV timeout',
        status: { name: 'Done', statusCategory: { key: 'done' } },
      },
    },
  })
  assert.equal(issue?.provider, 'jira')
  assert.equal(issue?.issueId, 'ENG-108')
  assert.equal(issue?.issueUrl, 'https://acme.atlassian.net/browse/ENG-108')
})

test('verifyJiraWebhookSecret accepts shared secret or HMAC signature', () => {
  const secret = 'fb_whsec_test_1234567890'
  const body = '{"hello":"world"}'
  assert.equal(verifyJiraWebhookSecret(body, { sharedSecret: secret }, secret), true)
  assert.equal(verifyJiraWebhookSecret(body, { sharedSecret: 'wrong' }, secret), false)

  const hmac = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`
  assert.equal(verifyJiraWebhookSecret(body, { signature: hmac }, secret), true)
})

test('verifySlackSignature enforces HMAC and 5-minute replay window', () => {
  const secret = 'slack_signing_secret_123456'
  const body = 'text=Export+bug&user_name=alex&channel_name=support'
  const now = 1_700_000_000
  const sig = `v0=${createHmac('sha256', secret).update(`v0:${now}:${body}`).digest('hex')}`

  assert.equal(verifySlackSignature(body, String(now), sig, secret, now + 60), true)
  assert.equal(verifySlackSignature(body, String(now), sig, secret, now + 600), false)
  assert.equal(verifySlackSignature(body, String(now), 'v0=bad', secret, now), false)

  const cmd = parseSlackSlashCommand(body)
  assert.equal(cmd?.text, 'Export bug')
  assert.equal(cmd?.userName, 'alex')
  assert.equal(cmd?.channelName, 'support')
})
