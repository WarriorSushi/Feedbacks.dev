import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import test from 'node:test'
import { runSmokeChecks } from '../../../../scripts/smoke-prod.mjs'

function createMockServer(overrides: {
  healthUnauthStatus?: number
  healthAuthHealthy?: boolean
  widgetHeaders?: Record<string, string>
  widgetBody?: string
} = {}) {
  return createServer((req, res) => {
    const url = req.url || '/'
    if (url === '/api/internal/health') {
      const auth = req.headers.authorization || ''
      if (auth === 'Bearer smoke-secret') {
        const healthy = overrides.healthAuthHealthy ?? true
        res.writeHead(healthy ? 200 : 503, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ healthy, publicPages: { runtime: 'kvm-docker' } }))
        return
      }
      res.writeHead(overrides.healthUnauthStatus ?? 401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Unauthorized' }))
      return
    }
    if (url === '/api/mcp') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ transport: 'streamable-http', toolCount: 12 }))
      return
    }
    if (url === '/widget/latest.js') {
      res.writeHead(200, {
        'Content-Type': 'application/javascript',
        'Access-Control-Allow-Origin': '*',
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'Cache-Control': 'public, max-age=0, s-maxage=0, must-revalidate',
        ...overrides.widgetHeaders,
      })
      res.end(overrides.widgetBody ?? 'console.log("feedbacks widget");')
      return
    }
    if (url === '/dashboard') {
      res.writeHead(307, { Location: 'https://app.feedbacks.dev/auth?next=%2Fdashboard' })
      res.end()
      return
    }
    if (url === '/' || url === '/auth' || url === '/boards' || url === '/p/demo-board') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end('<!doctype html><html><body><h1>feedbacks.dev ok page content padded safely</h1></body></html>')
      return
    }
    res.writeHead(404)
    res.end('not found')
  })
}

async function withServer(
  server: ReturnType<typeof createServer>,
  fn: (origin: string) => Promise<void>,
) {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address() as { port: number }
  const origin = `http://127.0.0.1:${address.port}`
  try {
    await fn(origin)
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())))
  }
}

test('smoke-prod passes all strictly read-only checks with and without optional env', async () => {
  await withServer(createMockServer(), async (origin) => {
    const basic = await runSmokeChecks({ appOrigin: origin, marketingOrigin: origin })
    assert.equal(basic.ok, true)
    assert.equal(basic.results.length, 7)

    const full = await runSmokeChecks({
      appOrigin: origin,
      marketingOrigin: origin,
      cronSecret: 'smoke-secret',
      publicBoardSlug: 'demo-board',
    })
    assert.equal(full.ok, true)
    assert.equal(full.results.length, 9)
  })
})

test('smoke-prod fails on oversized widget, missing headers, or fail-open/degraded health', async () => {
  // Deterministic high-entropy-ish payload well over 20,480 bytes gzipped
  const chunks: string[] = []
  let seed = 1337
  for (let i = 0; i < 6_000; i += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    chunks.push(seed.toString(36))
  }
  const oversized = chunks.join('')

  await withServer(
    createMockServer({
      healthUnauthStatus: 200,
      healthAuthHealthy: false,
      widgetHeaders: { 'Cross-Origin-Resource-Policy': 'same-origin' },
      widgetBody: oversized,
    }),
    async (origin) => {
      const report = await runSmokeChecks({
        appOrigin: origin,
        marketingOrigin: origin,
        cronSecret: 'smoke-secret',
      })
      assert.equal(report.ok, false)
      const byName = new Map(report.results.map((r) => [r.name, r]))
      assert.equal(byName.get('health-auth-fail-closed')?.ok, false)
      assert.equal(byName.get('health-authenticated')?.ok, false)
      assert.equal(byName.get('widget-latest-js')?.ok, false)
    },
  )
})

test('deploy-kvm.sh wires read-only smoke-prod.mjs check into deployments', () => {
  const deployScript = readFileSync(new URL('../../../../scripts/deploy-kvm.sh', import.meta.url), 'utf8')
  assert.match(deployScript, /scripts\/smoke-prod\.mjs/)
  assert.match(deployScript, /\/api\/internal\/health/)
})
