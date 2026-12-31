# feedbacks.dev Product, Pricing, UX, Security & ASCII Craft Masterplan

**Date:** 2026-12-31  
**Account Upgraded for Testing:** `pashaseenainc@gmail.com` (Complimentary Pro active through `2036-12-31`, all projects unfrozen)

---

## 1. Pricing & Fair-Use Economics

Literal "unlimited everything" at $19/mo flat is risky because one heavy agency or abusive script can wipe out the margin of 20 normal Pro users across Supabase storage/egress, Resend email alerts, webhook fanout, AI clustering tokens, and MCP compute.

### Recommended 3-Tier Fair-Use Model

Keep the live **Free ($0)** and **Pro ($19/mo)** checkout active now, and add **Scale ($49/mo)** once its Dodo Payments SKU is created:

| Feature | Free ($0/mo) | Pro ($19/mo) | Scale ($49/mo) [Planned SKU] |
| --- | --- | --- | --- |
| Live Projects | 2 | 10 | Unlimited |
| Feedback / Month | 500 | 5,000 | 50,000 |
| History Retention | 90 days | 1 year | Unlimited |
| Email Alerts & Digests | Off | 1,000 / mo | 10,000 / mo |
| Webhook Endpoints | 1 | 10 | Unlimited |
| Remote MCP & REST Calls | 1,000 / mo | 50,000 / mo | 500,000 / mo |
| White-label Branding | No | Yes | Yes |
| Screenshot Storage | 250 MB | 5 GB | 50 GB |

Use soft overage warnings (80% / 100%) and a 7-day grace window instead of hard silent lockouts.

---

## 2. Shipped Improvements in This Release

1. **Mobile `/auth` Artwork:** Added a sleek `116px` kinetic ASCII ripple header banner above the sign-in form on mobile (`lg:hidden`).
2. **ASCII Art & Terminal Animation System:** Added `packages/dashboard/src/components/ui/ascii-art.tsx` (`AsciiDashboardHero`, `AsciiLoader`, `AsciiEmptyArt`) adapting cleanly to light and dark themes with `prefers-reduced-motion` support, plus upgraded `TsSpinner` and added `(dashboard)/error.tsx` and `(dashboard)/loading.tsx`.
3. **3rd-Grade Simple Sidebar & Icon-Only Theme Toggle:** Switched `defaultTheme="system"`, moved icon-only Sun/Moon/Laptop toggle directly into the sidebar footer (removed from account dropdown & desktop topbar), and renamed navigation to **Feedback** (`Home`, `Inbox`, `Top Issues`), **Your App** (`Feedback Form`, `Public Board`, `Updates`), and **Connect** (`Install`, `API & AI`, `Webhooks`).
4. **Universal Contextual Right Sidebar Panel Stack:** Added push/pop contextual guide panels (`captcha-guide`, `platform-guide`, `plan-limits`, `mcp-cheatsheet`) with `"<- Back to Copilot"` preservation, plus upgraded `/feedback-form` readiness checklist.
5. **`/projects/new` 2-Column Split & Plan Limit Dialog:** Live `WidgetFormPreview` on the right updating as you type/select, clear Web vs Mobile vs Web + Mobile explanation trigger, visible Default + curated templates, never-dead submit button with inline empty-name error, upfront limit warning, and accessible Plan Limit modal.
6. **Widget Branding, Custom Compact Icon & 13 Header Arts:** `feedbacks` in signature pink (`#D94D73` light / `#F386A1` dark) + `.dev` in black/white, 8 selectable launcher icons (`buttonIcon`), 13 header art options, sleek compact dropdown pickers in Form Studio, explicit clickable color picker affordance (`Pipette` + `Pick`), and `Use default` template button.
7. **CAPTCHA Security Fix (Real Bug Resolved):** Fixed the bug where BYO customer site keys were verified against platform secrets. Added AES-256-GCM encrypted per-project secret storage (`/api/projects/[id]/captcha-secret`), Managed hCaptcha fallback (zero keys required), and in-sidebar setup guidance.
8. **Stripe-Inspired Documentation (`/docs`):** `Cmd+K` / `/` search, 4-card Quickstart Path Grid on `/docs`, active scroll-spy TOC, helpfulness feedback row, clean blue/lapis active nav bar, and refined code blocks.
