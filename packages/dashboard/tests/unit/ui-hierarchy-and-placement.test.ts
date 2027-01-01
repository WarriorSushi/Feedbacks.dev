import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  DEFAULT_FORM_TEMPLATE,
  FORM_TEMPLATES,
  WIDGET_BUTTON_STYLES,
  WIDGET_STYLE_PRESETS,
} from '../../../shared/src/form-templates.ts'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('animated placement preview renders inside an anchored callout bubble and covers all 6 embed modes, replay, and reduced motion', () => {
  const placement = read('../../src/app/(dashboard)/projects/[id]/customize-tab-placement.tsx')
  const previewPane = read('../../src/app/(dashboard)/projects/[id]/customize-tab-preview-pane.tsx')
  const motionPreview = read('../../src/app/(dashboard)/projects/[id]/placement-motion-preview.tsx')

  assert.match(placement, /createPortal\(/)
  assert.match(placement, /<PlacementMotionPreview/)
  assert.match(placement, /Close placement preview/)
  assert.match(placement, /bubblePinned/)
  assert.doesNotMatch(previewPane, /<PlacementMotionPreview/)
  for (const mode of ['modal', 'popover', 'drawer', 'sidebar-tab', 'inline', 'trigger']) {
    assert.match(motionPreview, new RegExp(`'${mode}'`), `Expected placement motion preview to handle ${mode}`)
  }
  assert.match(motionPreview, /Replay/)
  assert.match(motionPreview, /prefers-reduced-motion:\s*reduce/)
  assert.match(motionPreview, /backdrop === 'dark'/)
  assert.match(motionPreview, /data-placement-cursor="true"/)
  assert.match(motionPreview, /data-placement-scrim="true"/)
  assert.match(
    motionPreview,
    /hasBackdropOverlay\s*=\s*[\s\S]*mode === 'modal' \|\| mode === 'drawer' \|\| mode === 'sidebar-tab' \|\| mode === 'trigger'/,
  )
  assert.match(motionPreview, /formIsDark\s*\?\s*'border-\[#404754\] bg-\[#2D333F\] text-\[#F5F4EE\]'/)
  const configuredBgMatches = motionPreview.match(/style=\{configuredBg \? \{ backgroundColor: configuredBg \} : undefined\}/g) ?? []
  assert.ok(configuredBgMatches.length >= 3, 'Expected MiniFormSurface, drawer, and sidebar-tab to respect configuredBg')
  assert.doesNotMatch(motionPreview, /placement-cursor-tap/)
})

test('Form Designer exposes one-click Light/Dark and custom form background controls for all style presets', () => {
  const customize = read('../../src/app/(dashboard)/projects/[id]/customize-tab.tsx')
  const preview = read('../../src/app/(dashboard)/projects/[id]/widget-form-preview.tsx')

  assert.match(customize, /Form background mode/)
  assert.match(customize, /SURFACE_SWATCHES/)
  assert.match(customize, /surface-bg-picker/)
  assert.match(customize, /#1F2430/)
  assert.match(preview, /isGlass && 'backdrop-blur-md'/)
  assert.match(preview, /preset === 'sharp' && isDark/)
})

test('TypeSafe Sharp is demoted to last optional style and never defaulted or pre-selected on starter templates', () => {
  assert.equal(WIDGET_STYLE_PRESETS[0].id, 'rounded')
  assert.equal(WIDGET_STYLE_PRESETS[WIDGET_STYLE_PRESETS.length - 1].id, 'sharp')
  assert.equal(WIDGET_BUTTON_STYLES[0].id, 'pill')
  assert.equal(WIDGET_BUTTON_STYLES[WIDGET_BUTTON_STYLES.length - 1].id, 'sharp')
  assert.equal(DEFAULT_FORM_TEMPLATE.config.stylePreset, 'rounded')
  assert.equal(DEFAULT_FORM_TEMPLATE.config.buttonStyle, 'pill')

  for (const starter of FORM_TEMPLATES.slice(0, 5)) {
    assert.notEqual(starter.config.stylePreset, 'sharp', `Starter template ${starter.id} must not default to sharp`)
    assert.notEqual(starter.config.buttonStyle, 'sharp', `Starter template ${starter.id} must not default to sharp button`)
  }
  for (const template of FORM_TEMPLATES) {
    assert.notEqual(template.config.stylePreset, 'sharp', `Template ${template.id} must not default to sharp`)
    assert.notEqual(template.config.buttonStyle, 'sharp', `Template ${template.id} must not default to sharp button`)
  }

  const onboarding = read('../../src/app/onboarding/onboarding-client.tsx')
  const playground = read('../../src/lib/mcp-playground.ts')
  assert.match(onboarding, /savedOnboarding\.selectedStylePreset as WidgetStylePreset\) \|\| 'rounded'/)
  assert.doesNotMatch(playground, /style_preset:\s*'sharp'/)
  assert.doesNotMatch(playground, /button_style:\s*'sharp'/)
})

test('globals.css defines tactile segmented controls, softened radius, and zero pure white tokens', () => {
  const css = read('../../src/app/globals.css')

  assert.match(css, /--radius:\s*8px;/)
  assert.match(css, /\.segmented-track\s*\{/)
  assert.match(css, /\.segmented-item\s*\{/)
  assert.match(css, /\.placement-pulse-ring\s*\{/)
  assert.doesNotMatch(css, /#FFFFFF|#FEFEFE/i)
})

test('edited UI hierarchy and placement files contain zero literal em dashes and zero native selects', () => {
  const files = [
    '../../src/app/(dashboard)/projects/[id]/placement-motion-preview.tsx',
    '../../src/app/(dashboard)/projects/[id]/customize-tab-preview-pane.tsx',
    '../../src/app/(dashboard)/projects/[id]/customize-tab-placement.tsx',
    '../../src/app/(dashboard)/projects/[id]/customize-tab-templates.tsx',
    '../../src/components/board-settings/BoardSettingsTabs.tsx',
    '../../src/components/board-settings/BoardVisualInspector.tsx',
    '../../src/components/board-settings/BoardVisualCanvas.tsx',
    '../../src/components/dashboard-topbar.tsx',
    '../../src/components/theme-toggle.tsx',
    '../../src/app/(dashboard)/analytics/analytics-client.tsx',
  ]
  for (const file of files) {
    const src = read(file)
    assert.equal(src.includes(String.fromCodePoint(0x2014)), false, `${file} must not contain literal em dashes`)
    assert.doesNotMatch(src, /<select\b/, `${file} must not contain native <select>`)
    assert.doesNotMatch(src, /#FFFFFF|#FEFEFE/i, `${file} must not contain pure white hex`)
  }
})
