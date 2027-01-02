# feedbacks.dev Autonomous Engineering & Craft Log

Maintained continuously across audit -> build -> test -> deploy cycles.

## Guardrails Checked Every Cycle
- Sacred landing page visuals preserved intact (`#heroCanvas`, `#termTicker`, 7-stage 15-card Flamingo Pink `#scroll-flowchart`, `#pricing-calculator`, Retro-OS color palette).
- Core `widget.js` <= 25,600 B gzip (plus unit-test threshold awareness) and `capture.mjs` <= 66,560 B gzip.
- Zero em dashes anywhere in tracked files; equal character width per line on every ASCII box; zero pure-white tokens (`#FFFFFF`, `bg-white`, `text-white`) or native `<select>` elements; zero `loading.tsx` inside `(dashboard)/`; plural "Feedbacks" in user-facing copy (except CI-locked strings and `settings/page.tsx`).
- Custom Domains (`feedback.yourdomain.com`) kept deferred (`customDomain: false`); Dodo Payments kept in `test` mode.

---

## Cycle 1: Deep Full-Stack & Live Production Audit (2027-01-02)

### Surfaces Audited
- **Live Production (`1440x900` Desktop + `390x844` Mobile):** `feedbacks.dev`, `/pricing`, `/docs/*` (9 pages), `/boards`, `/p/release-audit-2026`, `/canny-alternative`, `/featurebase-alternative`, `/userjot-alternative`, `/feedback-widget`, and authenticated `app.feedbacks.dev` (`/dashboard`, `/feedback` + `RightDrawer`, `/signals` + `Inspect` drawer, `/analytics`, `/feedback-form`, `/board` Designer + `Manage`, `/release-notes`, `/install`, `/projects`, `/projects/[id]/api` + Live MCP Playground, `/integrations`, `/settings`, `/billing`).
- **Local Codebase:** All API routes, OAuth 2.1 / Hosted Remote MCP (`36` tools), Private Boards & JWT SSO, Switcher Importer, Zero-Install Capture Links, MRR enrichment, inbound/outbound webhooks, hot-path SQL/Supabase query waterfalls, SEO/structured data, `llms.txt` / `llms-full.txt` / `pricing.md`, and `400` unit tests.

### Shipped in Batch 1 (Verified with Full `pnpm ci:verify`)
- **`ea568d1` — Commit 1 (P0 Functional Repairs):** Repaired `/analytics` and `get_project_analytics` (`read_at` vs non-existent `is_read`), fixed `bulk_triage_feedback` `mark_read`, synced `'jira'` enum in `packages/mcp-server`, repaired Switcher Importer (`user_agent`, `metadata.source`, `plan_frozen_at`, rate limits, `incrementFeedbackUsage`, `sanitizeExternalHttpUrl`, signal-to-feedback back-linking, smooth inbox refresh), and repaired Capture Link screenshot submissions (`feedback_media` schema contract, explicit 3 MB validation + `try/catch`, Storage orphan cleanup, `sanitizeCapturePageUrl`, optimistic CAS `max_uses` claim, webhook + owner email fanout).
- **`db0c5a2` — Commit 2 (Security, OAuth 2.1, JWT SSO, Private Boards & MRR Hardening):** Restored CSRF enforcement on `/api/mcp/oauth/approve`, enforced registered `client_id` + `redirect_uri` matching (with RFC 8252 loopback dynamic ports), exposed `WWW-Authenticate` + CORS on `/.well-known/*` and `/api/mcp/oauth/*`, isolated per-token rate-limit buckets, exposed active OAuth 2.1 client listing & revocation in `/api/projects/[id]/api-keys` + `ApiDocs`, fixed cross-subdomain `.feedbacks.dev` JWT SSO cookies + mandatory `exp`, enforced Private Board server-side access across `/p/[slug]`, OG images, `/api/widget/similar`, and all `/api/boards/[slug]/*` endpoints, added 6-digit HMAC email verification for `domain_allowlist` boards, replaced broken `end_users` partial-index upserts & `ILIKE` MRR wildcard lookups with exact-email `syncEndUserRecord` + verified-MRR protection, required TXT ownership proof in `verifyCustomDomainDns` + short-circuited deferred custom-domain middleware DB hits, and hardened Slack/Jira/GitHub/Linear webhooks.
- **Commit 3 (Hot-Path Performance & SSR Query Waterfalls):** Parallelized `POST /api/feedback` pre-checks and moved duplicate referral milestone work to `after()`, collapsed `/dashboard` into a single 6-way `Promise.all`, wrapped `getOrCreateBillingAccount` & `getUserEntitlementsOnly` in `React.cache`, reused memoized `getOwnedProjects` + added `escapePostgrestIlike` and screenshot columns in `/feedback`, and backfilled older high-MRR signal items in `signals-loader.ts`. Full `pnpm ci:verify` passed (`409` unit tests, `widget.js` `20,387 B gzip`, `52/52` route budgets green).

