import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  BOARD_COVER_PRESETS,
  parseBoardBranding,
  sanitizeBoardBranding,
  serializeBoardBranding,
} from '../../src/lib/public-board.ts'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('coverPositionY, coverTextX, and coverTextY clamp safely and round-trip through serialize/parse', () => {
  const sanitized = sanitizeBoardBranding({
    coverText: '  Roadmap 2027  ',
    coverTextX: 150,
    coverTextY: -10,
    coverPositionY: 140,
  })
  assert.equal(sanitized.coverText, 'Roadmap 2027')
  assert.equal(sanitized.coverTextX, 92)
  assert.equal(sanitized.coverTextY, 18)
  assert.equal(sanitized.coverPositionY, 100)

  const low = sanitizeBoardBranding({
    coverTextX: 2,
    coverTextY: 99,
    coverPositionY: -5,
  })
  assert.equal(low.coverTextX, 8)
  assert.equal(low.coverTextY, 82)
  assert.equal(low.coverPositionY, 0)

  const serialized = serializeBoardBranding({
    coverType: 'preset',
    coverPreset: 'art-thames-pastel',
    coverText: 'Live Board',
    coverTextX: 24,
    coverTextY: 72,
    coverPositionY: 36,
  })
  assert.equal(serialized.coverTextX, 24)
  assert.equal(serialized.coverTextY, 72)
  assert.equal(serialized.coverPositionY, 36)

  const parsed = parseBoardBranding({ branding: serialized })
  assert.equal(parsed.coverText, 'Live Board')
  assert.equal(parsed.coverTextX, 24)
  assert.equal(parsed.coverTextY, 72)
  assert.equal(parsed.coverPositionY, 36)

  const artCovers = BOARD_COVER_PRESETS.filter((p) => p.kind === 'art')
  assert.equal(artCovers.length, 30)
})

