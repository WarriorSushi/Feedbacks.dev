const DEFAULT_APP_ORIGIN = 'https://app.feedbacks.dev'
const DEFAULT_MARKETING_ORIGIN = 'https://www.feedbacks.dev'
const APEX_HOST = 'feedbacks.dev'

const APP_SURFACE_PREFIXES = [
  '/auth',
  '/mcp-oauth',
  '/report',
  '/onboarding',
  '/dashboard',
  '/analytics',
  '/signals',
  '/projects',
  '/feedback',
  '/feedback-form',
  '/install',
  '/board',
  '/release-notes',
  '/settings',
  '/billing',
  '/integrations',
  '/api-docs',
  '/project-required',
  '/invites',
  '/early-adopter',
  '/tutorials',
  '/updates',
]

const PUBLIC_APP_PREFIXES = new Set(['/auth', '/mcp-oauth', '/report'])
const PROTECTED_APP_PREFIXES = APP_SURFACE_PREFIXES.filter((prefix) => !PUBLIC_APP_PREFIXES.has(prefix))
const MARKETING_SURFACE_PREFIXES = [
  '/',
  '/boards',
  '/canny-alternative',
  '/featurebase-alternative',
  '/userjot-alternative',
  '/docs',
  '/early-access',
  '/feedback-widget',
  '/llms.txt',
  '/llms-full.txt',
  '/p',
  '/pricing',
  '/pricing.md',
  '/privacy',
  '/r',
  '/terms',
]

function normalizeOrigin(value: string | undefined, fallback: string) {
  return (value || fallback).replace(/\/+$/, '')
}

function hostFromOrigin(origin: string) {
  return new URL(origin).hostname.toLowerCase()
}

function matchesPrefix(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

function isKnownProductionHost(hostname: string, appHost: string, marketingHost: string) {
  return hostname === appHost || hostname === marketingHost || hostname === APEX_HOST
}

function withCanonicalOrigin(url: URL, origin: string, pathname = url.pathname) {
  const nextUrl = new URL(url.toString())
  const canonical = new URL(origin)
  nextUrl.protocol = canonical.protocol
  nextUrl.hostname = canonical.hostname
  nextUrl.port = canonical.port
  nextUrl.pathname = pathname
  return nextUrl
}

export function getAppOrigin() {
  return normalizeOrigin(process.env.NEXT_PUBLIC_APP_ORIGIN, DEFAULT_APP_ORIGIN)
}

export function getMarketingOrigin() {
  const configured = process.env.NEXT_PUBLIC_MARKETING_ORIGIN || process.env.NEXT_PUBLIC_SITE_ORIGIN
  if (configured) return normalizeOrigin(configured, DEFAULT_MARKETING_ORIGIN)
  const appOrigin = normalizeOrigin(process.env.NEXT_PUBLIC_APP_ORIGIN, DEFAULT_APP_ORIGIN)
  if (new URL(appOrigin).hostname === 'localhost' || new URL(appOrigin).hostname === '127.0.0.1') return appOrigin
  return DEFAULT_MARKETING_ORIGIN
}

export function isAppSurfacePath(pathname: string) {
  return APP_SURFACE_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))
}

export function isProtectedAppPath(pathname: string) {
  return PROTECTED_APP_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))
}

export function isMarketingSurfacePath(pathname: string) {
  return MARKETING_SURFACE_PREFIXES.some((prefix) => {
    if (prefix === '/') return pathname === '/'
    return matchesPrefix(pathname, prefix)
  })
}

export function isCustomDomainHost(hostname: string) {
  const currentHost = hostname.toLowerCase().replace(/:\d+$/, '')
  if (
    !currentHost ||
    currentHost === 'localhost' ||
    currentHost === '127.0.0.1' ||
    currentHost === '[::1]' ||
    !currentHost.includes('.') ||
    /^\d{1,3}(?:\.\d{1,3}){3}$/.test(currentHost)
  ) {
    return false
  }
  const appHost = hostFromOrigin(getAppOrigin())
  const marketingHost = hostFromOrigin(getMarketingOrigin())
  return !isKnownProductionHost(currentHost, appHost, marketingHost)
}

export function resolvePublicRequestUrl(
  nextUrl: URL,
  headers: Pick<Headers, 'get'>,
): URL {
  const rawHost = (headers.get('x-forwarded-host') || headers.get('host') || '')
    .split(',')[0]
    ?.trim()
  if (!rawHost) return nextUrl

  const resolved = new URL(nextUrl.toString())
  const forwardedProto = (headers.get('x-forwarded-proto') || '')
    .split(',')[0]
    ?.trim()
    .toLowerCase()
  if (forwardedProto === 'https' || forwardedProto === 'http') {
    resolved.protocol = `${forwardedProto}:`
  }

  try {
    const parsedHost = new URL(`${resolved.protocol}//${rawHost}`)
    resolved.hostname = parsedHost.hostname
    resolved.port = parsedHost.port
  } catch {
    return nextUrl
  }

  return resolved
}

export function getCanonicalHostRedirect(url: URL, authenticated?: boolean) {
  const appOrigin = getAppOrigin()
  const marketingOrigin = getMarketingOrigin()
  const appHost = hostFromOrigin(appOrigin)
  const marketingHost = hostFromOrigin(marketingOrigin)
  const currentHost = url.hostname.toLowerCase()

  if (currentHost === 'localhost' || currentHost === '127.0.0.1' || currentHost === '[::1]') {
    return null
  }

  if (!isKnownProductionHost(currentHost, appHost, marketingHost)) {
    return null
  }

  if (currentHost === appHost) {
    if (url.pathname === '/') {
      return withCanonicalOrigin(url, appOrigin, authenticated ? '/dashboard' : '/auth')
    }

    if (isMarketingSurfacePath(url.pathname)) {
      return withCanonicalOrigin(url, marketingOrigin)
    }

    return null
  }

  if (isAppSurfacePath(url.pathname)) {
    return withCanonicalOrigin(url, appOrigin)
  }

  if (currentHost === APEX_HOST) {
    return withCanonicalOrigin(url, marketingOrigin)
  }

  return null
}
