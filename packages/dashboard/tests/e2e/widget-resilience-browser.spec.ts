import { createServer } from 'node:http'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { chromium, expect, test } from '@playwright/test'

function resolveExecutablePath(): string | undefined {
  try {
    if (existsSync(chromium.executablePath())) return undefined
  } catch {
    // Fall through to cached binary lookup
  }
  const cacheDir = path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
  if (existsSync(cacheDir)) {
    const shells = readdirSync(cacheDir)
      .filter((name) => name.startsWith('chromium_headless_shell-'))
      .sort()
      .reverse()
    for (const dir of shells) {
      const candidate = path.join(cacheDir, dir, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell')
      if (existsSync(candidate)) return candidate
    }
  }
  const chromeApp = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  return existsSync(chromeApp) ? chromeApp : undefined
}

const detectedExecutablePath = resolveExecutablePath()
test.use({
  video: 'off',
  ...(detectedExecutablePath ? { launchOptions: { executablePath: detectedExecutablePath } } : {}),
})

const WIDGET_BUNDLE_PATH = path.resolve(
  process.cwd(),
  'packages/dashboard/public/widget/latest.js',
)

type MockServerHandle = {
  origin: string
  submissions: Array<{ submissionId?: string; message?: string }>
  close: () => Promise<void>
}

async function startHostileHostServer(options: {
  embedMode?: 'modal' | 'inline'
  strictCsp?: boolean
  failFirstSubmit?: boolean
} = {}): Promise<MockServerHandle> {
  const widgetCode = readFileSync(WIDGET_BUNDLE_PATH, 'utf8')
  const submissions: Array<{ submissionId?: string; message?: string }> = []
  let submitCount = 0

  const server = createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1')

    if (reqUrl.pathname === '/widget/latest.js') {
      res.writeHead(200, {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'Cache-Control': 'public, max-age=0, s-maxage=0, must-revalidate',
      })
      res.end(widgetCode)
      return
    }

    if (reqUrl.pathname === '/widget/capture.mjs') {
      res.writeHead(403, { 'Content-Type': 'text/plain' })
      res.end('blocked by CSP')
      return
    }

    if (reqUrl.pathname === '/api/widget/bootstrap') {
      const origin = `http://${req.headers.host}`
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      })
      res.end(JSON.stringify({
        configVersion: 2,
        modules: { feedback: true, updates: false },
        feedbackConfig: {
          configVersion: 1,
          projectKey: 'fb_pub_browser_harness',
          apiUrl: `${origin}/api/feedback`,
          embedMode: options.embedMode || 'modal',
          position: 'bottom-right',
          primaryColor: '#346BCB',
          enableScreenshot: true,
          showPoweredBy: true,
        },
      }))
      return
    }

    if (reqUrl.pathname === '/api/widget/similar') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ matches: [] }))
      return
    }

    if (reqUrl.pathname === '/api/feedback' && req.method === 'POST') {
      const chunks: Buffer[] = []
      for await (const chunk of req) chunks.push(Buffer.from(chunk))
      const raw = Buffer.concat(chunks).toString('utf8')
      let parsed: { submissionId?: string; message?: string } = {}
      try { parsed = JSON.parse(raw) } catch { parsed = {} }
      submissions.push({ submissionId: parsed.submissionId, message: parsed.message })
      submitCount += 1

      if (options.failFirstSubmit && submitCount <= 3) {
        res.writeHead(503, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Temporary outage.' }))
        return
      }

      res.writeHead(201, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ success: true, id: parsed.submissionId || 'sub-ok' }))
      return
    }

    if (reqUrl.pathname === '/host') {
      const headers: Record<string, string> = { 'Content-Type': 'text/html; charset=utf-8' }
      if (options.strictCsp) {
        headers['Content-Security-Policy'] = "default-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline';"
      }
      res.writeHead(200, headers)
      res.end(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Hostile Host Harness</title>
  <style>
    /* Aggressive Tailwind/Bootstrap-like host resets */
    body { margin: 0; background: #1a1d24; color: #faf9f5; font-size: 10px; font-family: Georgia, serif; }
    button { background: #991b1b; padding: 36px; border: 5px solid #f59e0b; text-transform: uppercase; letter-spacing: 0.25em; }
    svg { display: inline; width: 220px; height: 220px; max-width: 100%; }
    input, textarea { height: 140px; padding: 40px; font-size: 28px; color: #f59e0b; background: #000000; }
    p, h3, label { margin: 40px; padding: 20px; }
  </style>
</head>
<body>
  <div id="spa-root"></div>
  <script src="/widget/latest.js" data-project="fb_pub_browser_harness" defer></script>
</body>
</html>`)
      return
    }

    res.writeHead(404)
    res.end('not found')
  })

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const addr = server.address() as { port: number }
  return {
    origin: `http://127.0.0.1:${addr.port}`,
    submissions,
    close: () => new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  }
}

test('widget isolates hostile host CSS and shows CSP screenshot fallback', async ({ page }) => {
  const host = await startHostileHostServer({ embedMode: 'modal', strictCsp: true })
  try {
    await page.goto(`${host.origin}/host`, { waitUntil: 'networkidle' })
    const launcher = page.locator('.fb-launcher')
    await expect(launcher).toBeVisible()

    // Verify hostile host SVG/font styles do not crush or blow up launcher
    const launcherSvgBox = await launcher.locator('svg').boundingBox()
    expect(launcherSvgBox?.width).toBeLessThanOrEqual(24)
    expect(launcherSvgBox?.height).toBeLessThanOrEqual(24)
    await expect(launcher).toHaveCSS('font-size', '14px')

    await launcher.click()
    const dialog = page.getByRole('dialog', { name: 'Send Feedback' })
    await expect(dialog).toBeVisible()

    // Verify dialog text resets to dark-on-light surface despite dark body text
    const titleBox = dialog.locator('h3')
    await expect(titleBox).toHaveCSS('margin', '0px')

    // Trigger screenshot capture when /widget/capture.mjs is blocked
    await dialog.getByRole('button', { name: /Capture screenshot/i }).click()
    const badge = dialog.locator('[role="status"]')
    await expect(badge).toContainText(/Blocked by CSP|Choose image/i)
  } finally {
    await host.close()
  }
})

test('inline embed handles delayed hydration and SPA navigation re-attachment', async ({ page }) => {
  const host = await startHostileHostServer({ embedMode: 'inline' })
  try {
    await page.goto(`${host.origin}/host`, { waitUntil: 'networkidle' })
    await expect(page.locator('.fb-inline')).toHaveCount(0)

    // Delayed hydration: mount host node after widget initialized
    await page.evaluate(() => {
      const root = document.getElementById('spa-root')!
      const el = document.createElement('div')
      el.setAttribute('data-feedbacks-host', 'fb_pub_browser_harness')
      el.id = 'route-a'
      root.appendChild(el)
    })
    await expect(page.locator('#route-a .fb-inline')).toBeVisible({ timeout: 5_000 })

    // Simulate SPA route swap removing old host and mounting a fresh host
    await page.evaluate(() => {
      const root = document.getElementById('spa-root')!
      const next = document.createElement('div')
      next.setAttribute('data-feedbacks-host', 'fb_pub_browser_harness')
      next.id = 'route-b'
      root.replaceChildren(next)
    })
    await expect(page.locator('#route-b .fb-inline')).toBeVisible({ timeout: 5_000 })
  } finally {
    await host.close()
  }
})

test('widget preserves draft on transient 503 failure and retries with identical idempotency key', async ({ page }) => {
  const host = await startHostileHostServer({ embedMode: 'modal', failFirstSubmit: true })
  try {
    await page.goto(`${host.origin}/host`, { waitUntil: 'networkidle' })
    await page.locator('.fb-launcher').click()

    const dialog = page.getByRole('dialog', { name: 'Send Feedback' })
    const messageBox = dialog.locator('textarea')
    await messageBox.fill('Checkout retry verification message')
    await dialog.getByRole('button', { name: 'Send Feedback' }).click()

    // Wait for built-in retry exhaustion (~1.5s) then verify error + Retry button + preserved draft
    const alert = dialog.locator('[role="alert"]')
    await expect(alert).toBeVisible({ timeout: 10_000 })
    await expect(alert).toContainText('Draft saved.')
    await expect(messageBox).toHaveValue('Checkout retry verification message')

    // Click Retry -> succeeds and sends identical submissionId
    await alert.getByRole('button', { name: 'Retry' }).click()
    await expect(dialog.getByText('Thank you!')).toBeVisible({ timeout: 10_000 })

    expect(host.submissions.length).toBeGreaterThanOrEqual(2)
    const ids = new Set(host.submissions.map((s) => s.submissionId))
    expect(ids.size).toBe(1)
    expect([...ids][0]).toBeTruthy()
  } finally {
    await host.close()
  }
})
