import type { FeedbackStatus, FeedbackType } from '@/lib/types'

export type ImportSource = 'canny' | 'featurebase' | 'csv' | 'github'

export interface NormalizedImportItem {
  title: string
  message: string
  type: FeedbackType
  status: FeedbackStatus
  votes: number
  email: string | null
  tags: string[]
  externalUrl: string | null
  createdAt: string | null
  dedupeKey: string
}

export interface ImportParseResult {
  items: NormalizedImportItem[]
  skipped: number
  warnings: string[]
}

const MAX_IMPORT_ITEMS = 500

function normalizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return ''
  return value.replace(/\r\n/g, '\n').trim().slice(0, maxLen)
}

export function makeDedupeKey(title: string, message: string, externalUrl?: string | null): string {
  if (externalUrl) return `url:${externalUrl.toLowerCase().trim()}`
  const basis = (title || message).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 100)
  return `txt:${basis}`
}

export function mapExternalStatus(raw: unknown): FeedbackStatus {
  const s = String(raw || '').trim().toLowerCase()
  if (!s) return 'new'
  if (s.includes('ship') || s.includes('complete') || s.includes('done') || s.includes('closed') || s.includes('resolved') || s.includes('declin')) {
    return 'closed'
  }
  if (s.includes('plan') || s.includes('progress') || s.includes('backlog') || s.includes('upcoming')) {
    return 'planned'
  }
  if (s.includes('review') || s.includes('triage') || s.includes('under consideration')) {
    return 'reviewed'
  }
  return 'new'
}

export function mapExternalType(rawType: unknown, labels: string[] = []): FeedbackType {
  const haystack = `${String(rawType || '')} ${labels.join(' ')}`.toLowerCase()
  if (haystack.includes('bug') || haystack.includes('error') || haystack.includes('crash') || haystack.includes('defect')) {
    return 'bug'
  }
  if (haystack.includes('praise') || haystack.includes('love') || haystack.includes('kudos')) {
    return 'praise'
  }
  if (haystack.includes('question') || haystack.includes('help') || haystack.includes('support')) {
    return 'question'
  }
  return 'idea'
}

/** RFC-4180 compliant minimal CSV parser (handles quoted fields, escaped quotes, CRLF/LF). */
export function parseCsvRows(input: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    const next = input[i + 1]

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        cell += ch
      }
      continue
    }

    if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i++
      row.push(cell)
      if (row.some((v) => v.trim().length > 0)) rows.push(row)
      row = []
      cell = ''
    } else {
      cell += ch
    }
  }

  row.push(cell)
  if (row.some((v) => v.trim().length > 0)) rows.push(row)
  return rows
}

function csvRowsToObjects(csvText: string): Array<Record<string, string>> {
  const rows = parseCsvRows(csvText.replace(/^\uFEFF/, ''))
  if (rows.length < 2) return []
  const headers = rows[0].map((h) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_'))
  return rows.slice(1).map((cols) => {
    const obj: Record<string, string> = {}
    headers.forEach((key, idx) => {
      if (key) obj[key] = (cols[idx] ?? '').trim()
    })
    return obj
  })
}

function parseEmail(raw: unknown): string | null {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value.slice(0, 200) : null
}

function parsePositiveInt(raw: unknown): number {
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? Math.min(100_000, Math.round(n)) : 0
}

function parseDate(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null
  const ms = Date.parse(raw)
  return Number.isNaN(ms) ? null : new Date(ms).toISOString()
}

export function sanitizeExternalHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim().slice(0, 500)
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    return parsed.toString()
  } catch {
    return null
  }
}

function buildMessage(title: string, body: string): string {
  const cleanTitle = normalizeText(title, 180)
  const cleanBody = normalizeText(body, 1800)
  if (cleanTitle && cleanBody && !cleanBody.startsWith(cleanTitle)) {
    return `${cleanTitle}\n\n${cleanBody}`.slice(0, 2000)
  }
  return (cleanBody || cleanTitle).slice(0, 2000)
}

function finalizeItems(candidates: NormalizedImportItem[], warnings: string[]): ImportParseResult {
  const seen = new Set<string>()
  const deduped: NormalizedImportItem[] = []
  let skipped = 0

  for (const item of candidates) {
    if (!item.message || item.message.length < 2) {
      skipped++
      continue
    }
    if (seen.has(item.dedupeKey)) {
      skipped++
      continue
    }
    seen.add(item.dedupeKey)
    if (deduped.length >= MAX_IMPORT_ITEMS) {
      skipped++
      if (!warnings.some((w) => w.includes(`${MAX_IMPORT_ITEMS}`))) {
        warnings.push(`Import capped at ${MAX_IMPORT_ITEMS} items per batch. Remaining items were skipped.`)
      }
      continue
    }
    deduped.push(item)
  }

  return { items: deduped, skipped, warnings }
}

