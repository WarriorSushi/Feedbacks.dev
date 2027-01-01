# feedbacks.dev Product Implementation Status

Last updated: 2027-01-02

## January 2, 2027 competitive upgrade summary

- **Widget & Lazy Annotation:** `widget.js` builds at **20,387 B gzip** (~20 KB) under the owner-approved **25,600 B (25 KB) gzip** CI budget. Screenshot capture & Box/Arrow/PII-Blur annotation run 100% inside lazy-loaded `capture.mjs` (**53,119 B gzip** / 65 KB budget).
- **Remote MCP Hub (36 tools + OAuth 2.1):** Streamable HTTP `/api/mcp` endpoint supporting both **OAuth 2.1 one-command connect** (`claude mcp add --transport http feedbacks https://app.feedbacks.dev/api/mcp`) and SHA-256 scoped `fb_live_` keys (1 on Free, unlimited on Pro), audit logs, and Live MCP Playground.
- **Pro Conversion Anchors ($19/mo flat or $15/mo annual):** Seamless HS256 JWT End-User SSO & verified MRR, Private/Internal Boards (`password`, `domain_allowlist`, `jwt_only`), Automatic Stripe/Dodo server-side MRR enrichment, and Branding Removal. Custom Domains (`feedback.yourdomain.com`) are schema/code-ready and intentionally deferred for later pending SSL provisioning.
- **Switching, Support & Ecosystem:** 1-click Switcher Importer (Canny JSON/CSV, Featurebase CSV, GitHub Issues), Zero-Install Capture Links (`/report/<token>`, 3 on Free / unlimited Pro), Slack `/feedbacks` & emoji capture, and closed-loop auto-ship webhooks for GitHub, Linear, and Jira Cloud.
- **AI Signals & Executable Agent Fix Packets:** Automatic clustering of user reports into revenue-weighted signals (`MRR`, votes, affected users) with `buildAgentFixPacket()` outputting structured Flight-Recorder telemetry (console errors, network failures, `metadata.mobile` device/OS/app build, and `metadata.custom_fields` answers) ready for Claude Code, ChatGPT, Antigravity, or Cursor.
- **Curated Form Templates & Mobile App SDKs:** 7 curated form templates, 4 style presets (`sharp`, `rounded`, `minimal`, `dark`), header artwork (`mascot`, `terminal`, `bug-radar`, `spark`, `roadmap`, or custom HTTPS URL), up to 3 custom fields (`text`, `select`, `checkbox`), plus drop-in mobile clients, native feedback sheets, and AI install prompts for React Native/Expo, Flutter, iOS (SwiftUI), and Android (Kotlin/Jetpack Compose).
- **Per-Project Closed-Loop Auto-Ship Webhooks:** AES-256-GCM encrypted per-project GitHub and Linear inbound webhook secrets (`/api/webhooks/github/[projectId]`, `/api/webhooks/linear/[projectId]`) so closing a linked issue automatically marks the signal Shipped, drafts a Changelog note, and notifies requesters.
- **Console Layout & Supabase/Linear-Style Right Sidebar Architecture:** 3-group left navigation (`Core`, `Collect & Ship`, `Connect`), spacious single-flow `/dashboard`, 1-click Light/Dark/System topbar switcher, route-aware collapsible Right Context Rail (defaults closed, docks inline at `>= 1536px`), and shared `RightDrawer` slide-over panels across Inbox Triage, Signal Inspection, Scoped API Key Creation, Live MCP Playground, Outbound Channel Routing, and Closed-Loop Auto-Ship Setup.
- **Living Pixel Logo Mascot:** 12 FPS integer-pixel SVG sequencer (`FeedbacksMascot` + `AnimatedFavicon`) strictly using the logo's 1 pill bar + 2 dots (`[====] • •`), where the bar glides down into an expressive mouth and the two dots rise into eyes with contextual props (`umbrella`, `typing`, `radar`, `megaphone`, `host`, `librarian`, `mechanic`, `navigator`, `gift`, `billing`) before folding cleanly back into the resting logo.
- **Billing & Owner Decisions:**
  - Dodo Payments remains intentionally in `test` mode until explicit production switchover.
  - Owner decision (permanent, recorded in `AGENTS.md`): do not ask to enable Supabase leaked-password protection or provision a paid non-production Supabase project for isolated data-mutating Playwright tests.

