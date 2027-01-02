import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  buildDomainDnsInstructions,
  normalizeCustomDomain,
} from '../../src/lib/custom-domains.ts'
import { isAppSurfacePath, isCustomDomainHost, isProtectedAppPath } from '../../src/lib/domain-routing.ts'

const dashboardRoot = path.resolve(import.meta.dirname, '../..')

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

test('buildDomainDnsInstructions produces CNAME and TXT records and ownership requires TXT proof', () => {
  const dns = buildDomainDnsInstructions('feedback.acme.com', 'fbv_abc123')
  assert.equal(dns.cname.type, 'CNAME')
  assert.equal(dns.txt.host, '_feedbacks-verify.feedback.acme.com')
  assert.equal(dns.txt.value, 'feedbacks-verify=fbv_abc123')

  const customDomainSrc = readFileSync(path.join(dashboardRoot, 'src/lib/custom-domains.ts'), 'utf8')
  assert.doesNotMatch(customDomainSrc, /matchedBy:\s*'cname'/)
})

test('domain routing places /mcp-oauth and /report on app host without auth redirect loops and blocks IP/Docker custom hosts', () => {
  assert.equal(isAppSurfacePath('/mcp-oauth/authorize'), true)
  assert.equal(isProtectedAppPath('/mcp-oauth/authorize'), false)
  assert.equal(isAppSurfacePath('/report/c_abc123'), true)
  assert.equal(isProtectedAppPath('/report/c_abc123'), false)
  assert.equal(isCustomDomainHost('127.0.0.1:3100'), false)
  assert.equal(isCustomDomainHost('10.0.0.5:3100'), false)
  assert.equal(isCustomDomainHost('feedbacks-web:3100'), false)
})
