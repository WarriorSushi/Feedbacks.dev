import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildDomainDnsInstructions,
  normalizeCustomDomain,
} from '../../src/lib/custom-domains.ts'

test('normalizeCustomDomain accepts valid subdomains and strips protocol/path', () => {
  assert.equal(normalizeCustomDomain('https://Feedback.Acme.com/board'), 'feedback.acme.com')
  assert.equal(normalizeCustomDomain('roadmap.my-app.io'), 'roadmap.my-app.io')
})

test('normalizeCustomDomain rejects reserved, localhost, IP, and wildcard hosts', () => {
  assert.equal(normalizeCustomDomain('feedbacks.dev'), null)
  assert.equal(normalizeCustomDomain('sub.feedbacks.dev'), null)
  assert.equal(normalizeCustomDomain('localhost'), null)
  assert.equal(normalizeCustomDomain('127.0.0.1'), null)
  assert.equal(normalizeCustomDomain('*.acme.com'), null)
  assert.equal(normalizeCustomDomain('not a domain'), null)
})

test('buildDomainDnsInstructions produces CNAME and TXT records', () => {
  const dns = buildDomainDnsInstructions('feedback.acme.com', 'fbv_abc123')
  assert.equal(dns.cname.type, 'CNAME')
  assert.equal(dns.txt.host, '_feedbacks-verify.feedback.acme.com')
  assert.equal(dns.txt.value, 'feedbacks-verify=fbv_abc123')
})
