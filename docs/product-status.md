# feedbacks.dev Product Implementation Status

Last updated: 2026-12-28

## December 28 production milestone summary

- **Live deployment:** Hosted on `https://www.feedbacks.dev` and `https://app.feedbacks.dev` (KVM VPS via `./scripts/deploy-kvm.sh`), passing `pnpm type-check`, `pnpm lint`, `289+` unit tests, full monorepo `pnpm build`, `pnpm widget:check-size` (`< 20,480 B` gzip), and all `39/39` dashboard route budgets.
- **Remote MCP Hub (23 tools):** Streamable HTTP `/api/mcp` endpoint + synced `@feedbacks/mcp-server` package with 23 tools (including `list_form_templates`, `configure_feedback_form`, `list_top_signals`, `get_agent_fix_packet`, `check_known_issues`), named SHA-256 scoped API keys, audit logs, and an interactive Live MCP Playground inside a slide-over `RightDrawer`.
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
- Remote MCP & API Hub with 23 Streamable HTTP tools, named scoped API keys, audit log viewer, and slide-over `RightDrawer` key creation & Live MCP Playground.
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
- "23-tool Remote MCP Server (Streamable HTTP) & REST API for coding agents and chatbots"
- "Webhook-backed billing truth"

Avoid this language for now:

- "Assign feedback" or "team discussions" when implying multi-user seat management.
- Direct competitor names anywhere in UI, marketing copy, or emails.

## Next Operational Gates (Owner-Controlled)

1. Billing launch: keep Dodo Payments in `test` mode until the owner requests production credential switchover and real checkout verification.
2. Operations: continue monitoring scheduled `cron_runs`, webhook retry queues, and live VPS health checks.
3. Performance: repeat unused-index review after sustained production traffic.
