# feedbacks.dev v2 - Production Readiness Action Plan

**Generated:** 2026-03-17
**Last audited & marked:** 2026-12-28
**Source:** 5 independent review agents (Feature, Security, Backend, Frontend UX, Architecture)
**Total findings:** 80+ issues across all categories
**Status:** Phases 1, 2, 3, and 4 complete (`DONE`), except Dodo Payments intentionally kept in `test` mode per owner directive.

---

## How to Read This Plan

Issues are **deduplicated** across all 5 reviews and grouped into **phases** by priority. Every completed item is explicitly marked `[DONE]` beside its title as of the 2026-12-28 audit. Effort estimates: S = <30min, M = 1-3hr, L = 3-8hr.

---

## Phase 1: CRITICAL - Must Fix Before Launch

These are bugs that will cause data loss, security breaches, or core features to silently fail.

### 1.1 Rate Limiting is Completely Broken [DONE]
**Effort: M** | Backend, Security
- `rate_limits` table has `key`/`route` columns; code queries non-existent `ip` column
- All rate limit checks silently fail - every request is allowed through
- `x-forwarded-for` is client-spoofable; fallback `"unknown"` shares one bucket for all
- **Fix:** Rewritten with `key`/`route` atomic Postgres rate limiting, trusted proxy headers, and fail-closed checks.

### 1.2 Captcha Failure-Open [DONE]
**Effort: S** | Security
- `verifyCaptcha` catches errors and returns `true` - any outage bypasses captcha entirely
- Missing env vars send empty secret, which errors, which allows through
- **Fix:** Fails closed (`false`) on verification errors or missing secret configuration.

### 1.3 Account Deletion is Fake [DONE]
**Effort: M** | Feature, Frontend
- `handleDeleteAccount` only calls `signOut()` - no data or account deleted
- UI says "irreversible" and "all data will be deleted" - this is misleading
- **Fix:** Real account deletion endpoint implemented via Supabase admin API (`deleteUser`), storage cleanup, and cascading deletion.

### 1.4 Middleware Breaks API Routes [DONE]
**Effort: S** | Architecture
- Matcher excludes only `/api/feedback` but not other `/api/*` routes
- `/api/projects/*` matches the `/projects` protected-path check -> API clients get HTML redirects instead of 401 JSON
- **Fix:** Middleware excludes `/api/*` from HTML page redirects and returns proper JSON 401/403 statuses.

### 1.5 URL Constraint Blocks Board + Widget Submissions [DONE]
**Effort: S** | Backend
- `feedback.url` has `CHECK (url ~ '^https?://')` but board inserts `board:{slug}` and widget inserts empty string `''`
- All public board submissions fail with 500; widget submissions without URL fail
- **Fix:** URL constraint relaxed/nullable and validated cleanly across board, widget, mobile, and API submissions.

### 1.6 Vote RLS Policy Allows Anyone to Delete Any Vote [DONE]
**Effort: S** | Security
- `USING (true)` on DELETE policy means any Supabase client call can delete any vote
- **Fix:** Restricted to service-role execution and hardened RLS policies verified via `pnpm supabase:check`.

### 1.7 API Keys Stored in Plaintext [DONE]
**Effort: L** | Security
- Keys stored as raw UUIDs in `projects.api_key`, compared via `eq('api_key', key)`
- DB compromise = instant access to all projects
- **Fix:** Project keys and named scoped MCP/API keys are SHA-256 hashed at rest, shown once on creation, and verified in constant time.

### 1.8 Webhook SSRF - No URL Validation [DONE]
**Effort: M** | Security
- Users can set webhook URLs to internal IPs (169.254.x, 10.x, localhost)
- Server makes POST and stores response body - cloud metadata exfiltration possible
- **Fix:** Enforced HTTPS-only validation, private/metadata IP blocklists, DNS checks, and bounded safe error summaries.

### 1.9 Silent Error Swallowing on All Mutations [DONE]
**Effort: L** | Frontend
- Every Supabase mutation in the dashboard ignores the `error` return value
- Users get no feedback when saves fail (network error, RLS, quota)
- **Fix:** All dashboard mutations check errors and surface toast / inline `FormErrorSummary` feedback.

---

## Phase 2: HIGH - Required for Production Quality

### 2.1 Webhook System is Broken End-to-End [DONE]
**Effort: L** | Backend, Feature
- Aligned schema and delivery columns, array-format `endpoints[]`, outbound delivery log viewer, replay, retry cron, test button, GitHub Issues integration, and per-project AES-256-GCM closed-loop GitHub/Linear auto-ship webhooks.

