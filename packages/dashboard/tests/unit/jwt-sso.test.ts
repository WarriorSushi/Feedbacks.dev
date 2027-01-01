import assert from 'node:assert/strict'
import test from 'node:test'
import {
  hashBoardPassword,
  isEmailDomainAllowed,
  signBoardCookiePayload,
  signHs256Jwt,
  verifyBoardCookiePayload,
  verifyBoardPassword,
  verifyHs256Jwt,
} from '../../src/lib/jwt-sso.ts'

test('HS256 JWT signs and verifies identity with MRR conversion', () => {
  const secret = 'fb_sso_test_secret_1234567890abcdef'
  const token = signHs256Jwt(
    { sub: 'usr_1', email: 'Jane@Acme.io', name: 'Jane', company: 'Acme', plan: 'pro', mrr: 240 },
    secret,
    600,
  )
  const verified = verifyHs256Jwt(token, secret)
  assert.equal(verified.ok, true)
  if (verified.ok) {
    assert.equal(verified.identity.externalId, 'usr_1')
    assert.equal(verified.identity.email, 'jane@acme.io')
    assert.equal(verified.identity.company, 'Acme')
    assert.equal(verified.identity.mrrCents, 24000)
  }
})

test('HS256 JWT rejects tampered signatures and expired tokens', () => {
  const secret = 'fb_sso_test_secret_1234567890abcdef'
  const token = signHs256Jwt({ email: 'a@b.com', mrr: 10 }, secret, -120)
  const expired = verifyHs256Jwt(token, secret)
  assert.equal(expired.ok, false)

  const valid = signHs256Jwt({ email: 'a@b.com', mrr: 10 }, secret, 600)
  const parts = valid.split('.')
  parts[2] = parts[2].slice(0, -1) + (parts[2].endsWith('a') ? 'b' : 'a')
  const tampered = verifyHs256Jwt(parts.join('.'), secret)
  assert.equal(tampered.ok, false)
})

test('Board password hashing and verification work with scrypt', () => {
  const hash = hashBoardPassword('super-secret-pass')
  assert.ok(hash.startsWith('scrypt:'))
  assert.equal(verifyBoardPassword('super-secret-pass', hash), true)
  assert.equal(verifyBoardPassword('wrong-pass', hash), false)
})

test('Email domain allowlist and board cookies verify safely', () => {
  assert.equal(isEmailDomainAllowed('alex@acme.com', ['acme.com', 'partner.io']), true)
  assert.equal(isEmailDomainAllowed('alex@evil.com', ['acme.com']), false)

  const cookie = signBoardCookiePayload({ slug: 'acme', mode: 'password' }, 300)
  const decoded = verifyBoardCookiePayload<{ slug: string }>(cookie)
  assert.equal(decoded?.slug, 'acme')
  assert.equal(verifyBoardCookiePayload(`${cookie}x`), null)
})
