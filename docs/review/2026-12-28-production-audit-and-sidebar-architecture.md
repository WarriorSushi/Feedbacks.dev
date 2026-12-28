# Production Audit, Checklist Sign-Off & Right-Sidebar Architecture

Date: 2026-12-28
Commits covered: `6c0cfd7`, `a33c6b3`, `b1e42ca`, `046fbc6`, and the RightDrawer console release.

---

## 1. Mission Checklist Sign-Off

Every item from the December 28 session mission and follow-up directives has been audited and marked below:

| Area | Item | Status | Verification / Notes |
| --- | --- | --- | --- |
| **1. Browser QA & Polish (Light & Dark)** | Visually verify `www.feedbacks.dev` (`/`, `MascotPlaygroundStrip`, `/pricing` redirect, `/docs/install/mobile`, `/docs/api/mcp`, `/boards`, `/terms`) in Light & Dark | **DONE** | Verified live in browser across Light & Dark; fixed Cloudflare `email-decode.min.js` CSP/hydration issue on `/docs/install/mobile` (`USER_EMAIL`) and `/boards` React `#418` hydration error. |
| **1. Browser QA & Polish** | Visually verify `app.feedbacks.dev` (`/dashboard`, `/projects/new`, `/install`, `/feedback-form`, `/verify`, `/feedback`, `/signals`, `/api`, `/integrations`, `/board`, `/release-notes`, `/billing`, `/settings`) | **DONE** | Verified live in browser with `0` console/page errors after fixing CSP `'strict-dynamic'` dynamic chunk loading (`ssr: false` in `project-tabs.tsx`) and `PageHeader` flex wrapping. |
| **1. Browser QA & Polish** | Fix `/early-access` captcha box styling in Light & Dark mode | **DONE** | Updated `auth-captcha.tsx` and `lead-form.tsx` with theme-aware Light/Dark styling and clean loading state (note: automated browser subagent skips live `/early-access` due to hCaptcha anti-bot policy). |
| **1. Browser QA & Polish** | Simplify duplicate embed-install instructions on `/release-notes` & clear CSP warnings | **DONE** | Updated `UpdatesOnboarding.tsx` so users see clearly that their existing single script powers Changelog too; eliminated `1520.*.js` / `3875.*.js` CSP chunk blocks. |
| **1. Browser QA & Polish** | Verify 1-click Light/Dark/System toggle, collapsible Right Context Sidebar, zero CTA overlap | **DONE** | Topbar 1-click theme switcher, route-aware breadcrumbs, spacious `/dashboard` redesign, right context rail defaults closed and docks inline only at `>= 1536px`. |
| **2. Telemetry & Fix Packets** | Structured `metadata.mobile` and `metadata.custom_fields` cards in Inbox preview, `/feedback/[id]`, and Signals | **DONE** | Rendered across `feedback-inbox-components.tsx`, `/feedback/[id]/page.tsx`, and `signals-client.tsx`. |
| **2. Telemetry & Fix Packets** | Include mobile telemetry & custom fields in `buildAgentFixPacket()` | **DONE** | `packages/dashboard/src/lib/signals-engine.ts` injects device, OS, app version, build number, screen, and custom field answers into every executable fix spec. |
| **2. Telemetry & Fix Packets** | Unit tests for mobile/custom fields, `list_form_templates`, `configure_feedback_form`, and per-project closed-loop HMAC webhooks | **DONE** | Added in `packages/dashboard/tests/unit/remote-mcp-and-closed-loop.test.ts` (`289/289` unit tests passing). |
| **3. Living Pixel Mascot** | Rebuild `<FeedbacksMascot />` & `<AnimatedFavicon />` strictly using logo's 1 pill bar + 2 dots (zero eyebrows/pupils/extra facial shapes) | **DONE** | 12 FPS integer-pixel sequencer where the pill bar glides down to become the mouth and the two dots rise to become eyes, then smoothly folds back to `[====] • •`. |
| **3. Living Pixel Mascot** | Contextual animations & props across empty states, verify success, landing hero, MCP (`typing`), verify (`radar`), changelog (`megaphone`) + `prefers-reduced-motion` | **DONE** | All moods & props live and verified in `MascotPlaygroundStrip` and console states with instant wake-up timing (`2` ticks lead-in) and reduced-motion support. |
| **4. Right Context Sidebar** | Context-aware `/feedback-form` template shortcuts + scoped `"Copy AI MCP Form Prompt"` | **DONE** | Synced live via `console-context-bridge.ts` into `ConsoleContextRail`. |
| **4. Right Context Sidebar** | Sync `/feedback` and `/signals` selection (MRR badge, errors/mobile device, 1-click `"Copy Agent Fix Spec"`) | **DONE** | Published live via `publishConsoleTriageSelection` into `ConsoleContextRail`. |
| **5. SaaS Right-Drawer Architecture** | Offload heavy forms, inspectors, and playgrounds from center canvas into industry-standard Right Slide-Over Sheets (`RightDrawer`) | **DONE** | Shared accessible `RightDrawer` shipped across Inbox Triage, AI Signals Inspector, Scoped API Key Creation, Live MCP Playground, Outbound Webhook Channels, and Closed-Loop Auto-Ship Setup. |
| **6. Audit Files & Hygiene** | Mark prior audit files `DONE`, zero em dashes, zero competitor names, `widget.js` < 20 KB gzip, 39/39 route budgets | **DONE** | Updated `ACTION-PLAN.md`, `2026-07-03-full-ui-ux-audit.md`, `product-status.md`, and this report. |
| **7. Owner-Accepted Exceptions** | Dodo Payments in `test` mode; Supabase leaked-password protection; paid non-prod E2E Supabase project | **DEFERRED BY OWNER** | Explicitly excluded per `AGENTS.md` owner decisions; do not alter without owner directive. |

