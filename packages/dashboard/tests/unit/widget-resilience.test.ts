import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import test from 'node:test'

const read = (relPath: string) => readFileSync(new URL(relPath, import.meta.url), 'utf8')

test('widget inline embed observes DOM for SPA re-attachment and disconnects cleanly', () => {
  const widgetSrc = read('../../../widget/src/widget.ts')

  assert.match(widgetSrc, /new MutationObserver/)
  assert.match(widgetSrc, /private _fb_mo: MutationObserver \| null = null/)
  assert.match(widgetSrc, /this\._fb_mo\?\.disconnect\(\)/)
  assert.match(widgetSrc, /this\._fb_wi\(\)/)
  assert.match(widgetSrc, /this\._fb_ic\?\.isConnected && target\.contains\(this\._fb_ic\)/)

  // Both teardown and destroy must stop observing (destroy delegates to _fb_td)
  const tdIdx = widgetSrc.indexOf('private _fb_td(): void')
  const tdBlock = widgetSrc.slice(tdIdx, tdIdx + 350)
  assert.match(tdBlock, /this\._fb_sw\(\)/)

  const destroyIdx = widgetSrc.indexOf('destroy(): void')
  const destroyBlock = widgetSrc.slice(destroyIdx, destroyIdx + 350)
  assert.match(destroyBlock, /this\._fb_td\(\)/)
})

test('widget Light DOM CSS hardens resets against host Tailwind and Bootstrap rules', () => {
  const stylesSrc = read('../../../widget/src/styles.css')
  const esbuildSrc = read('../../../widget/esbuild.config.mjs')

  assert.match(stylesSrc, /\.fb-r\s*\{[^}]*color:var\(--fb-text\)/)
  assert.match(stylesSrc, /\.fb-r\s*\{[^}]*font-size:14px/)
  assert.match(stylesSrc, /\.fb-r :where\(form,h2,h3,p,label,ul\)\{margin:0;padding:0;border:0\}/)
  assert.match(stylesSrc, /\.fb-r :where\(button,input,select,textarea\)\{[^}]*font:inherit/)
  assert.match(stylesSrc, /\.fb-r :where\(button,input,select,textarea\)\{[^}]*background-image:none/)
  assert.match(stylesSrc, /\.fb-r svg\{[^}]*display:block[^}]*max-width:none/)
  assert.match(stylesSrc, /\.fb-retry-btn\{/)
  assert.match(esbuildSrc, /'fb-retry-btn'/)
})

test('widget preserves drafts, reuses idempotency key on retry, and renders one-click Retry button', () => {
  const widgetSrc = read('../../../widget/src/widget.ts')

  assert.match(widgetSrc, /private _fb_sid: string \| null = null/)
  assert.match(widgetSrc, /submissionId:\s*\(this\._fb_sid \|\|= crypto\.randomUUID\?\.\(\) \|\| null\) \|\| undefined/)
  assert.match(widgetSrc, /this\._fb_sid = null;\s*draftStorage\?\.removeItem\(draftKey\)/)
  assert.match(widgetSrc, /catch \(ex\)\s*\{\s*persistDraft\(\)/)
  assert.match(widgetSrc, /Draft saved\./)
  assert.match(widgetSrc, /mk\('button',\s*'fb-retry-btn'\)/)
  assert.match(widgetSrc, /rb\.textContent = 'Retry'/)
})

test('widget handles strict CSP and cross-origin tainted canvas capture failures gracefully', () => {
  const widgetSrc = read('../../../widget/src/widget.ts')

  assert.match(widgetSrc, /RENDERER_LOAD_FAILED' \? 'Blocked by CSP'/)
  assert.match(widgetSrc, /\/security\|taint\|cross-origin\/i\.test\(m\) \? 'Cross-origin blocked'/)
  assert.match(widgetSrc, /CAPTURE_TIMEOUT' \? 'Timed out'/)
  assert.match(widgetSrc, /Choose image\./)
  assert.match(widgetSrc, /try \{ url = canvas\.toDataURL\('image\/jpeg', q\); \}\s*catch \(e\)/)
})

test('built widget.js stays strictly within the 20,480 byte gzip budget', () => {
  const distWidget = readFileSync(new URL('../../../widget/dist/widget.js', import.meta.url))
  const gzipBytes = gzipSync(distWidget).byteLength
  assert.ok(gzipBytes <= 20_480, `widget.js gzip ${gzipBytes} exceeded 20,480 byte budget`)
})
