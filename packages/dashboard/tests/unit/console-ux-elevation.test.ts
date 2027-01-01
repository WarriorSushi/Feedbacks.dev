import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('sidebar uses Feedbacks / Your App / Connect IA with inline board link and bottom Project Settings', () => {
  const sidebar = read('../../src/components/sidebar.tsx')

  assert.match(sidebar, /label: 'Feedbacks'/)
  assert.match(sidebar, /label: 'Your App'/)
  assert.match(sidebar, /label: 'Connect'/)
  assert.match(sidebar, /label: 'Feedbacks Form'/)
  assert.match(sidebar, /label: 'Board Designer'/)
  assert.match(sidebar, /label: 'Manage'/)
  assert.match(sidebar, /const liveBoardSlug = isBoardRow && currentProject \? boardSlugs\[currentProject\.id\] : undefined/)
  assert.match(sidebar, /aria-label=\{`View live board \(\/p\/\$\{liveBoardSlug\}\)`\}/)
  assert.match(sidebar, /label: 'Project Settings',[\s\S]*icon: SlidersHorizontal/)
  assert.doesNotMatch(sidebar, /LayoutDashboard/)
  assert.match(sidebar, /Upgrade[\s\S]*ArrowUpRight/)
})

test('topbar exposes labeled Agent Dock trigger with live dot and Cmd+. shortcut', () => {
  const topbar = read('../../src/components/dashboard-topbar.tsx')
  const shell = read('../../src/components/console-workspace-shell.tsx')

  assert.match(topbar, /Agent Dock/)
  assert.match(topbar, /⌘\./)
  assert.match(topbar, /bg-live/)
  assert.match(topbar, /dispatchOpenShortcutsModal/)
  assert.match(shell, /fb_console_copilot_pref_v3/)
  assert.match(shell, /event\.key === '\.'/)
  assert.match(shell, /subscribeRightDrawerState/)
  assert.match(shell, /min-width: 1280px/)
  assert.match(shell, /if \(pathname\.includes\('\/feedback-form'\)\) return false/)
})

test('AI Copilot rail docks at xl:, removes duplicate templates, auto-fills key, and adds live test + changelog draft', () => {
  const rail = read('../../src/components/console-context-rail.tsx')
  const apiDocs = read('../../src/app/(dashboard)/projects/[id]/api-docs.tsx')

  assert.match(rail, /xl:block xl:w-\[308px\]/)
  assert.match(rail, /xl:hidden/)
  assert.doesNotMatch(rail, /Quick Form Templates/)
  assert.match(rail, /Draft changelog from shipped/)
  assert.match(rail, /subscribeConsoleActiveApiKey/)
  assert.match(rail, /Key filled/)
  assert.match(rail, /SendTestFeedbackButton/)
  assert.match(rail, /embed-status/)
  assert.match(rail, /setPendingChangelogDraft/)
  assert.match(apiDocs, /publishConsoleActiveApiKey/)
  assert.match(apiDocs, /searchParams\.get\('newKey'\)/)
  assert.match(apiDocs, /searchParams\.get\('playground'\)/)
})

test('command palette includes instant actions and deep-link setting shortcuts', () => {
  const palette = read('../../src/components/command-palette.tsx')
  const layout = read('../../src/app/(dashboard)/layout.tsx')
  const modal = read('../../src/components/keyboard-shortcuts-modal.tsx')

  assert.match(palette, /Instant Actions/)
  assert.match(palette, /Settings & Deep Links/)
  assert.match(palette, /Copy Publishable Key/)
  assert.match(palette, /Copy Website Embed Snippet/)
  assert.match(palette, /Copy Remote MCP Endpoint/)
  assert.match(palette, /Send Live Test Feedback/)
  assert.match(palette, /Toggle Agent Dock Rail/)
  assert.match(palette, /#origin-restriction/)
  assert.match(palette, /#delete-project/)
  assert.match(palette, /\?tab=templates/)
  assert.match(palette, /\?platform=mobile/)
  assert.match(palette, /dispatchOpenShortcutsModal/)
  assert.match(layout, /<KeyboardShortcutsModal \/>/)
  assert.match(modal, /Keyboard shortcuts/)
  assert.match(modal, /event\.key === '\?'/)
})

test('authenticated test-feedback endpoint enforces auth, project ownership, frozen state, and atomic quota', () => {
  const route = read('../../src/app/api/projects/[id]/test-feedback/route.ts')
  const button = read('../../src/components/send-test-feedback-button.tsx')

  assert.match(route, /getRequestUser\(\)/)
  assert.match(route, /\.eq\('owner_user_id', user\.id\)/)
  assert.match(route, /plan_frozen_at/)
  assert.match(route, /insertFeedbackWithAtomicQuota/)
  assert.match(route, /recordActivationMilestone/)
  assert.match(route, /buildAgentFixPacket/)
  assert.match(route, /customer_mrr_cents: 240000/)
  assert.match(button, /\/test-feedback/)
  assert.match(button, /feedbacks:unread-count-changed/)
})

test('selectable option cards and clickable rows show explicit interactive affordances', () => {
  const updatesOnboarding = read('../../src/components/product-updates/UpdatesOnboarding.tsx')
  const newProject = read('../../src/app/(dashboard)/projects/new/page.tsx')
  const customize = read('../../src/app/(dashboard)/projects/[id]/customize-tab.tsx')
  const updatesOverview = read('../../src/components/product-updates/ProductUpdatesOverview.tsx')
  const projects = read('../../src/app/(dashboard)/projects/page.tsx')
  const signals = read('../../src/app/(dashboard)/signals/signals-client.tsx')

  assert.match(updatesOnboarding, /rounded-full border/)
  assert.match(updatesOnboarding, /active:scale-\[0\.99\]/)
  assert.match(newProject, /rounded-full border/)
  assert.match(newProject, /active:scale-\[0\.99\]/)
  assert.match(customize, /active:scale-\[0\.99\]/)
  assert.match(updatesOverview, /group-hover:translate-x-0\.5/)
  assert.match(projects, /group-hover:translate-x-0\.5/)
  assert.match(signals, /border-l-lapis/)
  assert.match(signals, /group-hover:translate-x-0\.5/)
})
