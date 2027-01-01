import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

export interface VerifiedSsoIdentity {
  externalId?: string
  email?: string
  name?: string
  company?: string
  plan?: string
  mrrCents: number
  exp?: number
  iat?: number
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url')
}

function base64UrlDecode(input: string): Buffer {
  return Buffer.from(input, 'base64url')
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

export function signHs256Jwt(
  payload: Record<string, unknown>,
  secret: string,
  expiresInSeconds = 3600,
): string {
  const nowSec = Math.floor(Date.now() / 1000)
  const header = { alg: 'HS256', typ: 'JWT' }
  const claims = {
    iat: nowSec,
    exp: nowSec + expiresInSeconds,
    ...payload,
  }
  const signingInput = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(claims))}`
  const sig = createHmac('sha256', secret).update(signingInput).digest('base64url')
  return `${signingInput}.${sig}`
}

export function verifyHs256Jwt(
  token: string,
  secret: string,
  nowMs: number = Date.now(),
): { ok: true; identity: VerifiedSsoIdentity } | { ok: false; error: string } {
  const parts = token.trim().split('.')
  if (parts.length !== 3) {
    return { ok: false, error: 'Malformed JWT token' }
  }
  const [headerB64, payloadB64, signatureB64] = parts

  let header: { alg?: string; typ?: string }
  try {
    header = JSON.parse(base64UrlDecode(headerB64).toString('utf8')) as { alg?: string; typ?: string }
  } catch {
    return { ok: false, error: 'Invalid JWT header' }
  }
  if (header.alg !== 'HS256') {
    return { ok: false, error: 'Only HS256 JWT tokens are supported' }
  }

  const signingInput = `${headerB64}.${payloadB64}`
  const expectedSig = createHmac('sha256', secret).update(signingInput).digest('base64url')
  if (!safeEqualString(signatureB64, expectedSig)) {
    return { ok: false, error: 'Invalid JWT signature' }
  }

  let payload: Record<string, unknown>
  try {
    payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as Record<string, unknown>
  } catch {
    return { ok: false, error: 'Invalid JWT payload' }
  }

  const nowSec = Math.floor(nowMs / 1000)
  if (typeof payload.exp === 'number' && payload.exp < nowSec - 30) {
    return { ok: false, error: 'JWT token has expired' }
  }
  if (typeof payload.nbf === 'number' && payload.nbf > nowSec + 30) {
    return { ok: false, error: 'JWT token is not yet valid' }
  }

  const rawId = payload.userId ?? payload.sub ?? payload.id
  const rawEmail = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : undefined
  const rawName = typeof payload.name === 'string' ? payload.name.trim().slice(0, 120) : undefined
  const rawCompany = typeof payload.company === 'string' ? payload.company.trim().slice(0, 120) : undefined
  const rawPlan = typeof payload.plan === 'string' ? payload.plan.trim().slice(0, 64) : undefined
  const rawMrr = typeof payload.mrr === 'number' && Number.isFinite(payload.mrr) && payload.mrr >= 0
    ? Math.min(100_000_000, Math.round(payload.mrr * 100))
    : typeof payload.mrr_cents === 'number' && Number.isFinite(payload.mrr_cents) && payload.mrr_cents >= 0
      ? Math.min(100_000_000, Math.round(payload.mrr_cents))
      : 0

  return {
    ok: true,
    identity: {
      externalId: typeof rawId === 'string' ? rawId.trim().slice(0, 120) : undefined,
      email: rawEmail && rawEmail.includes('@') ? rawEmail.slice(0, 200) : undefined,
      name: rawName,
      company: rawCompany,
      plan: rawPlan,
      mrrCents: rawMrr,
      exp: typeof payload.exp === 'number' ? payload.exp : undefined,
      iat: typeof payload.iat === 'number' ? payload.iat : undefined,
    },
  }
}

export function hashBoardPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(password, salt, 32).toString('hex')
  return `scrypt:${salt}:${derived}`
}

export function verifyBoardPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt:')) return false
  const parts = storedHash.split(':')
  if (parts.length !== 3) return false
  const [, salt, expectedHex] = parts
  try {
    const derivedHex = scryptSync(password, salt, 32).toString('hex')
    return safeEqualString(derivedHex, expectedHex)
  } catch {
    return false
  }
}

function getBoardCookieSecret(): string {
  const base =
    process.env.INTEGRATION_SECRET_ENCRYPTION_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    'dev-board-cookie-fallback-key'
  return createHash('sha256').update(`feedbacks-board-cookie:${base}`).digest('hex')
}

export function boardSsoCookieName(slug: string): string {
  const safe = slug.replace(/[^a-z0-9_-]/gi, '_').slice(0, 48)
  return `fb_board_sso_${safe}`
}

export function boardUnlockCookieName(slug: string): string {
  const safe = slug.replace(/[^a-z0-9_-]/gi, '_').slice(0, 48)
  return `fb_board_unlock_${safe}`
}

export function signBoardCookiePayload(payload: Record<string, unknown>, ttlSeconds = 7 * 24 * 3600): string {
  return signHs256Jwt(payload, getBoardCookieSecret(), ttlSeconds)
}

export function verifyBoardCookiePayload<T extends Record<string, unknown>>(cookieValue?: string | null): T | null {
  if (!cookieValue) return null
  const parts = cookieValue.split('.')
  if (parts.length !== 3) return null
  const [headerB64, payloadB64, signatureB64] = parts
  const expectedSig = createHmac('sha256', getBoardCookieSecret())
    .update(`${headerB64}.${payloadB64}`)
    .digest('base64url')
  if (!safeEqualString(signatureB64, expectedSig)) return null
  try {
    const parsed = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as T & { exp?: number }
    if (typeof parsed.exp === 'number' && parsed.exp < Math.floor(Date.now() / 1000)) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function isEmailDomainAllowed(email: string, allowedDomains: string[]): boolean {
  const clean = email.trim().toLowerCase()
  const at = clean.lastIndexOf('@')
  if (at <= 0) return false
  const domain = clean.slice(at + 1)
  return allowedDomains.some((allowed) => {
    const normalized = allowed.trim().toLowerCase().replace(/^@/, '')
    return normalized.length > 0 && domain === normalized
  })
}

export function generateSsoSecret(): string {
  return `fb_sso_${randomBytes(24).toString('hex')}`
}
