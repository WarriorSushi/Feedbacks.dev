# feedbacks.dev UI/UX Audit

Date: 2026-07-03
Last audited & marked: 2026-12-28 (`ALL P1/P2/P3 ITEMS DONE`)

## Scope

Reviewed the deployed product and the local production build with the disposable test account across:

- Dashboard, inbox, projects, project setup, integrations, API, billing, tutorials, settings
- Owner public-board directory, public directory, and a live public board
- 1440x900 desktop and 390x844 mobile viewports
- Light and dark themes on the primary authenticated surfaces
- Loading states, horizontal overflow, browser errors, control labels, and mobile target sizes

No console/page errors or horizontal viewport overflow were found on the tested routes.

## Follow-Up Implemented [DONE]

The 3 July follow-up completed the five requested audit priorities:

- Public discovery now renders 24 boards per page instead of all 204 at once. `[DONE]`
- The authenticated Public Boards route is a management-first owner view, separate from global discovery. `[DONE]`
- Seven real-surface spotlight tutorials support route changes, progress, resume, retake, and completion without practice-mode replicas. `[DONE]`
- Search and sort controls have accessible names; mobile filter and project-tab rails expose overflow with edge fades and snap points. `[DONE]`
- The redundant sidebar project tree was removed, setup steps were compacted on mobile, and dark surfaces now use a clearer neutral elevation scale. `[DONE]`

The final polish follow-up (July through December 2026) completed the remaining lower-priority items plus next-generation console layout upgrades:

- Dashboard help now adapts to activation: spacious single-flow `/dashboard` executive layout with KPI strip, recent feedback, and compact `DashboardRefresher` bar. `[DONE]`
- The public directory mobile hero and controls are compressed so search and browsing begin substantially earlier. `[DONE]`
- Project choice persists across routes; Projects remains the all-project selection surface, while Integrations and API open the project selected in the sidebar directly. `[DONE]`
- Primary routes have distinct browser titles, route-aware topbar breadcrumbs, 1-click Light/Dark/System theme toggle, and 40-44px mobile touch targets. `[DONE]`
- Supabase/Linear-style `RightDrawer` slide-over sheets adopted across Feedback Inbox, AI Signals, Remote MCP & API Hub, Outbound Integrations, and Closed-Loop Auto-Ship settings to keep center canvases uncluttered and wide. `[DONE]`

## Scores (Original 2026-07-03 Baseline -> 2026-12-28 Remediated)

| Area | Baseline | 2026-12-28 Status | Summary |
| --- | ---: | --- | --- |
| Accessibility | 2.5/4 | `DONE` | Persistent accessible labels on search/filter controls, focus-managed `RightDrawer` dialogs (`aria-modal`, Escape, focus restore), 44px mobile touch targets, `prefers-reduced-motion` mascot support. |
| Performance UX | 2.5/4 | `DONE` | Paginated public board directory (24/page), `widget.js` < 20 KB gzip, all 39 route budgets passing, zero CSP chunk blocks (`ssr: false` on dynamic tabs). |
| Responsive UX | 3/4 | `DONE` | Zero horizontal overflow at 390px and 1280px+, Right Context Rail defaults closed and docks inline only at `>= 1536px`, slide-over `RightDrawer` adapts to mobile full-width. |
| Theming | 2.5/4 | `DONE` | Full Light/Dark/System 1-click topbar switcher, distinct neutral dark surface hierarchy, Light/Dark themed `/early-access` captcha box, zero contrast gaps. |
| Interaction design | 2.5/4 | `DONE` | 3-group left sidebar (`Core`, `Collect & Ship`, `Connect`), spacious single-flow `/dashboard`, and slide-over `RightDrawer` inspectors/editors across Inbox, Signals, MCP Hub, and Integrations. |

## Priority Findings

### P1 - Paginate the public board directory [DONE]

Renders 24 boards per page with server-backed filtering and explicit pagination preserving URL params.

### P1 - Make owner boards a management surface [DONE]

Authenticated Public Boards route is an owner-management view showing publication state, counts, preview, and settings, with global discovery behind a clear action.

### P1 - Turn topic tutorials into actual guided lessons [DONE]

Seven route-aware spotlight lessons run on real product surfaces with step-by-step progress, resume, skip, retake, and completion.

### P1 - Label search and filter controls [DONE]

All inbox, directory, and public-board search/filter/sort controls have persistent accessible labels (`aria-label` or visible `<label>`).

## Important Improvements

### P2 - Reduce project-page navigation layers [DONE]

Unified single project workspace navigation in the left sidebar (`Core`, `Collect & Ship`, `Connect`) with route-aware topbar breadcrumbs.

### P2 - Give mobile horizontal rails an affordance [DONE]

Trailing edge cues and snap scrolling applied on horizontally scrollable mobile rails.

### P2 - Compress the public-directory mobile hero [DONE]

Compact mobile hero and 3-column summary row bring search and board results into the first viewport.

### P2 - Make the dashboard adapt after activation [DONE]

Replaced cramped side-by-side quickstart rail with a full-width executive layout and compact dismissible `DashboardRefresher` bar.

### P2 - Strengthen dark-mode hierarchy [DONE]

Neutral charcoal elevation tokens separate canvas, cards, borders, and muted text cleanly across Light and Dark modes.

### P2 - Clarify billing state [DONE]

Plain-language plan and entitlement summaries across Billing, Integrations, and project limits (Dodo Payments intentionally kept in test mode per owner directive).

## Lower-Priority Polish

### P3 - Prepare project selectors for larger accounts [DONE]

Global sidebar project switcher persists active project across routes; Integrations and API open the selected project workspace directly.

### P3 - Increase compact mobile targets [DONE]

Primary mobile controls meet 40-44px tap target sizing without bloating desktop density.

### P3 - Use route-specific browser titles consistently [DONE]

Primary authenticated and public routes set distinct document titles and matching topbar breadcrumbs.

## What Is Working

- Zero console/page errors or CSP violations on live `www.feedbacks.dev` and `app.feedbacks.dev`.
- Consistent 3-group sidebar, route-aware topbar with 1-click theme switcher, and `RightDrawer` slide-over architecture.
- High-density full-width Inbox and AI Signals tables with instant right-drawer triage and Agent Fix Spec copy.
- 12 FPS pixel-art living logo mascot (pure 1 pill bar + 2 dots face) across landing, empty states, and verification flows.
- Compact screenshot preview, mobile telemetry cards, and custom field telemetry cards inside Inbox, Detail, Signals, and Fix Packets.