---

## 2. Industry SaaS Study & Right-Sidebar Architecture for `feedbacks.dev`

### How Leading Developer SaaS Products Use Right Sidebars

| Product | Center Canvas Job | Right Slide-Over Sheet / Drawer Job |
| --- | --- | --- |
| **Supabase** | Wide data tables, project overview, API/Auth directories | Row editor, Create Table/Policy/Key forms, SQL/Settings inspectors (`480-560px` slide-over with pinned footer) |
| **Linear** | High-density scannable issue lists & roadmap views | Issue detail inspector, properties, linked PRs/cycles, quick status actions without losing list scroll |
| **Stripe** | Clean directory grids for Webhooks, API keys, Products | Endpoint configuration forms, signing secrets, live event tester, key creation drawer |
| **Vercel** | Clean project cards & deployment tables | Environment variable forms, domain config, log/function inspection drawers |

### Applied Two-Tier Right-Sidebar System in `feedbacks.dev`

To eliminate center-canvas cramping (especially at `1280px` and `1440px` laptop viewports), `feedbacks.dev` now separates right-side chrome into two complementary layers:

1. **Shared Task Slide-Over Sheets (`packages/dashboard/src/components/ui/right-drawer.tsx`)**
   - Standardized sizes: `sm` (`400px`), `md` (`480px`), `lg` (`560px`), responsive `w-full` on mobile.
   - Portal-rendered, `role="dialog" aria-modal="true"`, Escape-to-close, focus capture & restoration, pinned header (`eyebrow`, `title`, `description`, optional `headerAction`), scrollable body, and pinned action footer.
   - **Deployed Surfaces:**
     - **Feedback Inbox (`/feedback`):** Full-width scannable triage list; clicking any item or pressing `Enter` opens `FeedbackTriagePreviewPane` inside a `md` `RightDrawer` with pinned `[Review]`, `[Ship]`, and `[Fix Spec]` footer actions.
     - **AI Signals (`/signals`):** Wide MRR-ranked signals table; clicking any row or `Inspect` opens a `lg` `RightDrawer` containing MRR/votes/reports metrics, GitHub/Linear issue link form, linked user reports with mobile telemetry, and the executable Agent Fix Spec with pinned `[Copy Agent Fix Spec]` and `[Ship & Draft Note]` actions.
     - **Remote MCP & API Hub (`/projects/[id]/api`):** Center canvas stays focused on the Endpoint Banner, Scoped Keys Table, Client Snippets, and Audit Log. Both **"Create scoped MCP / API key"** and **"Live MCP Playground"** slide out in `lg` `RightDrawer` panels with pinned submit/run footers.
     - **Outbound Integrations (`/projects/[id]/integrations`):** Replaced 4 stacked inline `<details>` forms with a clean **2x2 Channel Directory Grid** (`Slack`, `Discord`, `Generic Webhook`, `GitHub Issues`). Clicking `Configure` or `Add endpoint` slides open a `lg` `RightDrawer` with endpoint credentials, routing rules, test sender, and pinned `[Discard] [Save integrations]` footer.
     - **Closed-Loop Auto-Ship (`ClosedLoopSecretsCard`):** Compact 2-column GitHub/Linear Auto-Ship cards that open a `md` `RightDrawer` for copying the project webhook URL and saving/generating AES-256-GCM signing secrets.

2. **Collapsible Context Copilot Rail (`ConsoleContextRail`)**
   - Defaults **closed** on first visit (`fb_console_right_rail_open_v2`) so the center canvas always opens spacious and premium.
   - Opens on demand via the topbar `PanelRight` toggle (`316px`), docking inline only on ultra-wide monitors (`>= 1536px`) and overlaying cleanly on `1280-1535px` laptops so content never squishes.
   - Dynamically adapts per route: Form Template shortcuts + scoped MCP prompt on `/feedback-form`, selected item/signal MRR + 1-click Fix Spec on `/feedback` and `/signals`, and Quickstart MCP copilot on `/dashboard` and `/install`.
