import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

const KNOWN_SCOPES = new Set([
  'feedback:read',
  'feedback:write',
  'project:read',
  'project:write',
  'setup:read',
  'signals:read',
  'signals:write',
  'board:read',
  'board:write',
  'updates:read',
  'updates:write',
  'analytics:read',
  'agent:specs',
])

const ALLOWED_CUSTOM_SCHEMES = new Set([
  'cursor:',
  'vscode:',
  'vscode-insiders:',
  'claude:',
  'antigravity:',
  'codex:',
  'windsurf:',
])

export function hashOAuthSecret(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

export function generateOAuthClientId(): string {
  return `fb_cli_${randomBytes(12).toString('hex')}`
}

export function generateOAuthAuthCode(): string {
  return `fb_code_${randomBytes(24).toString('base64url')}`
}

export function generateMcpOAuthToken(): string {
  return `fb_mcp_${randomBytes(28).toString('base64url')}`
}

export function isMcpOAuthToken(value: string): boolean {
  return value.startsWith('fb_mcp_') && value.length >= 24 && value.length <= 200
}

export function isAllowedOAuthRedirectUri(raw: string): boolean {
  try {
    const parsed = new URL(raw)
    if (ALLOWED_CUSTOM_SCHEMES.has(parsed.protocol)) return true
    if (parsed.protocol === 'https:') return true
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]')
    ) {
      return true
    }
    return false
  } catch {
    return false
  }
}

export function verifyPkceS256(codeVerifier: string, codeChallenge: string): boolean {
  const cleanVerifier = codeVerifier.trim()
  if (cleanVerifier.length < 43 || cleanVerifier.length > 128) return false
  const computed = createHash('sha256').update(cleanVerifier).digest('base64url')
  const a = Buffer.from(computed, 'utf8')
  const b = Buffer.from(codeChallenge.trim(), 'utf8')
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export function sanitizeOAuthScopes(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(/\s+/).filter(Boolean)
      : []
  const valid = list.filter((s): s is string => typeof s === 'string' && KNOWN_SCOPES.has(s))
  return valid.length > 0 ? Array.from(new Set(valid)) : ['feedback:read', 'signals:read', 'agent:specs', 'project:read']
}