### Prioritized Backlog Queued for Execution

#### Batch 1: Critical Funcional Repairs, Security Hardening & Query Waterfalls
1. **Commit 1 - P0 Functional Repairs (`analytics`, `import`, `capture-links`, `mcp-control`):**
   - Repair `/analytics` and `get_project_analytics` MCP tool querying non-existent `feedback.is_read` instead of `feedback.read_at` (which silently zeroed out analytics charts) and fix `bulk_triage_feedback` `mark_read` handler + `packages/mcp-server` Jira enum parity.
   - Repair Switcher Importer (`POST /api/projects/[id]/import`) failing 100% of non-dry-run imports due to non-existent `feedback.source` column and missing `user_agent`; enforce `plan_frozen_at`, rate limiting, `usage_counters` quota accounting, `sanitizeHttpUrl` on `externalUrl`, signal-to-feedback linking, and smooth client refresh.
   - Repair Capture Link screenshot submissions (`POST /api/report/[token]`) failing 100% of the time due to `feedback_media` JSONB contract mismatch with `insert_feedback_with_quota`; enforce explicit 3 MB validation + `try/catch`, Storage orphan cleanup on quota rejection, `sanitizeHttpUrl` on `pageUrl`, atomic `use_count` / `max_uses` claiming, `plan_frozen_at` check on GET/POST, and webhook + Pro owner email fanout.
2. **Commit 2 - Security, OAuth 2.1 RFC Compliance, Private Boards, JWT SSO & MRR Hardening:**
   - OAuth 2.1: Restore CSRF protection on `/api/mcp/oauth/approve`, enforce registered `client_id` + `redirect_uri` matching (with RFC 8252 loopback port handling), expose `WWW-Authenticate` + CORS on `/.well-known/*` and `/api/mcp/oauth/*`, per-token rate-limit buckets, `mcpKeyLimit` + `plan_frozen_at` enforcement, active OAuth token listing & revocation in `/api/projects/[id]/api-keys` + UI, strict `S256` / `response_type=code` / `Cache-Control: no-store`, and `error=access_denied` cancel flow.
   - Private Boards & JWT SSO: Fix cross-subdomain SSO cookie (`app.feedbacks.dev` -> `www.feedbacks.dev`), require numeric `exp` (max 24h), bind board cookies to `slug` + `mode` + password fingerprint, enforce Private Board access server-side across `/p/[slug]` and all `/api/boards/[slug]/*` routes + `/api/widget/similar` + OG image + sitemap + directory, and require verified email ownership (confirmed session, verified SSO cookie, or emailed HMAC verification code) for `domain_allowlist` boards.
   - MRR & Webhooks: Fix `end_users` partial-index lookup/save (`42P10`), eliminate `ILIKE` `%` wildcard MRR spoofing, protect `mrr_verified` records from unverified `identify()`, short-circuit deferred custom-domain middleware DB queries + require TXT match in `verifyCustomDomainDns`, and harden Slack/Jira/GitHub/Linear webhooks (`UUID_RE`, signature-first Slack challenge, quota status check, retry dedupe, `plan_frozen_at`).
