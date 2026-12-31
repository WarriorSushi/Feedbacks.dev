import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import test from 'node:test'
import {
  DEFAULT_FORM_TEMPLATE,
  FORM_TEMPLATES,
  WIDGET_BUTTON_ICON_OPTIONS,
  WIDGET_HEADER_ART_OPTIONS,
} from '../../../shared/src/form-templates.ts'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('mobile /auth renders AuthShowcaseArt banner above the sign-in form', () => {
  const auth = read('../../src/app/auth/page.tsx')
  assert.match(auth, /lg:hidden[\s\S]*?<AuthShowcaseArt/)
  assert.match(auth, /h-\[128px\]/)
})

test('ASCII art system and dashboard error boundary are wired without replacing mounted routes', () => {
  const ascii = read('../../src/components/ui/ascii-art.tsx')
  const dashboard = read('../../src/app/(dashboard)/dashboard/page.tsx')
  const errorFile = new URL('../../src/app/(dashboard)/error.tsx', import.meta.url)

  assert.match(ascii, /export function AsciiDashboardHero/)
  assert.match(ascii, /export function AsciiLoader/)
  assert.match(ascii, /export function AsciiEmptyArt/)
  assert.match(dashboard, /<AsciiDashboardHero/)
  assert.equal(existsSync(errorFile), true)
})

test('simple 3rd-grade sidebar nav, icon-only ThemeToggle in footer, and system default theme', () => {
  const sidebar = read('../../src/components/sidebar.tsx')
  const layout = read('../../src/app/layout.tsx')

  assert.match(layout, /defaultTheme="system"/)
  for (const label of ['Feedback', 'Your App', 'Connect', 'Top Issues', 'Feedback Form', 'Updates', 'Install', 'API & AI', 'Webhooks']) {
    assert.match(sidebar, new RegExp(`label: '${label}'`))
  }
  assert.match(sidebar, /data-tour="theme-switcher"/)
  assert.match(sidebar, /<ThemeToggle collapsed=\{collapsed\}/)
})

test('right sidebar supports universal contextual guide panels with Back to Copilot', () => {
  const bridge = read('../../src/lib/console-context-bridge.ts')
  const rail = read('../../src/components/console-context-rail.tsx')

  for (const panelId of ['captcha-guide', 'platform-guide', 'plan-limits', 'mcp-cheatsheet']) {
    assert.match(bridge, new RegExp(panelId))
    assert.match(rail, new RegExp(panelId))
  }
  assert.match(rail, /Back to Copilot/)
})

test('/projects/new has 2-col live preview, platform guide link, default template, validation, and Plan Limit modal', () => {
  const page = read('../../src/app/(dashboard)/projects/new/page.tsx')

  assert.match(page, /WidgetFormPreview/)
  assert.match(page, /How are these different\?/)
  assert.match(page, /openContextSidebarPanel\('platform-guide'\)/)
  assert.match(page, /DEFAULT_FORM_TEMPLATE/)
  assert.match(page, /role="dialog"/)
  assert.match(page, /Reset to default/)
})

