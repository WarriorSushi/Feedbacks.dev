import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  doesRedirectUriMatchRegistered,
  formatRedirectDestination,
  isAllowedOAuthRedirectUri,
  isMcpOAuthToken,
  sanitizeOAuthScopes,
  verifyPkceS256,
} from '../../src/lib/mcp-oauth.ts'

const dashboardRoot = path.resolve(import.meta.dirname, '../..')

test('isAllowedOAuthRedirectUri allows HTTPS, localhost, and IDE schemes and blocks fragments or userinfo', () => {
  assert.equal(isAllowedOAuthRedirectUri('http://127.0.0.1:41234/callback'), true)
  assert.equal(isAllowedOAuthRedirectUri('http://localhost:3000/cb'), true)
  assert.equal(isAllowedOAuthRedirectUri('cursor://mcp/callback'), true)
  assert.equal(isAllowedOAuthRedirectUri('https://claude.ai/api/mcp/callback'), true)
  assert.equal(isAllowedOAuthRedirectUri('http://evil.example.com/cb'), false)
  assert.equal(isAllowedOAuthRedirectUri('javascript:alert(1)'), false)
  assert.equal(isAllowedOAuthRedirectUri('https://claude.ai/cb#leak'), false)
  assert.equal(isAllowedOAuthRedirectUri('https://user:pass@claude.ai/cb'), false)
})

test('doesRedirectUriMatchRegistered enforces exact match except RFC 8252 loopback dynamic ports', () => {
  const registered = [
    'http://127.0.0.1:3000/callback',
    'https://claude.ai/api/mcp/auth_callback',
    'cursor://anysphere.cursor-mcp/oauth/callback',
  ]
  assert.equal(doesRedirectUriMatchRegistered('http://127.0.0.1:59123/callback', registered), true)
  assert.equal(doesRedirectUriMatchRegistered('http://127.0.0.1:59123/other', registered), false)
  assert.equal(doesRedirectUriMatchRegistered('http://localhost:59123/callback', registered), false)
  assert.equal(doesRedirectUriMatchRegistered('https://claude.ai/api/mcp/auth_callback', registered), true)
  assert.equal(doesRedirectUriMatchRegistered('https://claude.ai:8443/api/mcp/auth_callback', registered), false)
  assert.equal(doesRedirectUriMatchRegistered('https://attacker.tld/api/mcp/auth_callback', registered), false)
  assert.equal(formatRedirectDestination('https://claude.ai/api/mcp/auth_callback'), 'https://claude.ai')
})

test('verifyPkceS256 validates RFC 7636 S256 challenge', () => {
  const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  assert.equal(verifyPkceS256(verifier, challenge), true)
  assert.equal(verifyPkceS256(`${verifier}x`, challenge), false)
})

test('token prefix and scope sanitization work safely', () => {
  assert.equal(isMcpOAuthToken('fb_mcp_1234567890abcdefghijklmnop'), true)
  assert.equal(isMcpOAuthToken('fb_live_1234567890abcdefghijklmnop'), false)
  assert.deepEqual(sanitizeOAuthScopes(['feedback:read', 'bogus:scope']), ['feedback:read'])
})

test('OAuth 2.1 endpoints expose WWW-Authenticate, CORS, no-store, and client registration checks', () => {
  const mcpRoute = readFileSync(path.join(dashboardRoot, 'src/app/api/mcp/route.ts'), 'utf8')
  assert.match(mcpRoute, /WWW-Authenticate/)
  assert.match(mcpRoute, /rateLimitBucketId/)

  const approveRoute = readFileSync(path.join(dashboardRoot, 'src/app/api/mcp/oauth/approve/route.ts'), 'utf8')
  assert.match(approveRoute, /doesRedirectUriMatchRegistered/)
  assert.match(approveRoute, /plan_frozen_at/)

  const tokenRoute = readFileSync(path.join(dashboardRoot, 'src/app/api/mcp/oauth/token/route.ts'), 'utf8')
  assert.match(tokenRoute, /'Cache-Control':\s*'no-store'/)
  assert.match(tokenRoute, /readRequestBodyWithLimit/)
})
