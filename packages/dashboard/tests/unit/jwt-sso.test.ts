import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import test from 'node:test'
import {
  boardPasswordFingerprint,
  boardSsoCookieName,
  createDomainUnlockChallenge,
  hashBoardPassword,
  isEmailDomainAllowed,
  resolveSharedCookieDomain,
  signBoardCookiePayload,
  signHs256Jwt,
  verifyBoardCookiePayload,
  verifyBoardPassword,
  verifyDomainUnlockChallenge,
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

test('HS256 JWT rejects tampered signatures, expired tokens, missing exp, and 30-day exp', () => {
  const secret = 'fb_sso_test_secret_1234567890abcdef'
  const token = signHs256Jwt({ email: 'a@b.com', mrr: 10 }, secret, -120)
  const expired = verifyHs256Jwt(token, secret)
  assert.equal(expired.ok, false)

  const tooLong = signHs256Jwt({ email: 'a@b.com', mrr: 10 }, secret, 30 * 24 * 3600)
  assert.equal(verifyHs256Jwt(tooLong, secret).ok, false)

  // Manually craft a JWT without exp claim
  const h = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const p = Buffer.from(JSON.stringify({ email: 'a@b.com', mrr: 50 })).toString('base64url')
  const s = createHmac('sha256', secret).update(`${h}.${p}`).digest('base64url')
  assert.equal(verifyHs256Jwt(`${h}.${p}.${s}`, secret).ok, false)

  const valid = signHs256Jwt({ email: 'a@b.com', mrr: 10 }, secret, 600)
  const parts = valid.split('.')
  parts[2] = parts[2].slice(0, -1) + (parts[2].endsWith('a') ? 'b' : 'a')
  const tampered = verifyHs256Jwt(parts.join('.'), secret)
  assert.equal(tampered.ok, false)
})

test('Board password hashing, fingerprinting, and shared subdomain cookie domain resolution work safely', () => {
  const hash = hashBoardPassword('super-secret-pass')
  const hash2 = hashBoardPassword('rotated-secret-pass')
  assert.ok(hash.startsWith('scrypt:'))
  assert.equal(verifyBoardPassword('super-secret-pass', hash), true)
  assert.equal(verifyBoardPassword('wrong-pass', hash), false)
  assert.notEqual(boardPasswordFingerprint(hash), boardPasswordFingerprint(hash2))

  assert.equal(resolveSharedCookieDomain('app.feedbacks.dev'), '.feedbacks.dev')
  assert.equal(resolveSharedCookieDomain('www.feedbacks.dev'), '.feedbacks.dev')
  assert.equal(resolveSharedCookieDomain('localhost:3000'), undefined)

  // Long slugs sharing a 40-char prefix still get distinct cookie names
  const prefix = 'a'.repeat(42)
  assert.notEqual(boardSsoCookieName(`${prefix}-one`), boardSsoCookieName(`${prefix}-two`))
})

test('Email domain allowlist, slug-bound board cookies, and 6-digit OTP challenge verify safely', () => {
  assert.equal(isEmailDomainAllowed('alex@acme.com', ['acme.com', 'partner.io']), true)
  assert.equal(isEmailDomainAllowed('alex@evil.com', ['acme.com']), false)

  const cookie = signBoardCookiePayload({ slug: 'acme', mode: 'password' }, 300)
  const decoded = verifyBoardCookiePayload<{ slug: string }>(cookie, 'acme')
  assert.equal(decoded?.slug, 'acme')
  assert.equal(verifyBoardCookiePayload<{ slug: string }>(cookie, 'other-board'), null)
  assert.equal(verifyBoardCookiePayload(`${cookie}x`), null)

  const otp = createDomainUnlockChallenge('acme', 'alex@acme.com', 300)
  assert.match(otp.code, /^\d{6}$/)
  assert.equal(verifyDomainUnlockChallenge('acme', 'alex@acme.com', otp.code, otp.challengeToken), true)
  assert.equal(verifyDomainUnlockChallenge('acme', 'other@acme.com', otp.code, otp.challengeToken), false)
  assert.equal(verifyDomainUnlockChallenge('other-slug', 'alex@acme.com', otp.code, otp.challengeToken), false)
  assert.equal(verifyDomainUnlockChallenge('acme', 'alex@acme.com', '000000', otp.challengeToken) && otp.code !== '000000', false)
})
