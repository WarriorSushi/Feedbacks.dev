export type DocsBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; id: string; title: string }
  | { type: 'steps'; items: Array<{ title: string; body: string }> }
  | { type: 'list'; items: string[] }
  | { type: 'code'; label: string; language: string; code: string }
  | { type: 'callout'; tone: 'note' | 'warning' | 'success'; title: string; body: string }
  | { type: 'table'; columns: string[]; rows: string[][] }

export interface DocsPage {
  slug: string
  category: 'Start' | 'Install' | 'Use feedback' | 'Developers' | 'Operate'
  title: string
  description: string
  blocks: DocsBlock[]
}

export const DOCS_REVISION = '2027-01-02'

const websiteSnippet = `<div data-feedbacks-host="YOUR_PROJECT_KEY"></div>

<script
  src="https://app.feedbacks.dev/widget/latest.js"
  data-project="YOUR_PROJECT_KEY"
  defer
></script>`

const apiRequest = `curl https://app.feedbacks.dev/api/v1/feedback \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: YOUR_PROJECT_API_KEY" \\
  -d '{
    "message": "Export gets stuck at 90%",
    "type": "bug",
    "priority": "high",
    "tags": ["export"],
    "url": "https://example.com/reports"
  }'`

export const DOCS_PAGES: DocsPage[] = [
  {
    slug: 'overview', category: 'Start', title: 'Documentation',
    description: 'Complete developer docs for feedbacks.dev: ~20 KB gzip Flight-Recorder widget, 8 surface styles, 12 Form Studio templates, Capture Links, Switcher Importer, Mobile SDK helpers, REST API v1, and 36-tool OAuth 2.1 Remote MCP.',
    blocks: [
      { type: 'heading', id: 'fast-path', title: 'The fast path' },
      { type: 'steps', items: [
        { title: 'Create a project', body: 'A project is one app or website. It owns the widget configuration, feedback inbox, integrations, API key, and public board.' },
        { title: 'Install once', body: 'Paste the stable Website snippet into the shared page shell, footer, or tag manager used by the whole product.' },
        { title: 'Manage remotely', body: 'Change the form or publish product updates to users from the dashboard without replacing the snippet.' },
        { title: 'Verify one submission', body: 'Use hosted verification, then send feedback from the real page and confirm both items reach the inbox.' },
      ] },
      { type: 'callout', tone: 'success', title: 'A successful first install has one proof', body: 'A known test message appears in the correct project inbox with its page URL and browser context.' },
      { type: 'heading', id: 'choose-path', title: 'Choose the path you need' },
      { type: 'table', columns: ['Goal', 'Start here'], rows: [
        ['Add the in-product form (12 templates, ~20 KB gzip)', 'Quickstart, then Website installation'],
        ['Share a zero-install bug capture link or migrate from Canny/Featurebase', 'Quickstart (Capture Links & Switcher Importer)'],
        ['Use React, Next.js, Vue, or WordPress', 'Framework installation'],
        ['Add native iOS, Android, React Native, or Flutter', 'Mobile apps (iOS & Android)'],
        ['Connect AI agents & chatbots (36 MCP tools + OAuth 2.1)', 'Hosted Remote MCP (36 tools)'],
        ['Send feedback from a backend or script', 'REST API'],
        ['Publish requests, JWT SSO, or private boards', 'Public boards'],
        ['Auto-ship from GitHub, Linear, Jira, or Slack', 'Webhooks and routing'],
        ['Diagnose an install', 'Verification and troubleshooting'],
      ] },
    ],
  },
  {
    slug: 'quickstart', category: 'Start', title: 'Quickstart',
    description: 'Go from an empty account to a verified feedback submission in a few minutes.',
    blocks: [
      { type: 'heading', id: 'create', title: '1. Create the project' },
      { type: 'paragraph', text: 'Open Projects, choose New Project, and use the name your team already uses for the product. The domain is optional. Creating the project opens the recommended Install workspace.' },
      { type: 'heading', id: 'install', title: '2. Paste the generated snippet' },
      { type: 'code', label: 'HTML', language: 'html', code: websiteSnippet },
      { type: 'callout', tone: 'warning', title: 'Use the generated project key', body: 'YOUR_PROJECT_KEY is a placeholder. Copy the complete snippet from your project Install tab. Never put a private REST API key in browser code.' },
      { type: 'heading', id: 'verify', title: '3. Verify both environments' },
      { type: 'steps', items: [
        { title: 'Run hosted verification', body: 'This confirms the saved form and browser-safe project key work independently of your website.' },
        { title: 'Open your real page', body: 'Load the page where you installed the snippet and submit a message you can recognize.' },
        { title: 'Check the inbox', body: 'Confirm the message, project, URL, and browser context. Opening it marks it read without changing workflow status.' },
      ] },
      { type: 'heading', id: 'customize', title: '4. Customize remotely' },
      { type: 'paragraph', text: 'Choose floating button, custom trigger, or inline form from Feedback form. Save placement, fields, labels, colors, screenshots, attachments, and captcha settings without replacing the installed snippet.' },
      { type: 'heading', id: 'next', title: '5. Add only what you need next' },
      { type: 'list', items: [
        'Share a Zero-Install Capture Link (/report/<token>) from Install -> Capture Links so QA, support, or VIP customers can paste/drop screenshots with automatic viewport and browser context before you even embed a script.',
        'Import existing posts, vote counts, statuses, and voter emails in 1 click from Canny JSON/CSV, Featurebase CSV, or GitHub Issues using Import in Feedbacks Inbox.',
        'Connect Claude Code, Cursor, ChatGPT, or Antigravity via zero-key OAuth 2.1 Remote MCP (https://app.feedbacks.dev/api/mcp).',
        'Restrict allowed origins after the real site works, and add Slack, GitHub, Linear, Jira Cloud, or webhooks from Integrations.',
      ] },
    ],
  },
  {
    slug: 'concepts/projects', category: 'Start', title: 'Projects and keys',
    description: 'Understand the boundary that keeps each product, inbox, and integration separate.',
    blocks: [
      { type: 'heading', id: 'project-boundary', title: 'One project per feedback source' },
      { type: 'paragraph', text: 'Create a separate project for each app, site, or environment that needs its own form, inbox filters, routing, API access, or public board. The selected project at the top of the sidebar controls project-scoped pages such as Integrations and API.' },
      { type: 'heading', id: 'key-types', title: 'Know which key belongs where' },
      { type: 'table', columns: ['Credential', 'Use', 'Exposure'], rows: [
        ['Browser-safe project key', 'Widget submissions and generated install snippets', 'Safe in client HTML'],
        ['Project REST API key', 'Trusted servers, scripts, and MCP clients', 'Server-side only'],
        ['Webhook signing secret', 'Verify generic webhook payloads', 'Receiving server only'],
      ] },
      { type: 'callout', tone: 'note', title: 'Keys are project-scoped', body: 'A project API key can read and change only its own project data. Rotate a key from the project Install or API workspace when needed.' },
    ],
  },
  {
    slug: 'install/website', category: 'Install', title: 'Website installation',
    description: 'Install the generated script in a shared HTML shell, site builder, or tag manager.',
    blocks: [
      { type: 'heading', id: 'snippet', title: 'Use the generated script' },
      { type: 'code', label: 'HTML', language: 'html', code: websiteSnippet },
      { type: 'heading', id: 'placement', title: 'Place it once' },
      { type: 'list', items: ['Static HTML: before the closing body tag.', 'Server-rendered templates: in the shared layout or footer template.', 'Tag manager: as a custom HTML tag loaded on pages where feedback is available.', 'Single-page app without a wrapper: in the root HTML file, not inside a component that remounts.'] },
      { type: 'heading', id: 'modes', title: 'Choose an embed mode' },
      { type: 'table', columns: ['Mode', 'Use it when'], rows: [
        ['modal', 'You want the standard floating corner button and centered modal form.'],
        ['popover', 'You want a compact anchored popover card beside the launcher button.'],
        ['drawer', 'You want a slide-over side drawer that keeps page context visible.'],
        ['sidebar-tab', 'You want a subtle vertical edge tab pinned to the left or right viewport edge.'],
        ['trigger', 'Your own button or menu item ([data-feedbacks-trigger]) should open the feedback form.'],
        ['inline', 'The form should render directly inside a specific page container.'],
      ] },
      { type: 'code', label: 'Custom trigger', language: 'html', code: `<button data-feedbacks-trigger>Send feedback</button>\n\n${websiteSnippet}` },
      { type: 'callout', tone: 'note', title: 'Set the mode in Feedback form', body: 'Choose Custom trigger and save [data-feedbacks-trigger] as the target. The installed snippet stays unchanged.' },
    ],
  },
  {
    slug: 'install/frameworks', category: 'Install', title: 'Framework installation',
    description: 'Use the shared app shell so the widget loads once and survives navigation.',
    blocks: [
      { type: 'heading', id: 'nextjs', title: 'Next.js App Router' },
      { type: 'paragraph', text: 'Add the generated Website script to the root layout. This avoids duplicate instances and keeps the form available across routes.' },
      { type: 'code', label: 'app/layout.tsx', language: 'tsx', code: `import type { ReactNode } from 'react'\nimport Script from 'next/script'\n\nexport default function RootLayout({ children }: { children: ReactNode }) {\n  return (\n    <html lang="en">\n      <body>\n        {children}\n        <div data-feedbacks-host="YOUR_PROJECT_KEY" />\n        <Script\n          src="https://app.feedbacks.dev/widget/latest.js"\n          data-project="YOUR_PROJECT_KEY"\n          strategy="afterInteractive"\n        />\n      </body>\n    </html>\n  )\n}` },
      { type: 'heading', id: 'react-vue', title: 'React and Vue' },
      { type: 'paragraph', text: 'Copy the generated React or Vue snippet into the root index.html file, after the framework mount element. It uses the same hosted script as Website installation, loads once, survives client-side navigation, and resolves saved product settings remotely.' },
      { type: 'code', label: 'Root index.html', language: 'html', code: websiteSnippet },
      { type: 'heading', id: 'wordpress', title: 'WordPress' },
      { type: 'steps', items: [
        { title: 'Open Embed installation', body: 'Select WordPress to see the stable Website snippet and placement guidance.' },
        { title: 'Add it through one code tool', body: 'Use the theme footer, a header/footer code plugin, or a tag manager. Do not add the same snippet in more than one place.' },
        { title: 'Clear page caches', body: 'Purge optimization and CDN caches before deciding the script failed to load.' },
        { title: 'Scroll before taking a screenshot', body: 'Lazy and animated sections may not exist until they enter the viewport. Screenshot capture records the visible viewport at the user current scroll position.' },
      ] },
    ],
  },
  {
    slug: 'install/mobile', category: 'Install', title: 'Mobile apps (iOS & Android)',
    description: 'Drop lightweight native feedback sheets and structured device telemetry into React Native / Expo, Flutter, SwiftUI, and Jetpack Compose apps.',
    blocks: [
      { type: 'heading', id: 'mobile-overview', title: 'Safe publishable-key submissions' },
      { type: 'paragraph', text: 'Mobile apps submit directly to POST https://app.feedbacks.dev/api/feedback using your browser-safe publishable project key (never embed a private fb_live_ key inside an iOS or Android binary). Attach structured mobile metadata and customer MRR/plan in JSON or multipart FormData with screenshots.' },
      { type: 'code', label: 'Mobile JSON payload', language: 'json', code: `{
  "apiKey": "YOUR_PUBLISHABLE_PROJECT_KEY",
  "message": "Checkout button does not respond after Apple Pay cancel",
  "type": "bug",
  "rating": 3,
  "mobile": {
    "platform": "ios",
    "device": "iPhone 16 Pro",
    "os_version": "18.2",
    "app_version": "2.4.0",
    "build_number": "412",
    "screen": "CheckoutScreen"
  },
  "customer": {
    "userId": "usr_123",
    "email": "USER_EMAIL",
    "plan": "pro",
    "mrr": 99
  }
}` },
      { type: 'heading', id: 'mobile-stacks', title: 'Supported mobile stacks' },
      { type: 'table', columns: ['Framework', 'Included in Dashboard -> Install & SDKs'], rows: [
        ['React Native / Expo', 'feedbacksClient.ts + <FeedbackSheet /> modal + AI Install Prompt'],
        ['Flutter', 'feedbacks_client.dart + showFeedbackSheet(context) + AI Install Prompt'],
        ['iOS (Swift / SwiftUI)', 'FeedbacksClient.swift + FeedbackSheetView + UIDevice/Bundle context'],
        ['Android (Kotlin / Compose)', 'FeedbacksClient.kt + FeedbackBottomSheet + Build/PackageInfo context'],
      ] },
      { type: 'callout', tone: 'warning', title: 'Origin restrictions and captcha for direct mobile calls', body: 'Disable origin restrictions and captcha on projects receiving direct iOS/Android calls to POST /api/feedback (native apps do not send browser Origin headers). If you require origin restrictions or captcha, proxy submissions through your backend using POST /api/v1/feedback with a private fb_live_ key.' },
      { type: 'callout', tone: 'success', title: 'Offload mobile setup to your AI agent', body: 'Open Install & SDKs -> Mobile (iOS / Android), choose your framework, and copy the AI Install Prompt straight into Claude Code, ChatGPT, Antigravity, or Cursor.' },
    ],
  },
  {
    slug: 'install/customize', category: 'Install', title: 'Customize the widget',
    description: 'Configure 12 Form Studio templates, 8 style presets, 7 button styles, 13 header artwork options, annotated screenshots with PII blur, up to 3 custom fields, and captcha remotely.',
    blocks: [
      { type: 'heading', id: 'dashboard-first', title: 'Prefer dashboard configuration' },
      { type: 'paragraph', text: 'Form Studio saves one canonical remote configuration. Every installed embed receives it from GET /api/widget/bootstrap, so you do not maintain attributes or replace snippets across sites.' },
      { type: 'heading', id: 'options', title: 'Common options' },
      { type: 'table', columns: ['Option', 'What it changes'], rows: [
        ['12 Form Templates', 'Curated starters across Bugs & QA, Product & Growth, Customer & Support, and Mobile & Docs'],
        ['8 Style Presets & 7 Button Styles', 'ultra-minimal, minimal, rounded, sharp, editorial, glass, dark, and terminal presets plus pill, rounded, sharp, outline, soft, edge-tab, and icon launchers'],
        ['13 Header Artwork Options', 'none, rocket, bug-radar, spark, terminal, roadmap, chat, heart, shield, trophy, bolt, globe, or custom HTTPS image'],
        ['Up to 3 Custom Fields', 'text, select (up to 8 options), and checkbox fields surfaced in Inbox and MCP Fix Packets'],
        ['Placement and 6 embed modes', 'Modal, popover, slide-over drawer, sidebar edge tab, custom trigger, or inline container'],
        ['Type and rating', 'Bug, idea, praise, question, and 1-5 rating controls'],
        ['Email', 'Optional or required contact field'],
        ['Annotated Screenshot & Attachment', 'On-demand lazy-loaded capture.mjs viewport capture with Box, Arrow, and PII-Blur tools plus image upload'],
        ['Labels and success copy', 'Form title, prompts, buttons, and completion message'],
        ['Captcha', 'Managed hCaptcha, custom hCaptcha, or Cloudflare Turnstile for public forms'],
      ] },
      { type: 'callout', tone: 'success', title: 'The installed snippet stays stable', body: 'Save changes in Feedback form to publish them remotely. You only need new code after rotating the browser-safe project key or moving the embed to a different project.' },
    ],
  },
  {
    slug: 'install/product-updates', category: 'Install', title: 'Updates for your users',
    description: 'Publish an in-app What’s New modal through the widget you already installed.',
    blocks: [
      { type: 'heading', id: 'enable-once', title: 'Enable the runtime once' },
      { type: 'paragraph', text: 'Open Updates for users and activate it. The shared embed receives the module setting remotely; no regenerated snippet or application deployment is required.' },
      { type: 'code', label: 'Manual What’s New trigger', language: 'html', code: `<button data-feedbacks-updates-trigger type="button">What’s new</button>` },
      { type: 'heading', id: 'publish', title: 'Create and publish' },
      { type: 'steps', items: [
        { title: 'Save a draft', body: 'Write a version label, title, summary, optional highlights, image, and CTA. Drafts are never returned to the public widget API.' },
        { title: 'Preview the modal', body: 'Use desktop or mobile and light or dark preview before publishing. Content is structured plain text, not HTML or Markdown.' },
        { title: 'Publish, schedule, or broadcast', body: 'Free plans publish up to 3 active updates immediately with 7-day metrics. Pro plans unlock unlimited updates, future scheduling, 90-day CTR analytics, and 1-click subscriber email broadcasts (also triggerable via broadcast_release_note over Remote MCP).' },
      ] },
      { type: 'heading', id: 'display-rules', title: 'Display rules and privacy' },
      { type: 'list', items: ['The widget automatically shows only the newest unseen eligible update.', 'Seen and dismissed state stays in localStorage, without cookies, account IDs, page URLs, or server-side viewer events.', 'Manual triggers can reopen the newest live update.', 'Included and excluded pathname prefixes control where updates can appear. Exclusions win.', 'Metrics are approximate daily aggregates for impressions, dismissals, and CTA clicks.'] },
      { type: 'callout', tone: 'note', title: 'Keep it concise', body: 'User-facing product updates are for useful “What’s new” communication, not a marketing carousel. One centered popup is shown at a time and it never overlaps the feedback form.' },
    ],
  },
  {
    slug: 'install/verify', category: 'Install', title: 'Verify an installation',
    description: 'Separate project configuration problems from host-page placement problems.',
    blocks: [
      { type: 'heading', id: 'hosted', title: 'Start with hosted verification' },
      { type: 'paragraph', text: 'The hosted verification page loads the saved form with the same browser-safe project key. If it submits successfully, the project key, API endpoint, and saved widget configuration are working.' },
      { type: 'heading', id: 'real-page', title: 'Then test the real page' },
      { type: 'steps', items: [
        { title: 'Open a fresh browser tab', body: 'This avoids a stale page that loaded before the script was installed.' },
        { title: 'Confirm the trigger appears', body: 'For custom trigger or inline mode, confirm the target selector exists before the script runs.' },
        { title: 'Send a recognizable message', body: 'Include the page or release name so the item is easy to find.' },
        { title: 'Inspect the inbox item', body: 'Check URL, browser context, optional screenshot, and project assignment.' },
      ] },
      { type: 'callout', tone: 'warning', title: 'Hosted works, real page fails', body: 'Keep the saved configuration. Check script placement, duplicate installs, cache, Content Security Policy, target selectors, and allowed origins on the host page.' },
    ],
  },
  {
    slug: 'feedback/inbox', category: 'Use feedback', title: 'Triage the inbox',
    description: 'Find signal quickly without confusing read state with product workflow.',
    blocks: [
      { type: 'heading', id: 'states', title: 'Read state and status are different' },
      { type: 'table', columns: ['State', 'Meaning'], rows: [
        ['Unread', 'Nobody has opened this item in the dashboard yet.'],
        ['New', 'No workflow decision has been made.'],
        ['Reviewed', 'The item has been evaluated.'],
        ['Planned', 'The team intends to act.'],
        ['In Progress', 'Work has started.'],
        ['Closed', 'The loop is complete or no action will be taken.'],
      ] },
      { type: 'heading', id: 'routine', title: 'A practical review routine' },
      { type: 'steps', items: [
        { title: 'Open Unread', body: 'Read new context without changing product status.' },
        { title: 'Search and tag', body: 'Use stable product-area tags such as billing, export, onboarding, or mobile.' },
        { title: 'Set priority sparingly', body: 'Reserve high and critical for urgency, impact, or active breakage.' },
        { title: 'Publish selectively', body: 'Move an item to the public board only when public voting or a visible response helps.' },
      ] },
    ],
  },
  {
    slug: 'feedback/public-boards', category: 'Use feedback', title: 'Public boards',
    description: 'Publish selected requests with 52 cover presets, collect votes and replies, auto-authenticate users with HS256 JWT SSO, or restrict boards with Private Board access modes.',
    blocks: [
      { type: 'heading', id: 'publish', title: 'Publish a project board' },
      { type: 'steps', items: [
        { title: 'Open Board Designer & Manage', body: 'Configure the board name, description, 52 Notion-style art/color/emoji cover presets, submission policy, and categories in Board Designer, and moderate live posts in Manage.' },
        { title: 'Preview before sharing', body: 'Check light/dark contrast, request filters, duplicate deflection suggestions, and the public URL (/p/your-slug).' },
        { title: 'Choose directory listing separately', body: 'A public board can be reachable by URL without appearing in the /boards discovery directory.' },
        { title: 'Moderate and respond', body: 'Review reports, post official replies, and update statuses when work ships so subscribers are notified automatically.' },
      ] },
      { type: 'heading', id: 'sso-and-private', title: 'Pro: HS256 JWT SSO & Private Boards' },
      { type: 'table', columns: ['Capability', 'How it works'], rows: [
        ['HS256 JWT End-User SSO', 'Sign { sub, email, name, mrr_cents, exp } with your project Board SSO Secret and redirect users to https://app.feedbacks.dev/api/boards/{slug}/sso?token=<jwt> (or pass token in Feedbacks.identify) for seamless auto-login and cryptographically verified MRR.'],
        ['Password-Protected Board', 'Require a shared team or beta password before anyone can view or vote on the board.'],
        ['Email Domain Allowlist', 'Restrict access to approved company domains (e.g. @acme.com) verified via confirmed session, SSO cookie, or a 6-digit email verification code.'],
        ['JWT-Only Internal Board', 'Lock the board exclusively to customers or employees authenticated through your application SSO redirect.'],
      ] },
      { type: 'heading', id: 'notifications', title: 'Followers and watchers' },
      { type: 'paragraph', text: 'Pro accounts can send board-level changelog broadcasts plus watched-request status changes and official team replies. Notification fanout excludes the actor and deduplicates recipients. Free accounts can still collect votes, comments, and public roadmap activity.' },
      { type: 'callout', tone: 'note', title: 'Public is an editorial decision', body: 'Do not publish private customer details, security reports, internal notes, or attachments that were collected for staff review.' },
    ],
  },
  {
    slug: 'integrations/webhooks', category: 'Use feedback', title: 'Webhooks and routing',
    description: 'Route feedbacks to Slack, Discord, GitHub Issues, or signed generic webhooks, capture Slack /feedbacks commands, and auto-ship linked signals from GitHub, Linear, and Jira Cloud.',
    blocks: [
      { type: 'heading', id: 'current-project', title: 'Routing uses the selected project' },
      { type: 'paragraph', text: 'Choose the project at the top of the dashboard sidebar, then open Integrations. Endpoints, rules, delivery logs, retries, and digests belong to that project.' },
      { type: 'heading', id: 'closed-loop', title: 'Closed-loop GitHub, Linear, Jira & Slack inbound webhooks' },
      { type: 'table', columns: ['Provider', 'Inbound Webhook URL', 'Behavior'], rows: [
        ['GitHub Issues', 'POST https://app.feedbacks.dev/api/webhooks/github/{projectId}', 'Verifies x-hub-signature-256; marks linked signal Shipped, posts public reply, drafts What\'s New note'],
        ['Linear', 'POST https://app.feedbacks.dev/api/webhooks/linear/{projectId}', 'Verifies linear-signature; marks linked signal Shipped, posts public reply, drafts What\'s New note'],
        ['Jira Cloud', 'POST https://app.feedbacks.dev/api/webhooks/jira/{projectId}', 'Verifies shared secret or HMAC signature when an issue moves to Done; auto-ships linked signal and notifies voters'],
        ['Slack Capture', 'POST https://app.feedbacks.dev/api/webhooks/slack/{projectId}', 'Verifies X-Slack-Signature (5-min replay window); ingests /feedbacks slash commands and emoji reactions straight into Inbox'],
      ] },
      { type: 'heading', id: 'delivery', title: 'Choose immediate or digest delivery' },
      { type: 'table', columns: ['Mode', 'Use it for'], rows: [
        ['Immediate', 'Urgent bugs, high-priority signal, or low-volume channels'],
        ['Daily digest', 'Higher-volume feedback that a team reviews in batches'],
      ] },
      { type: 'heading', id: 'generic', title: 'Generic webhook contract' },
      { type: 'code', label: 'Immediate event', language: 'json', code: `{
  "event": "feedback.created",
  "version": 1,
  "project": { "id": "...", "name": "Acme" },
  "feedback": { "id": "...", "message": "...", "status": "new" }
}` },
      { type: 'list', items: ['Return a 2xx response quickly.', 'Verify optional HMAC signature headers against the raw body.', 'Treat repeated delivery as possible and make handlers idempotent.', 'Use delivery history to inspect status, response details, attempts, and replay results.'] },
    ],
  },
  {
    slug: 'api/rest', category: 'Developers', title: 'REST API',
    description: 'Submit, list, search, annotate, and triage feedbacks over REST API v1 using Authorization: Bearer or X-API-Key with full customer MRR and telemetry parity.',
    blocks: [
      { type: 'heading', id: 'authentication', title: 'Authentication' },
      { type: 'paragraph', text: 'Send your private project key (fb_live_...) in Authorization: Bearer fb_live_... (recommended) or X-API-Key: fb_live_.... Keep this key strictly on a trusted server. Every key is SHA-256 hashed at rest and scoped to one project.' },
      { type: 'code', label: 'Submit feedback', language: 'bash', code: apiRequest },
      { type: 'heading', id: 'endpoints', title: 'Core endpoints' },
      { type: 'table', columns: ['Method', 'Path', 'Purpose'], rows: [
        ['GET', '/api/v1/projects', 'Return the project available to the key'],
        ['GET', '/api/v1/projects/:id', 'Project details and feedback statistics'],
        ['GET', '/api/v1/projects/:id/setup-packet', 'Exact snippets and verification guidance'],
        ['POST', '/api/v1/feedback', 'Create feedback (supports optional customer, telemetry, mobile, and customFields)'],
        ['GET', '/api/v1/feedback', 'List or search feedback with filters and cursor pagination'],
        ['GET/PATCH/DELETE', '/api/v1/feedback/:id', 'Inspect, triage, or archive a specific feedback item'],
        ['POST', '/api/v1/feedback/:id/notes', 'Attach an internal note or public team reply'],
        ['GET/PATCH', '/api/v1/projects/:id/feedback', 'Project-scoped list and update compatibility route'],
      ] },
      { type: 'heading', id: 'validation', title: 'Submission validation' },
      { type: 'list', items: ['message: required, 2 to 5000 characters (2000 characters on public widget/mobile POST /api/feedback).', 'type: bug, idea, praise, or question.', 'priority: low, medium, high, or critical.', 'rating: integer from 1 to 5.', 'tags: up to 10 unique values.', 'metadata: up to 4 KB.', 'structured_data: up to 10 KB.', 'customer, telemetry, mobile, customFields: optional sanitized objects matching widget ingestion.', 'url: HTTP or HTTPS only.'] },
      { type: 'heading', id: 'errors', title: 'Handle errors by status' },
      { type: 'table', columns: ['Status', 'Action'], rows: [
        ['400', 'Correct invalid request data before retrying.'],
        ['401', 'Provide a valid project API key.'],
        ['403', 'Check plan access or feedback quota.'],
        ['429', 'Back off before retrying.'],
        ['500', 'Treat the result as uncertain, inspect the inbox, then retry safely.'],
      ] },
    ],
  },
  {
    slug: 'api/mcp', category: 'Developers', title: 'Hosted Remote MCP (36 tools)',
    description: 'Connect Claude Code, ChatGPT, Antigravity, Cursor, Codex App (Mac/Win/Linux), Claude Desktop, and support chatbots over Streamable HTTP using zero-key OAuth 2.1 PKCE or scoped fb_live_ keys.',
    blocks: [
      { type: 'heading', id: 'install', title: 'Connect in one command (OAuth 2.1 or Scoped Key)' },
      { type: 'paragraph', text: 'feedbacks.dev supports RFC-compliant OAuth 2.1 PKCE dynamic client registration (/.well-known/oauth-protected-resource) for zero-key browser approval, plus SHA-256 hashed least-privilege scoped keys (fb_live_...) for headless agents, CI, and chatbots. Both Free and Pro include all 36 tools, 4 resources, and 3 prompts.' },
      { type: 'code', label: 'Claude Code CLI (Zero-Key OAuth 2.1 or Scoped Key)', language: 'bash', code: `# Option A: Zero-key OAuth 2.1 browser connect (recommended)
claude mcp add --transport http feedbacks https://app.feedbacks.dev/api/mcp

# Option B: Least-privilege scoped key
claude mcp add --transport http feedbacks \\
  https://app.feedbacks.dev/api/mcp \\
  --header "Authorization: Bearer fb_live_YOUR_SCOPED_KEY"` },
      { type: 'code', label: 'ChatGPT / Claude.ai Connectors', language: 'text', code: `Server URL: https://app.feedbacks.dev/api/mcp
Header: Authorization: Bearer fb_live_YOUR_SCOPED_KEY` },
      { type: 'code', label: 'Antigravity (mcp_config.json)', language: 'json', code: `{
  "mcpServers": {
    "feedbacks": {
      "serverUrl": "https://app.feedbacks.dev/api/mcp",
      "headers": {
        "Authorization": "Bearer fb_live_YOUR_SCOPED_KEY"
      }
    }
  }
}` },
      { type: 'code', label: 'Cursor (~/.cursor/mcp.json)', language: 'json', code: `{
  "mcpServers": {
    "feedbacks": {
      "url": "https://app.feedbacks.dev/api/mcp",
      "headers": {
        "Authorization": "Bearer fb_live_YOUR_SCOPED_KEY"
      }
    }
  }
}` },
      { type: 'code', label: 'VS Code (.vscode/mcp.json)', language: 'json', code: `{
  "servers": {
    "feedbacks": {
      "type": "http",
      "url": "https://app.feedbacks.dev/api/mcp",
      "headers": {
        "Authorization": "Bearer fb_live_YOUR_SCOPED_KEY"
      }
    }
  }
}` },
      { type: 'code', label: 'Codex App & CLI (macOS/Linux: ~/.codex/config.toml · Windows: %USERPROFILE%\\.codex\\config.toml)', language: 'toml', code: `[mcp_servers.feedbacks]
url = "https://app.feedbacks.dev/api/mcp"
http_headers = { Authorization = "Bearer fb_live_YOUR_SCOPED_KEY" }` },
      { type: 'code', label: 'Claude Desktop App (macOS / Windows / Linux claude_desktop_config.json)', language: 'json', code: `{
  "mcpServers": {
    "feedbacks": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://app.feedbacks.dev/api/mcp", "--header", "Authorization: Bearer fb_live_YOUR_SCOPED_KEY"]
    }
  }
}` },
      { type: 'heading', id: 'tools', title: '36 Available MCP Tools' },
      { type: 'table', columns: ['Category', 'Tools'], rows: [
        ['Coding Agents & Fix Specs', 'list_actionable_bugs, get_agent_fix_packet, mark_shipped_and_notify'],
        ['AI Signals & Triage', 'list_top_signals, update_signal, merge_into_signal, list_feedback, get_feedback_detail, search_feedback, triage_feedback, bulk_triage_feedback, archive_feedback'],
        ['Form Design & Project Control', 'get_project_config, list_form_templates, configure_feedback_form, update_project_settings, list_webhooks, configure_webhook, get_project_setup_packet'],
        ['Support Chatbots & Deflection', 'check_known_issues, search_public_roadmap, submit_or_upvote_feedback, get_feedback_status'],
        ['Board, Changelog & Analytics', 'get_project_overview, get_public_roadmap, configure_public_board, publish_to_board, get_recent_releases, list_release_notes, draft_release_note, update_release_note, publish_release_note, broadcast_release_note, get_weekly_digest, get_analytics_summary, get_project_analytics'],
      ] },
      { type: 'heading', id: 'agent-routine', title: 'Recommended vibe-coder workflow' },
      { type: 'steps', items: [
        { title: 'Design & install via AI', body: 'Call list_form_templates and configure_feedback_form, then fetch exact Web or Mobile snippets via get_project_setup_packet.' },
        { title: 'Prioritize by customer MRR', body: 'Call list_top_signals and list_actionable_bugs to see what impacts paying users most.' },
        { title: 'Pull executable fix specs', body: 'Call get_agent_fix_packet to get Flight-Recorder console errors, failed HTTP calls, and user quotes.' },
        { title: 'Close the loop automatically', body: 'After shipping a fix, call mark_shipped_and_notify or let your per-project GitHub/Linear webhook draft the What’s New note.' },
      ] },
    ],
  },
  {
    slug: 'api/context', category: 'Developers', title: 'Captured context and payloads',
    description: 'Inspect Flight-Recorder console errors, failed HTTP traces, breadcrumbs, viewport, window.Feedbacks.identify() MRR, custom fields, and mobile metadata.',
    blocks: [
      { type: 'heading', id: 'automatic', title: 'Automatic Flight-Recorder browser context' },
      { type: 'list', items: [
        'Page origin and path (query strings and fragments are removed)',
        'Browser user agent and viewport dimensions (width x height)',
        'Up to 12 secret-scrubbed console errors and unhandled promise rejections (JWTs, Bearer tokens, and JSON secrets redacted)',
        'Up to 10 failed fetch/XHR requests (status >= 400 or network error; intentional aborts ignored; path and duration only)',
        'Up to 10 navigation, click, and custom breadcrumbs',
        'Submission timestamp, selected type, rating, and optional email',
        'Up to 3 Form Studio custom field responses',
        'Optional user-triggered visible-viewport screenshot and image attachment',
      ] },
      { type: 'heading', id: 'identify', title: 'Customer identity, JWT verification & Stripe/Dodo Auto-MRR' },
      { type: 'paragraph', text: 'Call window.Feedbacks?.identify() after login to attach customer context. On Pro, pass a server-signed HS256 JWT token to cryptographically lock email and MRR against client spoofing, or connect a read-only Stripe / Dodo billing key in Integrations so feedbacks.dev enriches verified subscription MRR server-side automatically (cached 24h).' },
      { type: 'code', label: 'Browser global API', language: 'ts', code: `window.Feedbacks?.identify({
  userId: user.id,
  email: user.email,
  name: user.name,
  company: org.name,
  plan: org.plan,
  mrr: org.mrrDollars,
  token: signedHs256Jwt, // optional Pro JWT verification
})
window.Feedbacks?.recordBreadcrumb('Opened billing upgrade dialog')
window.Feedbacks?.clearIdentity() // call on logout
window.Feedbacks?.open()          // open widget programmatically` },
      { type: 'heading', id: 'structured', title: 'Server and agent context' },
      { type: 'paragraph', text: 'REST and MCP submissions can include tags, agent_name, agent_session_id, metadata, and structured_data. Use these fields for reproducible technical context, not secrets or unrestricted logs.' },
      { type: 'callout', tone: 'warning', title: 'Minimize sensitive data', body: 'Do not place passwords, tokens, payment data, private keys, or full user records in messages, metadata, structured data, screenshots, or attachments.' },
    ],
  },
  {
    slug: 'operate/security', category: 'Operate', title: 'Security checklist',
    description: 'Move from a working install to a production-hardened feedback path.',
    blocks: [
      { type: 'heading', id: 'browser', title: 'Browser installation' },
      { type: 'list', items: ['Use only the browser-safe project key in widget code.', 'Restrict allowed origins after verifying the real domain.', 'Add the widget and screenshot dependencies to Content Security Policy where required.', 'Enable captcha when a public form attracts automated abuse.', 'Keep attachment types and size limits narrow.'] },
      { type: 'heading', id: 'server', title: 'Server integrations' },
      { type: 'list', items: ['Store REST API keys and webhook secrets in environment variables.', 'Rotate credentials after exposure or staff access changes.', 'Verify generic webhook signatures against the unmodified raw request body.', 'Allow outbound webhook targets deliberately and avoid private network addresses.', 'Log delivery IDs and handle duplicate events safely.'] },
      { type: 'heading', id: 'public', title: 'Public boards' },
      { type: 'list', items: ['Review an item before making it public.', 'Remove personal or confidential details.', 'Moderate reports and team replies.', 'Keep the board in Draft while configuring it.', 'Treat directory listing as separate consent from publishing the public URL.'] },
    ],
  },
  {
    slug: 'operate/limits', category: 'Operate', title: 'Limits and retention',
    description: 'Design integrations around current payload, upload, and plan boundaries.',
    blocks: [
      { type: 'heading', id: 'request-limits', title: 'Request limits' },
      { type: 'table', columns: ['Data', 'Limit'], rows: [
        ['Feedback message', '2000 characters via widget/mobile POST /api/feedback; 5000 characters via REST POST /api/v1/feedback'],
        ['Tags', '10 unique values'],
        ['Metadata', '4 KB JSON'],
        ['Structured data', '10 KB JSON'],
        ['Widget screenshot', 'Image only, compressed in a 1920 x 1080 envelope, up to 3 MB stored'],
        ['Rating', 'Integer 1 through 5'],
      ] },
      { type: 'heading', id: 'plan', title: 'Plan boundaries ($0 Free vs $19/mo Pro)' },
      { type: 'table', columns: ['Capability', 'Free ($0 forever)', 'Pro ($19/mo flat or $15/mo annual)'], rows: [
        ['Projects & monthly feedbacks', '2 projects · 500 feedbacks/mo · full history', 'Unlimited projects & feedbacks · full history'],
        ['Tracked voters & commenters', 'Unlimited', 'Unlimited'],
        ['36-tool Remote MCP', 'OAuth 2.1 + 1 scoped fb_live_ key', 'OAuth 2.1 + unlimited scoped keys'],
        ['Zero-install Capture Links', '3 active links', 'Unlimited links'],
        ['Webhooks & closed-loop sync', '1 outbound webhook (10 logs) + GitHub/Linear/Jira/Slack', 'Unlimited webhooks & full delivery logs'],
        ['What\'s New & Analytics', '3 active updates · 7-day analytics', 'Unlimited + scheduling + email broadcasts · 365-day MRR analytics'],
        ['SSO, Private Boards & Auto-MRR', 'Public boards', 'HS256 JWT SSO, Private Boards & Stripe/Dodo auto-MRR + white-label'],
      ] },
      { type: 'callout', tone: 'note', title: 'Feedback retention', body: 'Feedback history is not shortened on Free. Media and operational security records follow the separate retention policy described in Privacy.' },
    ],
  },
  {
    slug: 'operate/troubleshooting', category: 'Operate', title: 'Troubleshooting',
    description: 'Diagnose the most common installation, submission, routing, and API failures.',
    blocks: [
      { type: 'heading', id: 'widget-missing', title: 'The widget does not appear' },
      { type: 'list', items: ['Confirm the script request returns 200 in browser developer tools.', 'Check that data-project contains the generated browser-safe key.', 'Remove duplicate script tags.', 'For trigger or inline mode, confirm the target selector exists.', 'Purge WordPress, CDN, and page-builder caches.', 'Check Content Security Policy errors in the console.'] },
      { type: 'heading', id: 'submission', title: 'The form opens but submission fails' },
      { type: 'list', items: ['Run hosted verification to separate host-page issues from project issues.', 'Confirm the public widget bootstrap request succeeds for the project key.', 'Check allowed-origin rules against the exact page origin.', 'Check captcha keys and provider configuration.', 'Review plan quota and attachment validation messages.'] },
      { type: 'heading', id: 'lazy-content', title: 'Screenshots miss animated or lazy content' },
      { type: 'paragraph', text: 'Screenshot capture records the visible viewport at the moment the user submits. Ask the user to scroll until lazy or animated content is visible, then open the form and capture. Full-page capture is intentionally not used.' },
      { type: 'heading', id: 'webhook', title: 'A webhook is failing' },
      { type: 'list', items: ['Open delivery history and inspect the HTTP status and response.', 'Confirm the endpoint is public HTTPS and responds quickly.', 'Verify signatures using the raw body.', 'Return 2xx before slow downstream work.', 'Replay after fixing the endpoint; keep the handler idempotent.'] },
      { type: 'heading', id: 'api', title: 'REST or MCP authentication fails' },
      { type: 'list', items: [
        'For MCP clients supporting OAuth 2.1 (such as Claude Code), run claude mcp add --transport http feedbacks https://app.feedbacks.dev/api/mcp and approve in your browser; revoke stale sessions anytime in Remote MCP & API.',
        'For key-based auth, use a private fb_live_ key, never the browser-safe fb_pub_ widget key.',
        'Send Authorization: Bearer fb_live_... (or X-API-Key: fb_live_...) for both Hosted Remote MCP (https://app.feedbacks.dev/api/mcp) and REST API v1.',
        'FEEDBACKS_API_KEY env var is only needed for Codex bearer_token_env_var or the legacy local stdio bridge.',
        'Confirm the key or OAuth token belongs to the selected project, has the required scope, and that the project is not frozen after a downgrade.',
      ] },
    ],
  },
]

export const DOCS_CATEGORIES: DocsPage['category'][] = ['Start', 'Install', 'Use feedback', 'Developers', 'Operate']

export function getDocsPage(slug?: string) {
  return DOCS_PAGES.find((page) => page.slug === (slug || 'overview'))
}