test('widget two-tone branding, custom launcher icons, 13 header arts, and template invariants hold', () => {
  const widget = read('../../../widget/src/widget.ts')
  const styles = read('../../../widget/src/styles.css')
  const preview = read('../../src/app/(dashboard)/projects/[id]/widget-form-preview.tsx')

  assert.equal(FORM_TEMPLATES.length, 12)
  assert.equal(DEFAULT_FORM_TEMPLATE.id, 'default')
  assert.equal(WIDGET_BUTTON_ICON_OPTIONS.length, 9)
  assert.equal(WIDGET_BUTTON_ICON_OPTIONS[0]?.id, 'none')
  assert.equal(WIDGET_HEADER_ART_OPTIONS.length, 13)

  assert.match(widget, /fb-b-p/)
  assert.match(widget, /fb-b-d/)
  assert.match(widget, /--fb-pink/)
  assert.match(widget, /--fb-dev/)
  assert.match(styles, /\.fb-b-p\{color:var\(--fb-pink,#d94d73\)\}/)
  assert.match(styles, /\.fb-b-d\{color:var\(--fb-dev,#111827\)\}/)

  assert.match(preview, /#D94D73/)
  assert.match(preview, /#F386A1/)
  assert.match(preview, /function LauncherIcon/)
})

test('Form Studio exposes clickable color picker, visual dropdowns, Use default, and encrypted CAPTCHA panel', () => {
  const studio = read('../../src/app/(dashboard)/projects/[id]/customize-tab.tsx')
  const route = read('../../src/app/api/projects/[id]/captcha-secret/route.ts')
  const feedback = read('../../src/app/api/feedback/route.ts')

  assert.match(studio, /Pipette/)
  assert.match(studio, /Pick/)
  assert.match(studio, /function VisualDropdown/)
  assert.match(studio, /id="launcher-style-picker"/)
  assert.match(studio, /id="launcher-icon-picker"/)
  assert.match(studio, /id="header-art-picker"/)
  assert.match(studio, /Use default/)
  assert.match(studio, /How to get a site key\?/)
  assert.match(studio, /openContextSidebarPanel\('captcha-guide'\)/)
  assert.match(studio, /\/api\/projects\/\$\{project\.id\}\/captcha-secret/)
  assert.match(studio, /Managed hCaptcha active/)

  assert.match(route, /saveProjectCaptchaSecret/)
  assert.match(route, /deleteProjectCaptchaSecret/)
  assert.match(route, /getProjectCaptchaSecretStatus/)
  assert.match(feedback, /getProjectCaptchaSecret/)
})

test('Stripe-inspired /docs includes Cmd+K search, Quickstart Path Grid, DocsToc, DocsHelpful, and lapis active nav', () => {
  const client = read('../../src/app/docs/docs-client.tsx')
  const page = read('../../src/app/docs/[[...slug]]/page.tsx')

  assert.match(client, /event\.key\.toLowerCase\(\) === 'k'/)
  assert.match(client, /export function DocsToc/)
  assert.match(client, /export function DocsHelpful/)
  assert.match(client, /IntersectionObserver/)

  assert.match(page, /border-lapis bg-lapis-soft\/70/)
  assert.match(page, /5-Minute Website Install/)
  assert.match(page, /Mobile SDKs/)
  assert.match(page, /Remote MCP & AI Agents/)
  assert.match(page, /REST API & Webhooks/)
  assert.match(page, /<DocsToc/)
  assert.match(page, /<DocsHelpful/)
  assert.match(page, /min read/)
})

test('ASCII art cards use pure box-drawing monospace font, container-query sizing, equal box widths, and safe note breakpoints', () => {
  const css = read('../../src/app/globals.css')
  const hero = read('../../src/components/landing-yc-hero.tsx')
  const ascii = read('../../src/components/ui/ascii-art.tsx')

  const asciiRule = css.match(/\.lp-fnode-ascii\s*\{[\s\S]*?\}/)?.[0] || ''
  assert.ok(asciiRule, '.lp-fnode-ascii rule must exist')
  assert.doesNotMatch(asciiRule, /--font-space-mono/)
  assert.match(asciiRule, /overflow:\s*hidden/)
  assert.match(asciiRule, /cqi/)
  assert.match(asciiRule, /font-variant-ligatures:\s*none/)
  assert.match(css, /\.lp-fnode\s*\{[\s\S]*?container-type:\s*inline-size/)
  assert.match(css, /@media\s*\(max-width:\s*1140px\)\s*\{\s*\.lp-flow-sketch-note\s*\{\s*display:\s*none/)
  assert.match(ascii, /ascii-art-box/)

  for (const [label, source] of [['landing-yc-hero.tsx', hero], ['ascii-art.tsx', ascii]] as const) {
    const lines = source.split('\n')
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('\u250C')) {
        const box: number[] = []
        let j = i
        while (j < lines.length) {
          const m = lines[j].match(/[\u250C\u2502\u2514].*[\u2510\u2502\u2518]/)
          if (m) box.push([...m[0]].length)
          if (lines[j].includes('\u2514')) break
          j++
        }
        assert.equal(new Set(box).size, 1, `Uneven ASCII box line lengths in ${label} at line ${i + 1}: ${box.join(',')}`)
        i = j
      }
    }
  }
})

test('portal dropdowns, compact studio header, Lapis buttons, top-center toasts, unsaved guard, and board intro preview', () => {
  const studio = read('../../src/app/(dashboard)/projects/[id]/customize-tab.tsx')
  const tabs = read('../../src/app/(dashboard)/projects/[id]/project-tabs.tsx')
  const board = read('../../src/components/board-settings/BoardSettingsTabs.tsx')
  const boardIntro = read('../../src/components/board-settings/PublicBoardIntroPreview.tsx')
  const button = read('../../src/components/ui/button.tsx')
  const toaster = read('../../src/components/toaster.tsx')
  const guard = read('../../src/components/unsaved-changes-guard.tsx')
  const sidebar = read('../../src/components/sidebar.tsx')
  const widget = read('../../../widget/src/widget.ts')
  const preview = read('../../src/app/(dashboard)/projects/[id]/widget-form-preview.tsx')

  assert.match(studio, /createPortal\(/)
  assert.match(studio, /overflow-visible/)
  assert.match(studio, /<UnsavedChangesGuard/)
  assert.match(studio, /Instant local preview/)
  assert.doesNotMatch(tabs, /activeStep="customize"/)
  assert.match(tabs, /<UnsavedChangesGuard/)
  assert.match(board, /<UnsavedChangesGuard/)
  assert.match(board, /<PublicBoardIntroPreview/)
  assert.match(boardIntro, /fb_board_oriented:/)
  assert.match(button, /bg-\[#346BCB\]/)
  assert.match(toaster, /top-3/)
  assert.match(toaster, /-translate-x-1\/2/)
  assert.match(guard, /role="dialog"/)
  assert.match(guard, /Discard &amp; leave/)
  assert.match(guard, /Save &amp; leave/)
  assert.match(sidebar, /window\.location\.assign\(target\)/)
  assert.match(widget, /bi === 'none'/)
  assert.match(preview, /config\.buttonIcon === 'none'/)
})

test('paid users do not see persistent sidebar plan card, unread badge is Flamingo Pink, and dashboard primary is Lapis Blue', () => {
  const sidebar = read('../../src/components/sidebar.tsx')
  const globals = read('../../src/app/globals.css')
  const badge = read('../../src/components/ui/badge.tsx')
  const studio = read('../../src/app/(dashboard)/projects/[id]/customize-tab.tsx')
  const install = read('../../src/app/(dashboard)/projects/[id]/install-tab.tsx')
  const home = read('../../src/app/(dashboard)/projects/[id]/project-home.tsx')

  assert.match(sidebar, /const hasPaidPlan =/)
  assert.match(sidebar, /\{!collapsed && !hasPaidPlan && \(/)
  assert.match(sidebar, /bg-\[#F386A1\].*text-\[#141414\]/)
  assert.match(sidebar, /border-l-2 border-lapis bg-lapis-soft\/75 font-medium text-lapis/)

  assert.match(globals, /--primary:\s*0\.545 0\.15 258;/)
  assert.match(globals, /--primary:\s*0\.635 0\.15 258;/)
  assert.match(globals, /--primary-foreground:\s*0\.986 0\.005 98;/)

  assert.match(badge, /accent:\s*"border-transparent bg-\[#F386A1\] text-\[#141414\]/)
  assert.match(studio, /border-lapis bg-lapis text-white/)
  assert.match(install, /border border-lapis bg-lapis text-white/)
  assert.match(home, /bg-lapis text-white/)
})

test('zero pure white tokens exist and dark mode uses lifted lapis-slate surface ladder', () => {
  const tw = read('../../../dashboard/tailwind.config.cjs')
  const globals = read('../../src/app/globals.css')
  const widgetCss = read('../../../widget/src/styles.css')

  assert.match(tw, /white:\s*'#FAF9F5'/)
  assert.match(tw, /paper:\s*'#FAF9F5'/)

  assert.doesNotMatch(globals, /#FFFFFF|#FEFEFE/i)
  assert.doesNotMatch(globals, /:\s*1 0 0;/)
  assert.doesNotMatch(widgetCss, /#fff\b|#ffffff/i)

  assert.match(globals, /--surface-canvas:\s*0\.245 0\.015 258;/)
  assert.match(globals, /--surface-sidebar:\s*0\.262 0\.015 258;/)
  assert.match(globals, /--card:\s*0\.292 0\.016 258;/)
  assert.match(globals, /--surface-raised:\s*0\.318 0\.016 258;/)
  assert.match(globals, /--popover:\s*0\.332 0\.017 258;/)
  assert.match(globals, /--border:\s*0\.405 0\.016 258;/)
  assert.match(globals, /--muted-foreground:\s*0\.795 0\.012 256;/)
})
