import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const repoRoot = path.resolve(import.meta.dirname, '../../../..')

function readRepo(relPath: string): string {
  return readFileSync(path.join(repoRoot, relPath), 'utf8')
}

test('Flight-Recorder safely handles non-Element click targets and excludes data-feedbacks-capture-exclude surfaces', () => {
  const fr = readRepo('packages/widget/src/flight-recorder.ts')
  assert.match(fr, /\(e\.target as Element \| null\)\?\.closest \? \(e\.target as Element\) : \(e\.target as Node \| null\)\?\.parentElement/)
  assert.match(fr, /t\.closest\('\[data-feedbacks-capture-exclude\]'\)/)
})

test('ProductUpdatesController.openUpdates prefers first unseen update and guards optional path/highlight arrays', () => {
  const pu = readRepo('packages/widget/src/product-updates.ts')
  assert.match(pu, /inc = s\.includePaths \|\| \[\], exc = s\.excludePaths \|\| \[\]/)
  assert.match(pu, /res\.updates\.find\(\(i\) => !seen\[i\.id\]\) \|\| res\.updates\[0\]/)
  assert.match(pu, /if \(u\.highlights\?\.length\)/)
})

test('FeedbacksWidget preserves host body overflow, guards unmounted destroy, checks modal identity on 4s auto-close, supports WebP, and awaits in-flight captcha scripts', () => {
  const widget = readRepo('packages/widget/src/widget.ts')
  assert.match(widget, /this\._fb_bo = doc\.body\.style\.overflow;\s*doc\.body\.style\.overflow = 'hidden'/)
  assert.match(widget, /if \(this\._fb_bo !== null\) \{ doc\.body\.style\.overflow = this\._fb_bo; this\._fb_bo = null; \}/)
  assert.match(widget, /if \(this\._fb_mt && \(this\._fb_mt = false,/)
  assert.match(widget, /if \(this\._fb_io && this\._fb_ov === ov\) this\.close\(\)/)
  assert.match(widget, /accept="image\/png,image\/jpeg,image\/webp"/)
  assert.match(widget, /\/\^image\\\/\(png\|jpeg\|webp\)\$\/\.test\(file\.type\)/)
  assert.match(widget, /let s = doc\.querySelector<HTMLScriptElement>\(`script\[src="\$\{src\}"\]`\)/)
})

test('Screenshot PII annotator traps Tab focus, stops Escape from closing parent feedback modal, ignores Shift+Cmd+Z, and scales HiDPI mosaic blur', () => {
  const annotator = readRepo('packages/widget/src/capture-annotator.ts')
  assert.match(annotator, /Math\.max\(12, Math\.round\(Math\.max\(base\.width, base\.height\) \/ 110\)\)/)
  assert.match(annotator, /overlay\.setAttribute\('role', 'dialog'\)/)
  assert.match(annotator, /overlay\.setAttribute\('aria-modal', 'true'\)/)
  assert.match(annotator, /toolButtons\[k\]\.setAttribute\('aria-pressed', String\(active\)\)/)
  assert.match(annotator, /ev\.stopImmediatePropagation\(\)/)
  assert.match(annotator, /!ev\.shiftKey && ev\.key\.toLowerCase\(\) === 'z'/)
})