### 2.2 Widget Config Not Fetched at Runtime [DONE]
**Effort: M** | Feature
- Remote widget config endpoint serves live saved form template, style preset, header art, custom fields, and colors on widget init without changing the embed tag.

### 2.3 Email Notifications Toggle Does Nothing [DONE]
**Effort: S** | Feature
- Persisted in `user_settings` and wired to Resend transactional delivery (owner alerts, daily digests, webhook failure alerts, follower notifications).

### 2.4 `is_public` Default Conflict Between Migrations [DONE]
**Effort: S** | Backend
- Resolved in migrations and paired with explicit public/private visibility controls in Inbox and Detail views.

### 2.5 Duplicate Vote Triggers - Double-Counting [DONE]
**Effort: S** | Backend
- Duplicate vote trigger removed; vote count updates once per vote operation.

### 2.6 Project Delete Confirmation Doesn't Validate Name [DONE]
**Effort: S** | Frontend
- Project deletion requires typing the exact project name before enabling destructive submission.

### 2.7 No Success Feedback After Saving [DONE]
**Effort: M** | Frontend
- Toast notifications implemented across project setup, form builder, integrations, API keys, board settings, release notes, and account settings.

### 2.8 Landing Page is Entirely `'use client'` [DONE]
**Effort: M** | Architecture, Performance
- Landing page refactored into a Server Component shell with focused interactive client islands (`MascotPlaygroundStrip`, widget demo, vibe install).

### 2.9 Parallelize Feedback Detail Queries [DONE]
**Effort: S** | Architecture
- Feedback detail server queries execute in parallel with `Promise.all`.

### 2.10 Dashboard Fetches All Ratings in Memory [DONE]
**Effort: S** | Architecture
- Replaced full-row client scan with database-side aggregation / bounded queries.

### 2.11 Public Board Has No Pagination [DONE]
**Effort: S** | Backend
- Bounded pagination implemented for public boards and the public board directory (24 boards per page).

### 2.12 `count_by_column` RPC Missing From Migrations [DONE]
**Effort: S** | Backend
- Database RPCs added in migrations and verified by `pnpm supabase:check`.

### 2.13 Unsanitized `custom_css` Returned to Client [DONE]
**Effort: M** | Security
- CSS sanitization strips unsafe directives (`url()`, `@import`, `expression()`).

### 2.14 Arbitrary JSON in `metadata`/`structured_data` [DONE]
**Effort: S** | Security
- Validated and bounded payload limits enforced across widget, mobile, and API ingestion routes.

### 2.15 Project Tabs Overflow on Mobile [DONE]
**Effort: S** | Frontend
- Responsive mobile navigation drawer and scrollable tab rails with zero horizontal overflow at 390px.

### 2.16 Public Board Submit Modal Has No Focus Trap [DONE]
**Effort: S** | Frontend
- Accessible dialog semantics (`role="dialog"`, `aria-modal`, Escape handling, focus management) implemented across modals and the shared `RightDrawer`.

### 2.17 No CI/CD Pipeline [DONE]
**Effort: M** | Architecture
- Automated `pnpm ci:verify` gate (`type-check`, `lint`, `test:unit`, `build`, `widget:check-size`, `dashboard:check-budgets`) and GitHub Actions workflows active.

### 2.18 No Environment Variable Validation [DONE]
**Effort: S** | Architecture
- Explicit environment checks added for server secrets, encryption keys, and public origin configuration.

### 2.19 Public Board Uses Hardcoded Colors (No Dark Mode) [DONE]
**Effort: M** | Frontend
- Converted to semantic CSS design tokens with verified Light and Dark theme parity across public and authenticated routes.

### 2.20 Install Snippet Shows `YOUR_DOMAIN` Placeholder [DONE]
**Effort: S** | Architecture
- Canonical `https://app.feedbacks.dev/cdn/widget/latest.js` script URL emitted everywhere.

---

## Phase 3: MEDIUM - Polish for Production

### 3.1 CSV Export Has No UI Button [DONE]
- CSV export action available in Inbox with formula-injection protection.

### 3.2 Inbox Agent Filter Doesn't Work [DONE]
- Inbox source/agent filtering implemented and tested.

### 3.3 No Archive/Delete Action for Feedback [DONE]
- Archive and bulk triage actions implemented in Inbox and Detail views.

### 3.4 Tab State Not URL-Persisted in Project Detail [DONE]
- Dedicated URL routes (`/install`, `/feedback-form`, `/verify`, `/api`, `/integrations`, `/board`, `/release-notes`) plus query redirects.

### 3.5 "Back to Inbox" Loses Filter State [DONE]
- Preserves inbox navigation and opens quick triage directly inside a slide-over `RightDrawer` without leaving the filtered list.

