import { isIP } from 'node:net'

function normalizeIpCandidate(raw: string | null | undefined): string | null {
  if (!raw) return null
  const firstSegment = raw.split(',')[0]?.trim() || ''
  if (!firstSegment) return null

  let candidate = firstSegment
  if (candidate.startsWith('[')) {
    const closeBracket = candidate.indexOf(']')
    if (closeBracket <= 1) return null
    candidate = candidate.slice(1, closeBracket)
  } else {
    const firstColon = candidate.indexOf(':')
    const lastColon = candidate.lastIndexOf(':')
    if (firstColon !== -1 && firstColon === lastColon) {
      const maybeIpv4 = candidate.slice(0, firstColon)
      const maybePort = candidate.slice(firstColon + 1)
      if (/^\d{1,5}$/.test(maybePort) && isIP(maybeIpv4) === 4) {
        candidate = maybeIpv4
      }
    }
  }

  const zoneIndex = candidate.indexOf('%')
  if (zoneIndex !== -1) {
    candidate = candidate.slice(0, zoneIndex)
  }

  return isIP(candidate) !== 0 ? candidate : null
}

/**
 * Extracts the real client IP safely for Cloudflare Tunnel / KVM deployments.
 * Priority:
 * 1. cf-connecting-ip (always overwritten by Cloudflare Tunnel / edge)
 * 2. x-vercel-forwarded-for (only trusted when VERCEL === '1')
 * 3. x-real-ip (local reverse proxy / dev fallback)
 * 4. x-forwarded-for (first valid IP, local dev / generic proxy fallback)
 */
export function extractClientIp(
  request: Request,
  options?: { env?: NodeJS.ProcessEnv },
): string | null {
  const env = options?.env ?? process.env

  const cfIp = normalizeIpCandidate(request.headers.get('cf-connecting-ip'))
  if (cfIp) return cfIp

  if (env.VERCEL === '1') {
    const vercelIp = normalizeIpCandidate(request.headers.get('x-vercel-forwarded-for'))
    if (vercelIp) return vercelIp
  }

  const realIp = normalizeIpCandidate(request.headers.get('x-real-ip'))
  if (realIp) return realIp

  const forwardedIp = normalizeIpCandidate(request.headers.get('x-forwarded-for'))
  if (forwardedIp) return forwardedIp

  return null
}
