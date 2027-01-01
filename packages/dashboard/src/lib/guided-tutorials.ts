export type GuidedTutorialId =
  | 'navigation'
  | 'create-project'
  | 'customize-form'
  | 'install-widget'
  | 'triage-inbox'
  | 'publish-board'
  | 'connect-routing'
  | 'connect-agents'

export interface GuidedTutorialStep {
  title: string
  body: string
  href: string
  target: string
  tip?: string
}

export interface GuidedTutorialDefinition {
  id: GuidedTutorialId
  title: string
  description: string
  steps: GuidedTutorialStep[]
}

export interface GuidedTutorialProgress {
  stepIndex: number
  completedAt?: string
  dismissedAt?: string
}

export const GUIDED_TUTORIAL_PROGRESS_KEY = 'feedbacks-guided-tutorial-progress'

export const GUIDED_TUTORIALS: GuidedTutorialDefinition[] = [
  {
    id: 'navigation',
    title: 'Guided product onboarding',
    description: 'Learn the complete feedback loop, then put it into practice with your first project.',
    steps: [
      {
        title: 'Your feedback engine at a glance',
        body: 'feedbacks.dev collects user feedback with automatic Flight-Recorder errors and screenshots, clusters high-MRR Top Issues, and lets you or your AI coding agent close the loop.',
        href: '/dashboard',
        target: '[data-tour="nav-dashboard"]',
        tip: 'Expand any sidebar menu (Inbox, Feedback Form, Public Board, Updates, API & AI) to jump straight to a sub-panel.',
      },
      {
        title: 'Switch or add projects here',
        body: 'Each web or mobile app is a project with its own Form Designer, Inbox, Public Board Studio, Updates, and Remote MCP key.',
        href: '/dashboard',
        target: '[data-tour="project-switcher"]',
        tip: 'Check the active project here before copying install snippets or MCP configs.',
      },
      {
        title: 'Meet Agent Dock (⌘.)',
        body: 'Click the dotted Agent Dock button in the top-right any time to connect Claude Code, Codex, Claude Desktop, Antigravity, or Cursor via Remote MCP (36 live tools).',
        href: '/dashboard',
        target: '[data-tour="agent-dock-trigger"]',
        tip: 'Use Agent Dock to grab 1-click MCP setup commands and page-aware prompts that triage bugs, style your board, or ship release notes.',
      },
      {
        title: 'Switch Light, Dark, or System theme',
        body: 'Toggle crisp warm-paper Light mode or airy Graphite Dark mode for your console without changing what your end users see.',
        href: '/dashboard',
        target: '[data-tour="theme-switcher"]',
        tip: 'Your theme preference stays synced across landing, docs, and dashboard.',
      },
      {
        title: 'Step 1 of Form Designer: Placement',
        body: 'Pick from 6 live placement modes (Floating Modal, Corner Popover, Side Drawer, Edge Tab, Inline Section, or Custom Trigger), then click Save & next to step through the studio.',
        href: '/projects/{projectId}/feedback-form',
        target: '[data-tour="widget-placement"]',
        tip: 'Floating Modal is the fastest default; every change syncs over the air to your 20 KB widget.',
      },
      {
        title: 'Step 2 & 3: Styles, Ultra Minimal & Templates',
        body: 'Choose from 8 surface styles including Ultra Minimal and 12 curated templates, set your accent color, and tune launcher copy without touching code.',
        href: '/projects/{projectId}/feedback-form',
        target: '[data-tour="widget-appearance"]',
        tip: 'Your AI agent can also restyle the widget remotely via the configure_feedback_form MCP tool.',
      },
      {
        title: 'Step 4: Copy & Custom Fields',
        body: 'Tailor the prompt copy and add up to 3 custom fields so bug reports and feature requests arrive with structured product context.',
        href: '/projects/{projectId}/feedback-form',
        target: '[data-tour="widget-content"]',
        tip: 'Keep required fields minimal so users submit in seconds.',
      },
      {
        title: 'Screenshots, Attachments & Anti-Spam',
        body: 'Enable viewport screenshots, Flight-Recorder console logs, and Cloudflare Turnstile or hCaptcha protection against automated spam.',
        href: '/projects/{projectId}/feedback-form',
        target: '[data-tour="widget-protection"]',
        tip: 'Public boards also support invisible Cloudflare Turnstile / hCaptcha verification automatically.',
      },
      {
        title: 'Live Interactive Preview',
        body: 'Test desktop/mobile and light/dark states live on the right before hitting Save & publish on Step 4.',
        href: '/projects/{projectId}/feedback-form',
        target: '[data-tour="widget-preview"]',
        tip: 'Use Cmd+S anytime to save your current step.',
      },
      {
        title: 'Install once for Web or Mobile',
        body: 'Pick HTML, React, Next.js, Vue, WordPress, React Native, Flutter, SwiftUI, or Jetpack Compose. Install once in your root layout.',
        href: '/projects/{projectId}/install',
        target: '[data-tour="install-platforms"]',
        tip: 'Every future form or changelog change syncs remotely without redeploying your snippet.',
      },
      {
        title: 'Copy snippet and verify live',
        body: 'Paste the 20 KB embed snippet, trigger one test submission, and watch it land in your Inbox with full URL, device, and error telemetry.',
        href: '/projects/{projectId}/install',
        target: '[data-tour="install-code"]',
        tip: 'You can also send a 1-click sample bug right from Agent Dock.',
      },
      {
        title: 'Triage Inbox & MRR Top Issues',
        body: 'Filter by Unread, Bugs, Ideas, or Public on Board directly from the sidebar or filter bar. Pair Inbox with Top Issues to rank work by paying customer MRR.',
        href: '/feedback',
        target: '[data-tour="inbox-filters"]',
        tip: 'Click any item to copy an Agent Fix Spec straight into Claude Code, Codex, or Cursor.',
      },
      {
        title: 'Act on every feedback item fast',
        body: 'Inspect screenshots, console errors, and customer identity in one view, then update status or mark items public for customer upvoting.',
        href: '/feedback',
        target: '[data-tour="inbox-list"]',
        tip: 'Use keyboard shortcuts (?) to triage rapidly without leaving your keyboard.',
      },
      {
        title: 'Design your Public Board visually',
        body: 'Click directly on any block in Public Board Studio (1. Blocks -> 2. Hero -> 3. Cover -> 4. Access), upload your logo, pick from 30 museum paintings, and drag to reposition your cover.',
        href: '/projects/{projectId}/board',
        target: '[data-tour="nav-boards"]',
        tip: 'Toggle Desktop/Mobile and Light/Dark inside the dark drafting stage before publishing.',
      },
      {
        title: 'Close the loop with Release Notes',
        body: 'Draft a What’s New update in 1 click from shipped feedback and broadcast it to board subscribers by email and inside your widget.',
        href: '/projects/{projectId}/release-notes',
        target: '[data-tour="nav-updates"]',
        tip: 'Published updates automatically sync to your Public Board Changelog tab.',
      },
      {
        title: 'Automate with Webhooks & Closed-Loop Sync',
        body: 'Route urgent feedback to Slack, Discord, GitHub, or Linear webhooks so closing an issue drafts a release note automatically.',
        href: '/projects/{projectId}/integrations',
        target: '[data-tour="integration-endpoint"]',
        tip: 'Every webhook is SSRF-hardened with signed timestamps and delivery logs.',
      },
      {
        title: 'Ready to ship faster with users & agents',
        body: 'You now know the full loop: 4-step Form Designer, Public Board Studio, MRR Top Issues, Release Notes, and Agent Dock (36 MCP tools).',
        href: '/dashboard',
        target: '[data-tour="dashboard-capabilities"]',
        tip: 'Press ⌘. anytime to open Agent Dock and connect your IDE agent.',
      },
    ],
  },
  {
    id: 'create-project',
    title: 'Create a project',
    description: 'Learn what a project is and where to create one.',
    steps: [
      { title: 'Your projects', body: 'A project is one app or website. Feedback, install settings, integrations, and a public board stay grouped here.', href: '/projects', target: '[data-tour="project-surface"]' },
      { title: 'Start a project', body: 'Use New Project when you are ready. The only required field is a name your team recognizes.', href: '/projects', target: '[data-tour="new-project"]' },
      { title: 'Name it clearly', body: 'Enter the product or site name. A domain is optional and can be added later.', href: '/projects/new', target: '[data-tour="project-create-form"]' },
      { title: 'Choose the first product', body: 'Start by collecting feedback, showing updates to users, or both. This lesson will not create anything for you.', href: '/projects/new', target: '[data-tour="project-create-submit"]' },
    ],
  },
  {
    id: 'customize-form',
    title: 'Customize the feedback form',
    description: 'Choose placement, fields, labels, and preview the result.',
    steps: [
      { title: 'Feedback form', body: 'Change placement, wording, fields, and anti-spam settings remotely.', href: '/projects/{projectId}/feedback-form', target: '[data-tour="nav-feedback-form"]' },
      { title: 'Remote configuration', body: 'Choose placement, labels, color, and optional fields, then save once to update every installed embed.', href: '/projects/{projectId}/feedback-form', target: '[data-tour="widget-settings"]' },
      { title: 'Live preview', body: 'Preview the form before publishing the remote configuration.', href: '/projects/{projectId}/feedback-form', target: '[data-tour="widget-preview"]' },
    ],
  },
  {
    id: 'install-widget',
    title: 'Install and verify',
    description: 'Find the right snippet and confirm one real submission.',
    steps: [
      { title: 'Open Embed installation', body: 'Add the stable embed once. Form and release-note changes are managed remotely afterward.', href: '/projects/{projectId}/install', target: '[data-tour="setup-progress"]' },
      { title: 'Choose your platform', body: 'Website is the default. Choose WordPress, React, Next.js, or Vue only when that matches your app shell.', href: '/projects/{projectId}/install', target: '[data-tour="install-platforms"]' },
      { title: 'Copy the generated code', body: 'This section shows the exact snippet or explains when a fresh project key is needed. Paste generated code once in the shared page or app shell.', href: '/projects/{projectId}/install', target: '[data-tour="install-code"]' },
      { title: 'Send one known-good test', body: 'Use hosted verification after installing, then confirm the item appears in the project inbox.', href: '/projects/{projectId}/verify', target: '[data-tour="verify-guide"]' },
    ],
  },
  {
    id: 'triage-inbox',
    title: 'Triage the inbox',
    description: 'Understand search, filters, read state, and workflow status.',
    steps: [
      { title: 'Find the right signal', body: 'Search message text or narrow the inbox by tag before changing workflow state.', href: '/feedback', target: '[data-tour="inbox-search"]' },
      { title: 'Use filters', body: 'Unread is a reading state. New, Reviewed, Planned, In Progress, and Closed are workflow decisions.', href: '/feedback', target: '[data-tour="inbox-filters"]' },
      { title: 'Open an item', body: 'Each row shows source, project, status, tags, rating, and time. Opening it marks it read but does not change its status.', href: '/feedback', target: '[data-tour="inbox-first-item"]' },
    ],
  },
  {
    id: 'publish-board',
    title: 'Publish a public board',
    description: 'Configure, publish, preview, and manage a project board.',
    steps: [
      { title: 'Selected project board', body: 'This page follows the project selected in the sidebar. Draft boards stay private until you publish them.', href: '/dashboard/boards?project={projectId}', target: '[data-tour="owner-boards-summary"]' },
      { title: 'Board settings', body: 'Open a project board to set its name, visibility, categories, submissions, and directory listing.', href: '/projects/{projectId}/board', target: '[data-tour="nav-boards"]' },
      { title: 'Preview before sharing', body: 'After publishing, use Preview to inspect the selected project’s public experience.', href: '/dashboard/boards?project={projectId}', target: '[data-tour="owner-board-list"]' },
    ],
  },
  {
    id: 'connect-routing',
    title: 'Connect routing',
    description: 'Send selected project feedback into an existing team workflow.',
    steps: [
      { title: 'Check the current project', body: 'Integrations use the project selected at the top of the sidebar. Switch it here before opening routing.', href: '/dashboard', target: '[data-tour="project-switcher"]' },
      { title: 'Open Webhooks', body: 'Webhooks stays scoped to the project selected in the sidebar.', href: '/projects/{projectId}/integrations', target: '[data-tour="nav-integrations"]' },
      { title: 'Add and test an endpoint', body: 'Choose Slack, Discord, GitHub, or a generic webhook. Save it, send a test, then check delivery history.', href: '/projects/{projectId}/integrations', target: '[data-tour="integration-endpoint"]' },
    ],
  },
  {
    id: 'connect-agents',
    title: 'Connect AI agents (Agent Dock & MCP)',
    description: 'Connect Claude Code, Codex, Claude Desktop, Antigravity, or Cursor in 60 seconds.',
    steps: [
      { title: 'Open Agent Dock (⌘.)', body: 'Click the dotted Agent Dock button in the top bar anytime to grab 1-click MCP setup commands and page-aware prompts.', href: '/dashboard', target: '[data-tour="agent-dock-trigger"]' },
      { title: 'Create a scoped API key', body: 'Generate a scoped key in API & AI. Your key auto-fills inside Agent Dock for Claude Code, ChatGPT, Antigravity, Cursor, Codex, and Claude Desktop.', href: '/projects/{projectId}/api', target: '[data-tour="nav-api"]' },
      { title: 'Run your first MCP action', body: 'Ask your IDE agent to list top MRR bugs, restyle your feedback form, or publish a changelog without leaving your editor.', href: '/projects/{projectId}/api?playground=1', target: '[data-tour="nav-api"]' },
    ],
  },
]

export function getGuidedTutorial(id: string | null | undefined) {
  return GUIDED_TUTORIALS.find((tutorial) => tutorial.id === id) || null
}

export function usesBuiltInTutorialWorkspace(id: string | null | undefined) {
  return id === 'navigation'
}

export function isUsableTutorialProjectId(projectId?: string) {
  return Boolean(projectId && !['new', 'undefined', 'null'].includes(projectId))
}

export function resolveTutorialHref(href: string, projectId?: string) {
  if (!href.includes('{projectId}')) return href
  return isUsableTutorialProjectId(projectId)
    ? href.replace('{projectId}', projectId!)
    : '/projects/new'
}

export function withTutorialContext(href: string, tutorialId: GuidedTutorialId, stepIndex: number) {
  const [pathname, query = ''] = href.split('?')
  const search = new URLSearchParams(query)
  search.set('guidedTour', tutorialId)
  search.set('tourStep', String(stepIndex))
  return `${pathname}?${search.toString()}`
}