3. **Commit 3 - Hot-Path Performance & SSR Query Waterfalls:**
   - Parallelize `POST /api/feedback` pre-checks & dual media uploads and move duplicate milestone/end-user work to `after()`.
   - Collapse `/dashboard` sequential `Promise.all` stages into one parallel batch.
   - Memoize billing account/entitlements via `React.cache` for `/analytics`, reuse cached `getOwnedProjects` + escape `ILIKE` in `/feedback`, and load linked signal items by `signal_id` in `signals-loader.ts`.
   - Run full `pnpm ci:verify` and deploy Batch 1 via `./scripts/deploy-kvm.sh`.

#### Batch 2: Core-Loop UX Craft, Mobile 390px Perfection, Docs & SEO Alignment
4. **Commit 4 - Core-Loop UX, Billing Hydration Fix, Capture Links & Triage Delights:**
   - Fix `/billing` React #418 hydration mismatch, broken `'Feedbacks this month'` quota progress bar, dynamic Annual/Monthly table header, and yearly checkout fallback guard.
   - Upgrade `/report/[token]` with clipboard paste (`Cmd+V`), drag-and-drop, client-side resize, mobile `getDisplayMedia` detection, auto browser/viewport/locale context + transparency pill, query prefill, `<ThemeToggle />`, WCAG labels, and dedicated `Capture Links` install section.
   - Render attached screenshots inside Inbox `FeedbackTriagePreviewPane` + row badge, fix mobile `390x844` drawer footer button collision, truthful `getFeedbackSource()` labels, Signals status filter (`Active`/`Open`/`Planned`/`Shipped`) + search + `keydown` listener fix + mobile score truncation fix, richer `buildAgentFixPacket()`, Board `Manage` header CTA fix & `BoardProAccessCard` state sync, MCP Playground `Cmd+Enter`, inline webhook secret confirmations, and consistent plural "Feedbacks" labels.
5. **Commit 5 - Public Mobile 390px Responsive Polish:**
   - Fix shared `MarketingAcquisitionShell` mobile header `"Start fre"` clipping, remove duplicate floating theme toggle on `/featurebase-alternative` and `/userjot-alternative`, polish mobile comparison tables on `/pricing`, `/billing`, and `/*-alternative`, fix `/docs` mobile search truncation, and resolve viewport-resize width lock if reproducible.
6. **Commit 6 - Developer Docs, OAuth 2.1 Snippets, Widget Size Parity, Switcher Structured Data & `llms.txt`:**
   - Standardize all widget size claims to `~20 KB gzip` (`<25 KB` CI budget) and lock in `craft-perfection-sprint.test.ts`.
   - Document OAuth 2.1 zero-key connect, Capture Links, Switcher Importer, JWT SSO, Private Boards, Stripe/Dodo MRR enrichment, Jira/Slack webhooks, and 8 styles / 12 templates across `README.md`, `docs/MCP.md`, `/docs`, `llms.txt`, `llms-full.txt`, and `pricing.md`.
   - Add `TechArticle` + `BreadcrumbList` JSON-LD, Twitter/OG metadata, dated buyer-fit & migration sections to `/featurebase-alternative` and `/userjot-alternative`, cross-link acquisition/docs/boards footers, and add `noindex` + `robots.ts` disallows for `/report/` and `/mcp-oauth/`.
   - Run full `pnpm ci:verify`, deploy Batch 2 via `./scripts/deploy-kvm.sh`, and run live Desktop + Mobile browser verification.

### Operational Note for Owner (Non-Blocking, Untouched)
- Live `/boards` currently has 1 public directory-opted-in QA board (`Release Audit ... 2026` at `/p/release-audit-2026`). Left untouched per non-destructive data policy.
