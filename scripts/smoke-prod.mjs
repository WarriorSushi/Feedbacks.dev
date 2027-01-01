import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'

const MAX_WIDGET_GZIP_BYTES = 25_600
const NEXT_ERROR_MARKERS = ['__next_error__', 'Application error: a server-side exception']

function assertHtmlHealthy(body, label) {
  if (!body || body.trim().length < 50) {
    throw new Error(`${label}: HTML response body is empty or unexpectedly short`)
  }
  for (const marker of NEXT_ERROR_MARKERS) {
    if (body.includes(marker)) {
      throw new Error(`${label}: detected Next.js fatal error marker "${marker}"`)
    }
  }
}

export async function runSmokeChecks({
  appOrigin = process.env.APP_ORIGIN || 'https://app.feedbacks.dev',
  marketingOrigin = process.env.MARKETING_ORIGIN || 'https://www.feedbacks.dev',
  cronSecret = process.env.CRON_SECRET?.trim() || '',
  publicBoardSlug = process.env.PUBLIC_BOARD_SLUG?.trim() || '',
  timeoutMs = Number(process.env.SMOKE_TIMEOUT_MS || 12_000),
  fetchImpl = fetch,
} = {}) {
  const app = appOrigin.replace(/\/$/, '')
  const marketing = marketingOrigin.replace(/\/$/, '')
  const results = []

  async function runCheck(name, fn) {
    const started = Date.now()
    try {
      const detail = await fn()
      results.push({ name, ok: true, durationMs: Date.now() - started, detail })
    } catch (error) {
      results.push({
        name,
        ok: false,
        durationMs: Date.now() - started,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  async function get(url, options = {}) {
    return fetchImpl(url, {
      method: 'GET',
      redirect: options.redirect || 'follow',
      headers: options.headers,
      signal: AbortSignal.timeout(timeoutMs),
    })
  }

  await runCheck('health-auth-fail-closed', async () => {
    const res = await get(`${app}/api/internal/health`)
    if (res.status !== 401) {
      throw new Error(`Expected 401 without Bearer token, got ${res.status}`)
    }
    return '401 Unauthorized'
  })

  if (cronSecret) {
    await runCheck('health-authenticated', async () => {
      const res = await get(`${app}/api/internal/health`, {
        headers: { Authorization: `Bearer ${cronSecret}` },
      })
      if (res.status !== 200) {
        throw new Error(`Expected 200, got ${res.status}`)
      }
      const data = await res.json()
      if (data?.healthy !== true) {
        throw new Error(`Health endpoint reported healthy=${String(data?.healthy)}`)
      }
      return `200 healthy=true runtime=${data?.publicPages?.runtime || 'unknown'}`
    })
  }

  await runCheck('mcp-discovery', async () => {
    const res = await get(`${app}/api/mcp`)
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
    const data = await res.json()
    if (data?.transport !== 'streamable-http' || !(Number(data?.toolCount) > 0)) {
      throw new Error(`Unexpected MCP payload: transport=${data?.transport} toolCount=${data?.toolCount}`)
    }
    return `200 transport=${data.transport} tools=${data.toolCount}`
  })

  await runCheck('widget-latest-js', async () => {
    const res = await get(`${app}/widget/latest.js`)
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)

    const acao = res.headers.get('access-control-allow-origin')
    const corp = res.headers.get('cross-origin-resource-policy')
    const cc = res.headers.get('cache-control') || ''
    if (acao !== '*') throw new Error(`Expected Access-Control-Allow-Origin: *, got "${acao}"`)
    if (corp !== 'cross-origin') throw new Error(`Expected Cross-Origin-Resource-Policy: cross-origin, got "${corp}"`)
    if (!cc.includes('must-revalidate')) throw new Error(`Expected Cache-Control containing must-revalidate, got "${cc}"`)

    const bytes = Buffer.from(await res.arrayBuffer())
    if (bytes.byteLength === 0) throw new Error('widget/latest.js is empty')
    const gzipBytes = gzipSync(bytes).byteLength
    if (gzipBytes > MAX_WIDGET_GZIP_BYTES) {
      throw new Error(`widget/latest.js gzip ${gzipBytes} exceeds ${MAX_WIDGET_GZIP_BYTES} byte budget`)
    }
    const cfStatus = res.headers.get('cf-cache-status')
    return `200 raw=${bytes.byteLength}B gzip=${gzipBytes}B${cfStatus ? ` cf=${cfStatus}` : ''}`
  })

  await runCheck('boards-ssr', async () => {
    const res = await get(`${marketing}/boards`)
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
    const ct = res.headers.get('content-type') || ''
    if (!ct.includes('text/html')) throw new Error(`Expected text/html, got "${ct}"`)
    assertHtmlHealthy(await res.text(), '/boards')
    return '200 HTML'
  })

  if (publicBoardSlug) {
    await runCheck('public-board-slug-ssr', async () => {
      const res = await get(`${marketing}/p/${encodeURIComponent(publicBoardSlug)}`)
      if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
      const ct = res.headers.get('content-type') || ''
      if (!ct.includes('text/html')) throw new Error(`Expected text/html, got "${ct}"`)
      assertHtmlHealthy(await res.text(), `/p/${publicBoardSlug}`)
      return `200 HTML (/p/${publicBoardSlug})`
    })
  }

  await runCheck('marketing-home-ssr', async () => {
    const res = await get(`${marketing}/`)
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
    const ct = res.headers.get('content-type') || ''
    if (!ct.includes('text/html')) throw new Error(`Expected text/html, got "${ct}"`)
    assertHtmlHealthy(await res.text(), '/')
    return '200 HTML'
  })

  await runCheck('app-auth-ssr', async () => {
    const res = await get(`${app}/auth`)
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
    const ct = res.headers.get('content-type') || ''
    if (!ct.includes('text/html')) throw new Error(`Expected text/html, got "${ct}"`)
    assertHtmlHealthy(await res.text(), '/auth')
    return '200 HTML'
  })

  await runCheck('app-dashboard-route', async () => {
    const res = await get(`${app}/dashboard`, { redirect: 'manual' })
    if ([302, 303, 307, 308].includes(res.status)) {
      const location = res.headers.get('location') || ''
      if (!location.includes('/auth')) {
        throw new Error(`Expected redirect to /auth, got "${location}"`)
      }
      return `${res.status} -> ${location}`
    }
    if (res.status === 200) {
      return '200 OK'
    }
    throw new Error(`Expected auth redirect or 200, got ${res.status}`)
  })

  const ok = results.every((r) => r.ok)
  return { ok, results }
}

async function main() {
  const { ok, results } = await runSmokeChecks()
  for (const r of results) {
    if (r.ok) {
      console.log(`PASS ${r.name} (${r.durationMs}ms) ${r.detail}`)
    } else {
      console.error(`FAIL ${r.name} (${r.durationMs}ms) ${r.error}`)
    }
  }
  const passed = results.filter((r) => r.ok).length
  console.log(`\nSmoke summary: ${passed}/${results.length} passed (strictly read-only GET checks)`)
  process.exit(ok ? 0 : 1)
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  void main()
}
