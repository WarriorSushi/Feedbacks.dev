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

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

export const OAUTH_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, MCP-Protocol-Version',
}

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
    if (parsed.hash) return false
    if (parsed.username || parsed.password) return false
    if (ALLOWED_CUSTOM_SCHEMES.has(parsed.protocol)) return true
    if (parsed.protocol === 'https:') return Boolean(parsed.hostname)
    if (parsed.protocol === 'http:' && LOOPBACK_HOSTS.has(parsed.hostname)) {
      return true
    }
    return false
  } catch {
    return false
  }
}

/**
 * OAuth 2.1 §2.3.1 + RFC 8252 §7.3 redirect_uri verification:
 * Requires exact match against the client's registered redirect_uris, with an
 * allowance for dynamic ephemeral ports on loopback HTTP interfaces only.
 */
export function doesRedirectUriMatchRegistered(
  candidate: string,
  registeredUris: readonly string[],
): boolean {
  if (!isAllowedOAuthRedirectUri(candidate)) return false
  if (!Array.isArray(registeredUris) || registeredUris.length === 0) return false
  if (registeredUris.includes(candidate)) return true

  let parsedCandidate: URL
  try {
    parsedCandidate = new URL(candidate)
  } catch {
    return false
  }

  if (parsedCandidate.protocol !== 'http:' || !LOOPBACK_HOSTS.has(parsedCandidate.hostname)) {
    return false
  }

  for (const reg of registeredUris) {
    try {
      const parsedReg = new URL(reg)
      if (
        parsedReg.protocol === 'http:' &&
        parsedReg.hostname === parsedCandidate.hostname &&
        parsedReg.pathname === parsedCandidate.pathname &&
        parsedReg.search === parsedCandidate.search
      ) {
        return true
      }
    } catch {
      // Ignore malformed stored entry
    }
  }

  return false
}

export function formatRedirectDestination(raw: string): string {
  try {
    const parsed = new URL(raw)
    if (ALLOWED_CUSTOM_SCHEMES.has(parsed.protocol)) {
      return `${parsed.protocol}//${parsed.host}${parsed.pathname}`.replace(/\/+$/, '')
    }
    return parsed.origin
  } catch {
    return 'registered client callback'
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
