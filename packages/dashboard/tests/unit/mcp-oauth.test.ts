import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import {
  isAllowedOAuthRedirectUri,
  isMcpOAuthToken,
  sanitizeOAuthScopes,
  verifyPkceS256,
} from '../../src/lib/mcp-oauth.ts'

test('isAllowedOAuthRedirectUri allows HTTPS, localhost, and IDE schemes', () => {
  assert.equal(isAllowedOAuthRedirectUri('http://127.0.0.1:41234/callback'), true)
  assert.equal(isAllowedOAuthRedirectUri('http://localhost:3000/cb'), true)
  assert.equal(isAllowedOAuthRedirectUri('cursor://mcp/callback'), true)
  assert.equal(isAllowedOAuthRedirectUri('https://claude.ai/api/mcp/callback'), true)
  assert.equal(isAllowedOAuthRedirectUri('http://evil.example.com/cb'), false)
  assert.equal(isAllowedOAuthRedirectUri('javascript:alert(1)'), false)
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