test('coverTextColor and coverEmojiOpacity validate, clamp, round-trip, and wire into Cover Studio UI', () => {
  const sanitized = sanitizeBoardBranding({
    coverTextColor: '#FAF9F5',
    coverEmojiOpacity: 5,
  })
  assert.equal(sanitized.coverTextColor, '#FAF9F5')
  assert.equal(sanitized.coverEmojiOpacity, 10)

  const invalidAndHigh = sanitizeBoardBranding({
    coverTextColor: 'not-a-color',
    coverEmojiOpacity: 140,
  })
  assert.equal(invalidAndHigh.coverTextColor, undefined)
  assert.equal(invalidAndHigh.coverEmojiOpacity, 100)

  const serialized = serializeBoardBranding({
    coverType: 'emoji',
    coverEmoji: '🚀',
    coverText: 'Hello',
    coverTextColor: '#F2CA2C',
    coverEmojiOpacity: 65,
  })
  assert.equal(serialized.coverTextColor, '#F2CA2C')
  assert.equal(serialized.coverEmojiOpacity, 65)

  const parsed = parseBoardBranding({ branding: serialized })
  assert.equal(parsed.coverTextColor, '#F2CA2C')
  assert.equal(parsed.coverEmojiOpacity, 65)

  const banner = read('../../src/components/boards/BoardCoverBanner.tsx')
  const inspector = read('../../src/components/board-settings/BoardVisualInspector.tsx')

  assert.match(banner, /textColor=\{branding\.coverTextColor\}/)
  assert.match(banner, /emojiOpacity=\{isMini \? undefined : branding\.coverEmojiOpacity\}/)
  assert.match(inspector, /text-primary-foreground shadow-sm ring-2 ring-lapis\/30/)
  assert.match(inspector, /border-foreground\/25 bg-surface-overlay/)
  assert.match(inspector, /id="board-cover-color"/)
  assert.match(inspector, /id="board-cover-text-color"/)
  assert.match(inspector, /id="board-cover-emoji-opacity"/)

  for (const [label, src] of [
    ['BoardCoverBanner.tsx', banner],
    ['BoardVisualInspector.tsx', inspector],
  ] as const) {
    assert.doesNotMatch(src, /#FFFFFF|#FEFEFE|\bbg-white\b|\btext-white\b/i, `${label} must not use pure white`)
    assert.equal(src.includes(String.fromCodePoint(0x2014)), false, `${label} must not contain literal em dashes`)
    assert.doesNotMatch(src, /<select\b/, `${label} must not use native <select>`)
  }
})

test('BoardCoverBanner wires draggable 2D headline coordinates and vertical focal crop', () => {
  const banner = read('../../src/components/boards/BoardCoverBanner.tsx')
  const canvas = read('../../src/components/board-settings/BoardVisualCanvas.tsx')
  const inspector = read('../../src/components/board-settings/BoardVisualInspector.tsx')
  const tabs = read('../../src/components/board-settings/BoardSettingsTabs.tsx')

  assert.match(banner, /onMoveHeadline\?: \(x: number, y: number\) => void/)
  assert.match(banner, /left: `\$\{x\}%`/)
  assert.match(banner, /top: `\$\{y\}%`/)
  assert.match(banner, /objectPosition:/)
  assert.match(canvas, /onMoveHeadline=\{repositioning \? undefined : onMoveHeadline\}/)
  assert.match(inspector, /coverTextX/)
  assert.match(inspector, /coverTextY/)
  assert.match(tabs, /onMoveHeadline=\{\(x, y\) => updateBranding\(\{ coverTextX: x, coverTextY: y \}\)\}/)
})

test('viral Powered by attribution links include tracked UTM params across board and widget', () => {
  const boardFooter = read('../../src/components/boards/BoardFooter.tsx')
  const publicBoard = read('../../src/app/p/[slug]/public-board.tsx')
  const productUpdates = read('../../../widget/src/product-updates.ts')
  const banner = read('../../src/components/landing-powered-by-banner.tsx')

  assert.match(boardFooter, /utm_source=public_board&utm_medium=powered_by&utm_campaign=/)
  assert.match(boardFooter, /utm_source=public_board&utm_medium=powered_by_cta&utm_campaign=/)
  assert.match(publicBoard, /<BoardFooter[^>]*slug=\{board\.slug\}/)
  assert.match(productUpdates, /utm_source=updates&utm_medium=powered_by/)
  assert.match(banner, /utm_medium/)
  assert.doesNotMatch(banner, /#sandbox|Try Live Sandbox/)
})

test('OG cards and marketing funnel preserve locked visual & copy invariants', () => {
  const ogHome = read('../../src/app/opengraph-image.tsx')
  const ogBoard = read('../../src/app/p/[slug]/opengraph-image.tsx')
  const boardPage = read('../../src/app/p/[slug]/page.tsx')
  const home = read('../../src/app/page.tsx')
  const pricing = read('../../src/app/pricing/page.tsx')
  const docs = read('../../src/app/docs/[[...slug]]/page.tsx')
  const filters = read('../../src/components/boards/BoardFilters.tsx')
  const card = read('../../src/components/boards/BoardFeedbackCard.tsx')

  assert.match(ogHome, /36 MCP TOOLS/)
  assert.match(ogBoard, /export default async function PublicBoardOpenGraphImage/)
  assert.match(boardPage, /\/p\/\$\{slug\}\/opengraph-image/)
  assert.doesNotMatch(home, /LandingStudioSandbox|#sandbox/)
  assert.match(home, /<LandingPoweredByBanner/)
  assert.match(pricing, /36 Hosted Remote MCP tools/)
  assert.match(docs, /36 hosted MCP tools/)
  assert.doesNotMatch(pricing, /28 Hosted Remote MCP tools/)
  assert.doesNotMatch(docs, /28 hosted MCP tools/)

  for (const [label, src] of [
    ['opengraph-image.tsx', ogHome],
    ['p/[slug]/opengraph-image.tsx', ogBoard],
    ['BoardFilters.tsx', filters],
    ['BoardFeedbackCard.tsx', card],
  ] as const) {
    assert.doesNotMatch(src, /#FFFFFF|#FEFEFE|\bbg-white\b|\btext-white\b/i, `${label} must not use pure white`)
    assert.equal(src.includes(String.fromCodePoint(0x2014)), false, `${label} must not contain literal em dashes`)
    assert.doesNotMatch(src, /<select\b/, `${label} must not use native <select>`)
  }
})

test('logo upload route optimizes WebP with PNG fallback matching product_update_images bucket MIME rules', () => {
  const logoRoute = read('../../src/app/api/projects/[id]/board/logo/route.ts')
  const bucketSql = read('../../../../sql/028_product_updates.sql')
  const broadcast = read('../../src/lib/changelog-broadcast.ts')

  assert.match(bucketSql, /product_update_images/)
  assert.match(bucketSql, /image\/webp/)
  assert.match(bucketSql, /image\/png/)
  assert.match(logoRoute, /sharp\(/)
  assert.match(logoRoute, /\.webp\(/)
  assert.match(logoRoute, /\.png\(/)
  assert.match(logoRoute, /contentType: 'image\/webp'/)
  assert.match(logoRoute, /contentType: 'image\/png'/)
  assert.match(broadcast, /sent_release_broadcasts/)
  const boardPage = read('../../src/app/p/[slug]/page.tsx')
  const publicBoard = read('../../src/app/p/[slug]/public-board.tsx')
  assert.match(boardPage, /initialTab=\{query\?\.tab === 'changelog' \? 'changelog' : 'requests'\}/)
  assert.match(publicBoard, /initialTab\?: 'requests' \| 'changelog'/)
})

test('Public Board Studio uses pure light/dark grid (no dots), left inspector, and active default sidebar submenu', () => {
  const shell = read('../../src/components/console-workspace-shell.tsx')
  const css = read('../../src/app/globals.css')
  const boardTabs = read('../../src/components/board-settings/BoardSettingsTabs.tsx')
  const sidebar = read('../../src/components/sidebar.tsx')

  assert.match(shell, /studio-grid-canvas/)
  assert.doesNotMatch(shell, /radial-gradient/)
  assert.doesNotMatch(shell, /bg-\[#15181F\]/)
  assert.match(css, /\.studio-grid-canvas\s*\{[\s\S]*?linear-gradient/)
  assert.doesNotMatch(css.match(/\.studio-grid-canvas\s*\{[\s\S]*?\}/)?.[0] || '', /radial-gradient/)

  const inspectorIdx = boardTabs.indexOf('<BoardVisualInspector')
  const canvasIdx = boardTabs.indexOf('<BoardVisualCanvas')
  assert.ok(inspectorIdx > -1 && canvasIdx > -1 && inspectorIdx < canvasIdx, 'Inspector must render before Canvas')
  assert.match(boardTabs, /params\.set\('panel', next\)/)
  assert.match(boardTabs, /window\.history\.replaceState/)
  assert.doesNotMatch(boardTabs, /router\.replace/)
  assert.match(boardTabs, /feedbacks:board-panel-change/)
  assert.match(css, /\.studio-grid-canvas\s*\{[\s\S]*?#636A76/)
  assert.match(sidebar, /\|\| Boolean\(sub\.defaultWhenNoQuery && !anySubMatched\)/)
  assert.match(sidebar, /feedbacks:board-panel-select/)

  const banner = read('../../src/components/boards/BoardCoverBanner.tsx')
  const inspector = read('../../src/components/board-settings/BoardVisualInspector.tsx')
  const cropper = read('../../src/components/board-settings/BoardLogoCropModal.tsx')
  assert.match(banner, /relative z-30 flex shrink-0 items-center justify-center overflow-hidden border border-border bg-\[#FCFCFA\] p-0/)
  assert.match(banner, /object-cover/)
  assert.match(inspector, /BoardLogoCropModal/)
  assert.match(inspector, /Remove logo to use a text or emoji glyph\./)
  assert.match(cropper, /Crop Brand Logo/)
  assert.equal(cropper.includes(String.fromCodePoint(0x2014)), false, 'BoardLogoCropModal must not contain em dashes')
})
