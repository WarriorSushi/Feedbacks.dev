import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (relPath: string) => readFileSync(new URL(relPath, import.meta.url), 'utf8')

const PORTALED_MODALS = [
  '../../src/components/board-settings/BoardLogoCropModal.tsx',
  '../../src/components/unsaved-changes-guard.tsx',
  '../../src/components/product-updates/ProductUpdatesSettings.tsx',
  '../../src/components/product-updates/ProductUpdatePresentation.tsx',
  '../../src/components/boards/BoardSubmitForm.tsx',
  '../../src/components/boards/BoardReportModal.tsx',
  '../../src/components/keyboard-shortcuts-modal.tsx',
  '../../src/components/command-palette.tsx',
  '../../src/components/pro-activation-celebration.tsx',
  '../../src/app/(dashboard)/projects/new/page.tsx',
  '../../src/components/console-context-rail.tsx',
  '../../src/components/product-tour.tsx',
] as const

test('ModalPortal renders via createPortal to document.body after hydration', () => {
  const src = read('../../src/components/ui/modal-portal.tsx')
  assert.match(src, /createPortal\(children,\s*document\.body\)/)
  assert.match(src, /if \(!mounted \|\| typeof document === 'undefined'\) return null/)
})

test('every fixed full-screen modal and overlay renders through ModalPortal', () => {
  for (const file of PORTALED_MODALS) {
    const src = read(file)
    assert.match(src, /<ModalPortal>/, `${file} must render inside <ModalPortal> to escape ancestor stacking contexts`)
  }
})

test('BoardLogoCropModal locks body scroll and caps viewport height so action buttons never clip', () => {
  const src = read('../../src/components/board-settings/BoardLogoCropModal.tsx')
  const trap = read('../../src/hooks/use-dialog-focus-trap.ts')
  assert.match(src, /useDialogFocusTrap\(/)
  assert.match(src, /lockBodyScroll:\s*true/)
  assert.match(trap, /document\.body\.style\.overflow = 'hidden'/)
  assert.match(src, /max-h-\[calc\(100dvh-2rem\)\]/)
  assert.match(src, /overflow-y-auto/)
  assert.match(src, /z-\[115\]/)
})

test('dashboard glitch sweep regressions remain fixed (mobile tabs, board heading, hydration timestamps)', () => {
  const customize = read('../../src/app/(dashboard)/projects/[id]/customize-tab.tsx')
  assert.match(customize, /aria-label="Form designer sections"\s+className="segmented-track grid w-full grid-cols-2/)
  assert.match(customize, /grid gap-3 2xl:grid-cols-2/)

  const boardCanvas = read('../../src/components/board-settings/BoardVisualCanvas.tsx')
  assert.match(boardCanvas, /<h2 className="break-words font-display text-2xl font-bold/)
  assert.match(boardCanvas, /viewport === 'desktop' && 'flex-row flex-wrap items-end justify-between'/)

  const boardInspector = read('../../src/components/board-settings/BoardVisualInspector.tsx')
  assert.match(boardInspector, /lg:max-h-\[calc\(100dvh-9\.5rem\)\]/)

  const inbox = read('../../src/app/(dashboard)/feedback/feedback-inbox-components.tsx')
  const matches = inbox.match(/suppressHydrationWarning/g) || []
  assert.ok(matches.length >= 2, 'Relative timestamps in feedback inbox must suppress hydration mismatch')

  const sidebar = read('../../src/components/sidebar.tsx')
  assert.match(sidebar, /function formatProgrammeDate[\s\S]*?timeZone:\s*'UTC'/)
})