### 3.6 `currentProjectId` Never Passed to Sidebar [DONE]
- Active project context persisted across routes and synchronized with the left sidebar switcher and topbar breadcrumb.

### 3.7 Webhook URL Inputs Have No Format Validation [DONE]
- Client and server validation enforce HTTPS format and block private/SSRF targets.

### 3.8 Status Colors Defined in 3 Places [DONE]
- Consolidated shared status tokens and badge mappings.

### 3.9 Type Drift - Shared Package Not Wired Up [DONE]
- `@feedbacks/shared` wired across `packages/dashboard`, `packages/widget`, and `packages/mcp-server`.

### 3.10 `Math.random()` in Loading Skeleton Causes Hydration Mismatch [DONE]
- Deterministic skeleton geometry and UTC-safe date formatting prevent hydration mismatches.

### 3.11 MCP Server Not in Root Build Script [DONE]
- `@feedbacks/mcp-server` builds in root `pnpm build` and packages cleanly alongside the 23-tool Streamable HTTP `/api/mcp` endpoint.

### 3.12 Missing `loading.tsx` for `projects/[id]` [DONE]
- Loading states implemented across project and console routes.

### 3.13 CSRF Protection on Cookie-Auth Routes [DONE]
- Strict `Origin` validation enforced on all cookie-authenticated mutating routes (`403 invalid_origin`).

### 3.14 Missing `aria-label` on Icon-Only Buttons [DONE]
- Persistent `aria-label` attributes added across icon-only controls, search inputs, and sort selects.

### 3.15 Search Query Length Not Capped [DONE]
- Query length bounded across API and search handlers.

### 3.16 Base64 Screenshot Size Not Bounded [DONE]
- Client JPEG compression (max 1920x1080) and server/storage 3 MB image-only caps enforced.

### 3.17 Attachment Filename Stored Verbatim [DONE]
- Attachment filenames sanitized before storage.

### 3.18 `createAdminSupabase` Uses Dynamic Import [DONE]
- Converted to static imports.

### 3.19 Fire-and-Forget Webhooks May Be Killed by Serverless [DONE]
- Durable webhook job queue + retry cron worker ensures reliable delivery.

### 3.20 Vote Salt Hardcoded in Source [DONE]
- HMAC-SHA256 voter hashing uses environment secret.

---

## Phase 4: LOW - Nice to Have

- Free tier limits not enforced (1 project, 500/month, 30-day history) **[DONE]**
- Billing integration for Pro tier **[DONE - Dodo Payments integrated; intentionally kept in `test` mode per owner directive until final go-live]**
- Real-time inbox claim on landing is false (uses polling) **[DONE - copy aligned with actual product behavior]**
- `html2canvas` loaded without SRI hash **[DONE - replaced with bundled local `capture.mjs` (`snapdom`) with zero third-party CDN script injection]**
- Widget `destroy()` doesn't clean up event listeners **[DONE]**
- Multiple widget initializations on duplicate script tags **[DONE - singleton guard in widget runtime]**
- Widget CSS vars applied to `:root` instead of scoped container **[DONE - isolated inside Shadow DOM]**
- CSV export vulnerable to formula injection **[DONE - formula prefix sanitization]**
- Widget URL field accepts non-HTTP schemes **[DONE - strict HTTP/HTTPS scheme check]**
- No Prettier / lint config **[DONE - ESLint & TypeScript strict checks in `pnpm ci:verify`]**
- No widget bundle size assertion **[DONE - `pnpm widget:check-size` strictly enforces `< 20,480` B gzip]**
- React/Vue npm install tab shows unpublished package **[DONE - canonical hosted script + verified Mobile SDK snippets for React Native/Expo, Flutter, iOS SwiftUI, Android Compose]**
- Empty `/api/mcp` and `/widget-demo` directories **[DONE - `/api/mcp` is now the live 23-tool Streamable HTTP Remote MCP server; obsolete empty stubs removed]**
- Supabase error messages leaked to client **[DONE - sanitized API errors returned to clients]**
- Sign-out clears wrong cookie names **[DONE - Supabase SSR sign-out properly clears session cookies]**
- Privacy page GitHub link points to root **[DONE]**

---

## Phase Summary

| Phase | Issues | Status |
|-------|--------|--------|
| **1: Critical** | 9 | `9/9 DONE` |
| **2: High** | 20 | `20/20 DONE` |
| **3: Medium** | 20 | `20/20 DONE` |
| **4: Low** | 16 | `16/16 DONE` (Dodo intentionally in test mode) |
