import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import test from 'node:test'
import {
  DEFAULT_FORM_TEMPLATE,
  FORM_TEMPLATES,
  WIDGET_BUTTON_ICON_OPTIONS,
  WIDGET_HEADER_ART_OPTIONS,
  WIDGET_STYLE_PRESETS,
} from '../../../shared/src/form-templates.ts'
import { sanitizeSavedWidgetConfig } from '../../../shared/src/widget-install.ts'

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
  for (const label of ['Feedbacks', 'Your App', 'Connect', 'Top Issues', 'Feedbacks Form', 'Board Designer', 'Updates', 'Install', 'API & AI', 'Webhooks & Sync']) {
    assert.match(sidebar, new RegExp(`label: '${label}'`))
  }
  assert.match(sidebar, /data-tour="theme-switcher"/)
  assert.match(sidebar, /<ThemeToggle collapsed=\{collapsed\}/)
})

test('right sidebar supports universal contextual guide panels with Back to Agent Dock', () => {
  const bridge = read('../../src/lib/console-context-bridge.ts')
  const rail = read('../../src/components/console-context-rail.tsx')

  for (const panelId of ['captcha-guide', 'platform-guide', 'plan-limits', 'mcp-cheatsheet']) {
    assert.match(bridge, new RegExp(panelId))
    assert.match(rail, new RegExp(panelId))
  }
  assert.match(rail, /Back to Agent Dock/)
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
  const studio = [
    read('../../src/app/(dashboard)/projects/[id]/customize-tab.tsx'),
    read('../../src/app/(dashboard)/projects/[id]/customize-tab-dropdowns.tsx'),
    read('../../src/app/(dashboard)/projects/[id]/customize-tab-templates.tsx'),
    read('../../src/app/(dashboard)/projects/[id]/customize-tab-preview-pane.tsx'),
  ].join('\n')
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
  const studio = [
    read('../../src/app/(dashboard)/projects/[id]/customize-tab.tsx'),
    read('../../src/app/(dashboard)/projects/[id]/customize-tab-dropdowns.tsx'),
    read('../../src/app/(dashboard)/projects/[id]/customize-tab-templates.tsx'),
    read('../../src/app/(dashboard)/projects/[id]/customize-tab-preview-pane.tsx'),
  ].join('\n')
  const tabs = read('../../src/app/(dashboard)/projects/[id]/project-tabs.tsx')
  const board = read('../../src/components/board-settings/BoardSettingsTabs.tsx')
  const boardCanvas = read('../../src/components/board-settings/BoardVisualCanvas.tsx')
  const boardInspector = read('../../src/components/board-settings/BoardVisualInspector.tsx')
  const boardHero = read('../../src/components/boards/BoardHero.tsx')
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
  assert.match(board, /<BoardVisualCanvas/)
  assert.match(board, /<BoardVisualInspector/)
  assert.match(boardCanvas, /onSelectSection\('hero'\)/)
  assert.match(boardCanvas, /onSelectSection\('cover'\)/)
  assert.match(boardInspector, /Hero headline/)
  assert.match(boardInspector, /Hero description/)
  assert.match(boardHero, /heroTitle/)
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
  const studio = [
    read('../../src/app/(dashboard)/projects/[id]/customize-tab.tsx'),
    read('../../src/app/(dashboard)/projects/[id]/customize-tab-templates.tsx'),
  ].join('\n')
  const install = read('../../src/app/(dashboard)/projects/[id]/install-tab.tsx')
  const home = read('../../src/app/(dashboard)/projects/[id]/project-home.tsx')

  assert.match(sidebar, /const hasPaidPlan =/)
  assert.match(sidebar, /\{!collapsed && !hasPaidPlan && \(/)
  assert.match(sidebar, /bg-\[#F386A1\].*text-\[#141414\]/)
  assert.match(sidebar, /border-l-2 border-lapis bg-lapis-soft\/75 font-medium text-lapis/)

  assert.match(globals, /--primary:\s*0\.545 0\.15 258;/)
  assert.match(globals, /--primary:\s*0\.578 0\.175 258;/)
  assert.match(globals, /--primary-foreground:\s*0\.986 0\.005 98;/)

  assert.match(badge, /accent:\s*"border-transparent bg-\[#F386A1\] text-\[#141414\]/)
  assert.match(studio, /border-primary bg-primary text-primary-foreground/)
  assert.match(install, /border border-primary bg-primary text-primary-foreground/)
  assert.match(home, /bg-primary text-primary-foreground/)
})

test('zero pure white tokens exist and dark mode uses airy graphite-slate surface ladder', () => {
  const tw = read('../../../dashboard/tailwind.config.cjs')
  const globals = read('../../src/app/globals.css')
  const widgetCss = read('../../../widget/src/styles.css')

  assert.match(tw, /white:\s*'#FAF9F5'/)
  assert.match(tw, /paper:\s*'#FAF9F5'/)

  assert.doesNotMatch(globals, /#FFFFFF|#FEFEFE/i)
  assert.doesNotMatch(globals, /:\s*1 0 0;/)
  assert.doesNotMatch(widgetCss, /#fff\b|#ffffff/i)

  assert.match(globals, /--surface-canvas:\s*0\.272 0\.010 254;/)
  assert.match(globals, /--surface-sidebar:\s*0\.252 0\.010 254;/)
  assert.match(globals, /--card:\s*0\.318 0\.010 254;/)
  assert.match(globals, /--surface-raised:\s*0\.348 0\.011 254;/)
  assert.match(globals, /--popover:\s*0\.376 0\.011 254;/)
  assert.match(globals, /--border:\s*0\.365 0\.009 254;/)
  assert.match(globals, /--muted-foreground:\s*0\.795 0\.009 254;/)
})

test('recommended bug-flight-recorder template uses #346BCB rounded pill chat rocket defaults and AI client ordering is consistent', () => {
  const bugTemplate = FORM_TEMPLATES.find((t) => t.id === 'bug-flight-recorder')
  assert.ok(bugTemplate, 'bug-flight-recorder template must exist')
  assert.equal(bugTemplate.config.primaryColor, '#346BCB')
  assert.equal(bugTemplate.config.stylePreset, 'rounded')
  assert.equal(bugTemplate.config.buttonStyle, 'pill')
  assert.equal(bugTemplate.config.buttonIcon, 'chat')
  assert.equal(bugTemplate.config.headerArt, 'rocket')

  assert.equal(WIDGET_STYLE_PRESETS[0].id, 'rounded')
  assert.equal(DEFAULT_FORM_TEMPLATE.config.primaryColor, '#346BCB')
  assert.equal(DEFAULT_FORM_TEMPLATE.config.stylePreset, 'rounded')
  assert.equal(DEFAULT_FORM_TEMPLATE.config.buttonStyle, 'pill')
  assert.equal(DEFAULT_FORM_TEMPLATE.config.buttonIcon, 'chat')
  assert.equal(DEFAULT_FORM_TEMPLATE.config.headerArt, 'rocket')

  for (const mode of ['modal', 'popover', 'drawer', 'sidebar-tab', 'inline', 'trigger'] as const) {
    assert.equal(sanitizeSavedWidgetConfig({ embedMode: mode }).embedMode, mode)
  }

  const announcement = read('../../src/components/console-announcement-bar.tsx')
  assert.match(announcement, /bg-flamingo\/30/)

  const apiDocs = [
    read('../../src/app/(dashboard)/projects/[id]/api-docs.tsx'),
    read('../../src/app/(dashboard)/projects/[id]/api-docs-snippets.ts'),
  ].join('\n')
  const claudeIdx = apiDocs.indexOf("label: 'Claude Code'")
  const chatgptIdx = apiDocs.indexOf("label: 'ChatGPT'")
  const antigravityIdx = apiDocs.indexOf("label: 'Antigravity'")
  const cursorIdx = apiDocs.indexOf("label: 'Cursor'")
  assert.ok(claudeIdx > -1 && claudeIdx < chatgptIdx && chatgptIdx < antigravityIdx && antigravityIdx < cursorIdx)

  const landingFeatures = read('../../src/components/landing-features-install.tsx')
  const lClaude = landingFeatures.indexOf("['claude', 'Claude Code")
  const lChatgpt = landingFeatures.indexOf("['chatgpt', 'ChatGPT']")
  const lAntigravity = landingFeatures.indexOf("['antigravity', 'Antigravity']")
  const lCursor = landingFeatures.indexOf("['cursor', 'Cursor']")
  assert.ok(lClaude > -1 && lClaude < lChatgpt && lChatgpt < lAntigravity && lAntigravity < lCursor)

  const shell = read('../../src/components/console-workspace-shell.tsx')
  assert.match(shell, /function shouldAutoOpenCopilot[\s\S]*?return false/)

  const installTab = read('../../src/app/(dashboard)/projects/[id]/install-tab.tsx')
  const webhooksTab = read('../../src/app/(dashboard)/projects/[id]/integrations-tab.tsx')
  const customizeTab = read('../../src/app/(dashboard)/projects/[id]/customize-tab.tsx')
  const customizePlacement = read('../../src/app/(dashboard)/projects/[id]/customize-tab-placement.tsx')
  assert.match(customizeTab, /useState<DesignerTab>\('placement'\)/)
  assert.match(customizePlacement, /sidebar-tab/)
  assert.match(customizePlacement, /popover/)
  assert.match(customizePlacement, /drawer/)
  assert.match(installTab, /aria-label="Install sections"/)
  assert.match(webhooksTab, /aria-label="Webhook sections"/)
  assert.match(apiDocs, /aria-label="API and AI sections"/)
  assert.match(customizeTab, /border-l-lapis/)
  assert.match(customizeTab, /border-l-live/)
  assert.match(customizeTab, /border-l-teal/)
  assert.match(customizeTab, /border-l-purple/)
})

test('principal 10-domain audit fixes enforce WCAG AA buttons, RLS project health, cache dedup, and calm state bars', () => {
  const button = read('../../src/components/ui/button.tsx')
  const projectsPage = read('../../src/app/(dashboard)/projects/page.tsx')
  const supabaseServer = read('../../src/lib/supabase-server.ts')
  const sidebar = read('../../src/components/sidebar.tsx')
  const boardTabs = [
    read('../../src/components/board-settings/BoardSettingsTabs.tsx'),
    read('../../src/components/board-settings/BoardVisualInspector.tsx'),
  ].join('\n')
  const embed = read('../../src/components/feedbacks-widget-script.tsx')
  const toaster = read('../../src/components/toaster.tsx')

  assert.match(button, /dark:bg-\[#3B76E1\]/)
  assert.match(button, /disabled:opacity-40/)
  assert.doesNotMatch(projectsPage, /get_owner_project_health/)
  assert.match(projectsPage, /project_embed_installations/)
  assert.match(supabaseServer, /export const getOwnedProjects = cache\(/)
  assert.match(sidebar, /feedbacks:project-selected/)
  assert.match(sidebar, /\}, \[currentUnreadProjectId\]\)/)
  assert.match(boardTabs, /role="tablist"/)
  assert.match(boardTabs, /\(isDirty \|\| saveError\)/)
  assert.match(embed, /data-feedbacks-manual-trigger/)
  assert.match(toaster, /mt-9/)
})

test('round 2 visual, mobile, CSP, billing waterfall, and widget serialization fixes hold', () => {
  const sidebar = read('../../src/components/sidebar.tsx')
  const shell = read('../../src/components/ui/workspace-shell.tsx')
  const globals = read('../../src/app/globals.css')
  const preview = read('../../src/app/(dashboard)/projects/[id]/widget-form-preview.tsx')
  const billing = read('../../src/lib/billing.ts')
  const flight = read('../../../widget/src/flight-recorder.ts')
  const nextConfig = read('../../../dashboard/next.config.js')
  const middleware = read('../../src/middleware.ts')
  const palette = read('../../src/components/command-palette.tsx')
  const rail = read('../../src/components/console-context-rail.tsx')

  assert.match(sidebar, /ThemeToggle className="hidden h-8 sm:inline-flex"/)
  assert.match(shell, /hidden text-muted-foreground sm:inline/)
  assert.match(globals, /\.no-scrollbar\s*\{/)
  assert.match(preview, /grid grid-cols-2 gap-1\.5/)
  assert.match(billing, /Promise\.all\(\[\s*getOrCreateBillingAccount\(userId, email\)/)
  assert.match(flight, /function safeSerializeArg\(/)
  assert.match(nextConfig, /optimizePackageImports:\s*\['lucide-react',\s*'motion'\]/)
  assert.match(middleware, /const dogfoodOrigin =/)
  assert.match(palette, /min-h-0 flex-1 overflow-y-auto/)
  assert.doesNotMatch(rail, /· \{context\.eyebrow\}/)
})

test('round 3 prunes 9 unused deps, replaces native selects with CustomSelect, and modularizes 4 monoliths', () => {
  const pkg = JSON.parse(read('../../../dashboard/package.json')) as { dependencies?: Record<string, string> }
  const deps = Object.keys(pkg.dependencies || {})
  for (const removed of [
    'date-fns',
    'geist',
    '@radix-ui/react-avatar',
    '@radix-ui/react-popover',
    '@radix-ui/react-select',
    '@radix-ui/react-switch',
    '@radix-ui/react-tabs',
    '@radix-ui/react-toast',
    '@radix-ui/react-tooltip',
  ]) {
    assert.equal(deps.includes(removed), false, `Expected ${removed} to be removed from package.json`)
  }

  const inboxClient = read('../../src/app/(dashboard)/feedback/feedback-inbox-client.tsx')
  const inboxScope = read('../../src/app/(dashboard)/feedback/feedback-project-scope.tsx')
  const feedbackActions = read('../../src/app/(dashboard)/feedback/[id]/feedback-actions.tsx')
  const customSelect = read('../../src/components/ui/custom-select.tsx')
  assert.match(customSelect, /role="combobox"/)
  assert.match(customSelect, /role="listbox"/)
  assert.match(inboxClient, /<CustomSelect/)
  assert.match(inboxScope, /<CustomSelect/)
  assert.match(feedbackActions, /<CustomSelect/)

  for (const rel of [
    '../../src/lib/remote-mcp-helpers.ts',
    '../../src/lib/remote-mcp-feedback-handlers.ts',
    '../../src/lib/remote-mcp-signals-handlers.ts',
    '../../src/lib/remote-mcp-resources.ts',
    '../../src/app/(dashboard)/projects/[id]/api-docs-snippets.ts',
    '../../src/app/(dashboard)/projects/[id]/api-docs-create-key-drawer.tsx',
    '../../src/app/(dashboard)/projects/[id]/api-docs-playground-drawer.tsx',
    '../../src/app/(dashboard)/projects/[id]/customize-tab-dropdowns.tsx',
    '../../src/app/(dashboard)/projects/[id]/customize-tab-templates.tsx',
    '../../src/app/(dashboard)/projects/[id]/customize-tab-preview-pane.tsx',
    '../../src/components/product-updates/ProductUpdatesPreviewAside.tsx',
  ]) {
    assert.equal(existsSync(new URL(rel, import.meta.url)), true, `Expected extracted module ${rel}`)
  }
})