## Implemented

- Drop-in hosted widget (`< 20 KB` gzip) with Shadow DOM isolation, remote form configuration, 7 form templates, custom fields, viewport screenshot capture (JPEG max 1920x1080, 3 MB Supabase Storage cap), and automatic Flight-Recorder console/network telemetry.
- Mobile App SDKs & documentation (`/docs/install/mobile`) for React Native/Expo, Flutter, iOS (SwiftUI), and Android (Kotlin/Jetpack Compose) with structured `metadata.mobile` and `metadata.custom_fields` rendering in Inbox, Detail, Signals, and Agent Fix Packets.
- Full-width Feedback Inbox with search, filter pills, bulk triage, read/unread state (`feedback.read_at`), keyboard shortcuts (`j`/`k`, `r`, `s`, `c`, `Enter`), and slide-over `RightDrawer` preview inspector.
- AI Signals workspace with MRR impact ranking, two-way GitHub/Linear issue linking, and slide-over `RightDrawer` signal inspector with 1-click Agent Fix Spec copy and Ship & Draft Note.
- Remote MCP & API Hub with 36 Streamable HTTP tools, OAuth 2.1 one-command connect, named scoped API keys, audit log viewer, and slide-over `RightDrawer` key creation & Live MCP Playground.
- Public voting boards with paginated discovery (24/page), owner management route, submissions, voting, team replies, moderation queue, announcements, and follower email notifications.
- In-app Updates / What's New (`release-notes`) with unified single-script activation, list-first authoring, private previews, analytics, and simplified embed instructions.
- Outbound Integrations directory (Slack, Discord, Generic Webhook with optional HMAC signing, GitHub Issues) with slide-over `RightDrawer` endpoint configuration, rules, test deliveries, replay, retry cron, SSRF protection, plus per-project encrypted GitHub/Linear Closed-Loop Auto-Ship webhooks.
- Resend transactional email notifications (owner alerts, daily digests, webhook/billing failure alerts, follower updates).
- Dodo Payments billing state with checkout, portal, verified webhooks, usage limits, and entitlements (kept in `test` mode).
- Public developer documentation (`/docs`) covering quickstart, web/mobile install, customization, verification, inbox triage, public boards, routing, REST, Remote MCP, captured context, security, limits, and troubleshooting.
- Real-surface Tutorial Center (7 spotlight lessons) and guided navigation tour.

## Promises To Avoid Until Implemented

- Multi-seat team management, assignment queues, mentions, and role-based team collaboration.

## Current Product Positioning

Use this language:

- "Drop-in feedback widget & Mobile SDKs"
- "Flight-Recorder telemetry & AI Signals"
- "Triage dashboard with slide-over inspection"
- "Public voting boards & In-app Changelog / What's New"
- "Slack, Discord, GitHub Issues, Generic Webhooks & Closed-Loop GitHub/Linear Auto-Ship"
- "36-tool Remote MCP Server (OAuth 2.1 + Streamable HTTP) & REST API for coding agents and chatbots"
- "Webhook-backed billing truth"

Avoid this language for now:

- "Assign feedback" or "team discussions" when implying multi-user seat management.
- Direct competitor names anywhere in UI, marketing copy, or emails.

## Next Operational Gates (Owner-Controlled)

1. Billing launch: keep Dodo Payments in `test` mode until the owner requests production credential switchover and real checkout verification.
2. Operations: continue monitoring scheduled `cron_runs`, webhook retry queues, and live VPS health checks.
3. Performance: repeat unused-index review after sustained production traffic.
