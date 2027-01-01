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
  provider: 'linear' | 'github' | 'jira'
  issueId: string
  issueUrl: string
  title: string
}

/**
 * Constant-time verification for Jira Cloud webhook / automation secret.
 * Supports either `x-hub-signature` (`sha256=<hex>`) HMAC-SHA256 or shared `x-feedbacks-webhook-secret`.
 */
export function verifyJiraWebhookSecret(
  rawBody: string,
  headers: { signature?: string | null; sharedSecret?: string | null },
  secret: string | undefined,
): boolean {
  if (!secret) return false
  if (headers.signature?.trim().startsWith('sha256=')) {
    return verifyGitHubWebhookSignature(rawBody, headers.signature, secret)
  }
  const provided = headers.sharedSecret?.trim()
  if (!provided) return false
  const a = Buffer.from(provided, 'utf8')
  const b = Buffer.from(secret, 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}

export function parseJiraClosedIssue(payload: unknown): ParsedClosedIssue | null {
  if (!payload || typeof payload !== 'object') return null
  const p = payload as {
    webhookEvent?: string
    issue?: {
      key?: string
      self?: string
      fields?: {
        summary?: string
        status?: { name?: string; statusCategory?: { key?: string } }
      }
    }
    changelog?: {
      items?: Array<{ field?: string; toString?: string }>
    }
  }
  if (!p.issue?.key) return null
  const categoryKey = p.issue.fields?.status?.statusCategory?.key?.toLowerCase()
  const statusName = p.issue.fields?.status?.name?.toLowerCase() || ''
  const transitionedDone = (p.changelog?.items || []).some(
    (item) =>
      item.field?.toLowerCase() === 'status' &&
      /done|closed|resolved|shipped/i.test(item.toString || ''),
  )
  const isDone = categoryKey === 'done' || /done|closed|resolved|shipped/.test(statusName) || transitionedDone
  if (!isDone) return null

  const issueId = p.issue.key.trim()
  const baseBrowse = p.issue.self
    ? (() => {
        try {
          return `${new URL(p.issue.self).origin}/browse/${encodeURIComponent(issueId)}`
        } catch {
          return ''
        }
      })()
    : ''

  return {
    provider: 'jira',
    issueId,
    issueUrl: baseBrowse,
    title: String(p.issue.fields?.summary || issueId).trim().slice(0, 140),
  }
}

/**
 * Constant-time HMAC-SHA256 verification for Slack Events / Slash Commands (`v0:<ts>:<body>`).
 * Rejects stale timestamps older than 5 minutes to prevent replay attacks.
 */
export function verifySlackSignature(
  rawBody: string,
  timestampHeader: string | null | undefined,
  signatureHeader: string | null | undefined,
  signingSecret: string | undefined,
  nowSec: number = Math.floor(Date.now() / 1000),
): boolean {
  if (!signingSecret || !timestampHeader || !signatureHeader) return false
  const ts = Number(timestampHeader)
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > 300) return false
  const base = `v0:${timestampHeader}:${rawBody}`
  const expected = `v0=${createHmac('sha256', signingSecret).update(base, 'utf8').digest('hex')}`
  const a = Buffer.from(signatureHeader.trim(), 'utf8')
  const b = Buffer.from(expected, 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}

export function parseSlackSlashCommand(rawBody: string): {
  text: string
  userName: string
  channelName: string
  command: string
} | null {
  const params = new URLSearchParams(rawBody)
  const text = (params.get('text') || '').trim()
  if (!text) return null
  return {
    text: text.slice(0, 1800),
    userName: (params.get('user_name') || 'slack-user').slice(0, 80),
    channelName: (params.get('channel_name') || 'slack').slice(0, 80),
    command: (params.get('command') || '/feedbacks').slice(0, 40),
  }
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
