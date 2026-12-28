import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Constant-time HMAC-SHA256 verification for Linear webhooks (`linear-signature` header).
 * Always fails closed if secret or signature is missing or malformed.
 */
export function verifyLinearWebhookSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  secret: string | undefined,
): boolean {
  if (!secret || !signatureHeader) return false
  const signature = signatureHeader.trim()
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false

  const expected = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')
  const sigBuf = Buffer.from(signature.toLowerCase(), 'utf8')
  const expBuf = Buffer.from(expected.toLowerCase(), 'utf8')
  return sigBuf.length === expBuf.length && timingSafeEqual(sigBuf, expBuf)
}

/**
 * Constant-time HMAC-SHA256 verification for GitHub webhooks (`x-hub-signature-256` header).
 * Expected header format: `sha256=<64-char hex>`. Fails closed if secret or header is missing.
 */
export function verifyGitHubWebhookSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  secret: string | undefined,
): boolean {
  if (!secret || !signatureHeader) return false
  const trimmed = signatureHeader.trim()
  if (!trimmed.startsWith('sha256=')) return false
  const providedHex = trimmed.slice('sha256='.length)
  if (!/^[a-f0-9]{64}$/i.test(providedHex)) return false

  const expectedHex = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')
  const sigBuf = Buffer.from(providedHex.toLowerCase(), 'utf8')
  const expBuf = Buffer.from(expectedHex.toLowerCase(), 'utf8')
  return sigBuf.length === expBuf.length && timingSafeEqual(sigBuf, expBuf)
}

export interface ParsedClosedIssue {
  provider: 'linear' | 'github'
  issueId: string
  issueUrl: string
  title: string
}

export function parseLinearClosedIssue(payload: unknown): ParsedClosedIssue | null {
  if (!payload || typeof payload !== 'object') return null
  const p = payload as {
    type?: string
    data?: {
      id?: string
      identifier?: string
      title?: string
      url?: string
      state?: { type?: string }
    }
  }
  if (p.type !== 'Issue' || !p.data) return null
  if (p.data.state?.type?.toLowerCase() !== 'completed') return null

  const issueId = String(p.data.identifier || p.data.id || '').trim()
  const issueUrl = String(p.data.url || '').trim()
  if (!issueId && !issueUrl) return null

  return {
    provider: 'linear',
    issueId,
    issueUrl,
    title: String(p.data.title || issueId || 'Issue completed').trim().slice(0, 140),
  }
}

export function parseGitHubClosedIssue(eventName: string | null | undefined, payload: unknown): ParsedClosedIssue | null {
  if ((eventName || '').toLowerCase() !== 'issues') return null
  if (!payload || typeof payload !== 'object') return null
  const p = payload as {
    action?: string
    issue?: {
      number?: number
      id?: number
      title?: string
      html_url?: string
      state_reason?: string | null
    }
    repository?: {
      full_name?: string
    }
  }
  if (p.action !== 'closed' || !p.issue) return null
  // Ignore issues explicitly closed as "not_planned" so cancelled bugs don't falsely ship
  if (p.issue.state_reason === 'not_planned') return null

  const repoPrefix = p.repository?.full_name ? `${p.repository.full_name}#` : '#'
  const issueId = typeof p.issue.number === 'number'
    ? `${repoPrefix}${p.issue.number}`
    : String(p.issue.id || '').trim()
  const issueUrl = String(p.issue.html_url || '').trim()
  if (!issueId && !issueUrl) return null

  return {
    provider: 'github',
    issueId,
    issueUrl,
    title: String(p.issue.title || issueId || 'Issue closed').trim().slice(0, 140),
  }
}
