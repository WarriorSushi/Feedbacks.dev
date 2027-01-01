import { randomBytes } from 'node:crypto'
import { resolveCname, resolveTxt } from 'node:dns/promises'
import type { SupabaseClient } from '@supabase/supabase-js'

export const CUSTOM_DOMAIN_CNAME_TARGET = 'boards.feedbacks.dev'
export const CUSTOM_DOMAIN_VERIFY_PREFIX = '_feedbacks-verify'

const RESERVED_SUFFIXES = [
  'feedbacks.dev',
  'localhost',
  'local',
  'internal',
  'invalid',
]

const HOSTNAME_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/

export function normalizeCustomDomain(raw: string): string | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split('?')[0]
    .split('#')[0]
    .replace(/:\d+$/, '')
    .replace(/\.+$/, '')

  if (!cleaned || cleaned.includes('*') || IPV4_RE.test(cleaned) || cleaned.includes(':')) {
    return null
  }
  if (!HOSTNAME_RE.test(cleaned)) {
    return null
  }
  if (RESERVED_SUFFIXES.some((suffix) => cleaned === suffix || cleaned.endsWith(`.${suffix}`))) {
    return null
  }
  return cleaned
}

export function generateDomainVerificationToken(): string {
  return `fbv_${randomBytes(16).toString('hex')}`
}

export function buildDomainDnsInstructions(domain: string, token: string) {
  return {
    cname: {
      type: 'CNAME' as const,
      host: domain,
      value: CUSTOM_DOMAIN_CNAME_TARGET,
    },
    txt: {
      type: 'TXT' as const,
      host: `${CUSTOM_DOMAIN_VERIFY_PREFIX}.${domain}`,
      value: `feedbacks-verify=${token}`,
    },
  }
}

export async function verifyCustomDomainDns(domain: string, token: string): Promise<{
  verified: boolean
  matchedBy: 'txt' | 'cname' | null
  foundTxt: string[]
  foundCname: string[]
}> {
  const expectedTxt = `feedbacks-verify=${token}`
  const txtHost = `${CUSTOM_DOMAIN_VERIFY_PREFIX}.${domain}`

  let foundTxt: string[] = []
  let foundCname: string[] = []

  try {
    const records = await resolveTxt(txtHost)
    foundTxt = records.map((parts) => parts.join('').trim())
  } catch {
    foundTxt = []
  }

  try {
    const cnames = await resolveCname(domain)
    foundCname = cnames.map((value) => value.toLowerCase().replace(/\.+$/, ''))
  } catch {
    foundCname = []
  }

  const txtMatched = foundTxt.some((entry) => entry === expectedTxt)
  if (txtMatched) {
    return { verified: true, matchedBy: 'txt', foundTxt, foundCname }
  }

  const allowedTargets = new Set([CUSTOM_DOMAIN_CNAME_TARGET, 'www.feedbacks.dev', 'app.feedbacks.dev'])
  const cnameMatched = foundCname.some((entry) => allowedTargets.has(entry))
  if (cnameMatched) {
    return { verified: true, matchedBy: 'cname', foundTxt, foundCname }
  }

  return { verified: false, matchedBy: null, foundTxt, foundCname }
}

const DOMAIN_CACHE_TTL_MS = 60_000
const domainSlugCache = new Map<string, { slug: string | null; expiresAt: number }>()

export function invalidateCustomDomainCache(domain?: string | null) {
  if (!domain) {
    domainSlugCache.clear()
    return
  }
  domainSlugCache.delete(domain.toLowerCase())
}

export async function resolveBoardSlugByCustomDomain(
  admin: SupabaseClient,
  hostname: string,
): Promise<string | null> {
  const normalized = normalizeCustomDomain(hostname)
  if (!normalized) return null

  const now = Date.now()
  const cached = domainSlugCache.get(normalized)
  if (cached && cached.expiresAt > now) {
    return cached.slug
  }

  try {
    const { data, error } = await admin
      .from('public_board_settings')
      .select('slug, custom_domain_verified_at, enabled')
      .eq('custom_domain', normalized)
      .eq('enabled', true)
      .maybeSingle()

    if (error) {
      // Gracefully return null if migration 070 columns aren't applied yet.
      return null
    }

    const slug = data && data.custom_domain_verified_at ? data.slug : null
    if (domainSlugCache.size > 500) domainSlugCache.clear()
    domainSlugCache.set(normalized, { slug, expiresAt: now + DOMAIN_CACHE_TTL_MS })
    return slug
  } catch {
    return null
  }
}
