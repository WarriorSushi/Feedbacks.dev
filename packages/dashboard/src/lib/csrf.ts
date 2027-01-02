const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])
const CROSS_ORIGIN_EXACT_PATHS = new Set([
  '/api/feedback',
  '/api/mcp',
  '/api/mcp/oauth/register',
  '/api/mcp/oauth/token',
  '/api/billing/webhook',
  '/api/security/csp-report',
])
const CROSS_ORIGIN_API_PREFIXES = [
  '/api/widget/',
  '/api/report/',
  '/api/v1/',
  '/api/webhooks/',
  '/api/cron/',
  '/api/internal/',
  '/api/test/',
]

function normalizeOrigin(value: string | null | undefined): string | null {
  if (!value) return null
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}

export function shouldEnforceCsrf(pathname: string, method: string): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return false
  if (CROSS_ORIGIN_EXACT_PATHS.has(pathname)) return false
  return !CROSS_ORIGIN_API_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

export function isTrustedMutationOrigin({
  origin,
  requestOrigin,
  appOrigin,
  marketingOrigin,
  additionalTrustedOrigins,
}: {
  origin: string | null
  requestOrigin: string
  appOrigin?: string | null
  marketingOrigin?: string | null
  additionalTrustedOrigins?: ReadonlyArray<string | null | undefined>
}): boolean {
  const candidate = normalizeOrigin(origin)
  if (!candidate) return false
  const trusted = new Set([
    normalizeOrigin(requestOrigin),
    normalizeOrigin(appOrigin),
    normalizeOrigin(marketingOrigin),
    ...(additionalTrustedOrigins || []).map((value) => normalizeOrigin(value)),
  ].filter((value): value is string => Boolean(value)))
  return trusted.has(candidate)
}
