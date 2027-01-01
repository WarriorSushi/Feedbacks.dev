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
  assert.match(src, /document\.body\.style\.overflow = 'hidden'/)
  assert.match(src, /max-h-\[calc\(100dvh-2rem\)\]/)
  assert.match(src, /overflow-y-auto/)
  assert.match(src, /z-\[115\]/)
})