export function parseImportPayload(source: ImportSource, rawPayload: string): ImportParseResult {
  const trimmed = rawPayload.trim()
  const warnings: string[] = []
  if (!trimmed) {
    return { items: [], skipped: 0, warnings: ['Paste or upload a non-empty export file.'] }
  }

  const isJson = trimmed.startsWith('[') || trimmed.startsWith('{')

  if (source === 'github' && isJson) {
    try {
      const parsed = JSON.parse(trimmed) as unknown
      const list = Array.isArray(parsed)
        ? parsed
        : (parsed && typeof parsed === 'object' && Array.isArray((parsed as { items?: unknown[] }).items))
          ? (parsed as { items: unknown[] }).items
          : []
      const items = list.map((raw) => {
        const issue = raw as Record<string, unknown>
        const labels = Array.isArray(issue.labels)
          ? issue.labels.map((l) => (typeof l === 'string' ? l : String((l as { name?: string })?.name || ''))).filter(Boolean)
          : []
        const title = normalizeText(issue.title, 180)
        const body = normalizeText(issue.body, 1800)
        const url = sanitizeExternalHttpUrl(typeof issue.html_url === 'string' ? issue.html_url : issue.url)
        const reactions = issue.reactions as Record<string, unknown> | undefined
        const votes = parsePositiveInt(reactions?.['+1'] ?? reactions?.total_count ?? issue.votes)
        const state = issue.state === 'closed' ? 'closed' : 'new'
        const message = buildMessage(title, body)
        return {
          title,
          message,
          type: mapExternalType('', labels),
          status: state as FeedbackStatus,
          votes,
          email: null,
          tags: Array.from(new Set(['github-import', ...labels.map((l) => l.toLowerCase().slice(0, 32))])).slice(0, 6),
          externalUrl: url,
          createdAt: parseDate(issue.created_at),
          dedupeKey: makeDedupeKey(title, message, url),
        }
      })
      return finalizeItems(items, warnings)
    } catch {
      return { items: [], skipped: 0, warnings: ['Invalid GitHub Issues JSON format.'] }
    }
  }

  if (isJson) {
    try {
      const parsed = JSON.parse(trimmed) as unknown
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object'
          ? (Array.isArray((parsed as { posts?: unknown[] }).posts)
              ? (parsed as { posts: unknown[] }).posts
              : Array.isArray((parsed as { items?: unknown[] }).items)
                ? (parsed as { items: unknown[] }).items
                : [])
          : []

      const items = list.map((raw) => {
        const rec = raw as Record<string, unknown>
        const author = rec.author as Record<string, unknown> | undefined
        const board = rec.board as Record<string, unknown> | undefined
        const rawTags = Array.isArray(rec.tags)
          ? rec.tags.map((t) => (typeof t === 'string' ? t : String((t as { name?: string })?.name || ''))).filter(Boolean)
          : []
        const title = normalizeText(rec.title ?? rec.name, 180)
        const details = normalizeText(rec.details ?? rec.description ?? rec.message ?? rec.body, 1800)
        const message = buildMessage(title, details)
        const url = sanitizeExternalHttpUrl(rec.url)
        const boardTag = typeof board?.name === 'string' ? board.name.toLowerCase().slice(0, 32) : ''
        return {
          title,
          message,
          type: mapExternalType(rec.type ?? rec.category ?? board?.name, rawTags),
          status: mapExternalStatus(rec.status),
          votes: parsePositiveInt(rec.score ?? rec.votes ?? rec.vote_count ?? rec.upvotes),
          email: parseEmail(author?.email ?? rec.email ?? rec.author_email),
          tags: Array.from(new Set([`${source}-import`, ...(boardTag ? [boardTag] : []), ...rawTags.map((t) => t.toLowerCase().slice(0, 32))])).slice(0, 6),
          externalUrl: url,
          createdAt: parseDate(rec.created ?? rec.created_at ?? rec.createdAt),
          dedupeKey: makeDedupeKey(title, message, url),
        }
      })
      return finalizeItems(items, warnings)
    } catch {
      return { items: [], skipped: 0, warnings: ['Invalid JSON export file.'] }
    }
  }

  // CSV path (Canny CSV, Featurebase CSV, or Generic CSV)
  const records = csvRowsToObjects(trimmed)
  if (records.length === 0) {
    return { items: [], skipped: 0, warnings: ['Could not find any data rows in the CSV file.'] }
  }

  const items = records.map((row) => {
    const title = normalizeText(row.title ?? row.post_title ?? row.name ?? row.subject ?? '', 180)
    const body = normalizeText(row.details ?? row.description ?? row.message ?? row.body ?? row.content ?? '', 1800)
    const tagList = (row.tags ?? row.labels ?? '')
      .split(/[;|]/)
      .map((t) => t.trim().toLowerCase().slice(0, 32))
      .filter(Boolean)
    const url = sanitizeExternalHttpUrl(row.url || row.link || row.html_url || null)
    const message = buildMessage(title, body)
    return {
      title,
      message,
      type: mapExternalType(row.type ?? row.category ?? row.board ?? row.board_name ?? '', tagList),
      status: mapExternalStatus(row.status ?? row.state),
      votes: parsePositiveInt(row.score ?? row.votes ?? row.vote_count ?? row.upvotes ?? row.upvotes_count),
      email: parseEmail(row.email ?? row.author_email ?? row.user_email ?? row.submitter_email),
      tags: Array.from(new Set([`${source}-import`, ...tagList])).slice(0, 6),
      externalUrl: url,
      createdAt: parseDate(row.created ?? row.created_at ?? row.date),
      dedupeKey: makeDedupeKey(title, message, url),
    }
  })

  return finalizeItems(items, warnings)
}
