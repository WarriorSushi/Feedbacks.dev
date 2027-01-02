import { PLAN_MATRIX } from '@feedbacks/shared'
import { DOCS_PAGES } from '@/lib/docs-content'
import { MCP_PROMPTS, MCP_RESOURCES, MCP_TOOLS } from '@/lib/remote-mcp-spec'
import { SITE_ORIGIN } from '@/lib/site'

export const dynamic = 'force-static'

const freePlan = PLAN_MATRIX.free
const proPlan = PLAN_MATRIX.pro

const docsList = DOCS_PAGES.map((page) => {
  const href = page.slug === 'overview' ? `${SITE_ORIGIN}/docs` : `${SITE_ORIGIN}/docs/${page.slug}`
  return `- ${page.title}: ${href}`
}).join('\n')

const content = `# feedbacks.dev

> feedbacks.dev is an agent-native feedbacks engine and Hosted Remote MCP platform: a ~20 KB gzip Flight-Recorder web widget (<25 KB CI budget) with lazy-loaded screenshot annotation & PII blur, zero-dependency Mobile SDK helpers (React Native / Expo, Flutter, SwiftUI, Jetpack Compose), Feedbacks.identify() + HS256 JWT SSO + Stripe/Dodo auto-MRR attribution, MRR-weighted AI Signals, 1-click Agent Fix Packets, ${MCP_TOOLS.length}-tool Streamable HTTP Remote MCP (OAuth 2.1 + scoped keys, ${MCP_RESOURCES.length} resources, ${MCP_PROMPTS.length} prompts), 1-click Canny/Featurebase/GitHub importer, zero-install Capture Links, public boards with JWT SSO & private access modes, and in-app What's New changelogs.

## Pricing and limits (flat, unlimited tracked voters)

- Free Forever ($${freePlan.monthlyPrice}/mo): ${freePlan.projectLimit} projects, ${freePlan.feedbackMonthlyLimit} feedbacks/month, full history, unlimited tracked voters, all ${MCP_TOOLS.length} Remote MCP tools (zero-key OAuth 2.1 + ${freePlan.mcpKeyLimit} scoped fb_live_ key), ${freePlan.captureLinkLimit} zero-install Capture Links, 1-click Canny/Featurebase/GitHub importer, AI Signals, Agent Fix Packets, ${freePlan.webhookEndpointLimit} active webhook endpoint (${freePlan.webhookDeliveryLogLimit} logs), GitHub/Linear/Jira closed-loop webhooks + Slack /feedbacks capture, ${freePlan.productUpdateActiveLimit} active What's New updates (${freePlan.analyticsDays}-day analytics).
- Pro Flat ($${proPlan.monthlyPrice}/mo month-to-month, or $${proPlan.yearlyMonthlyPrice}/mo billed annually at $${proPlan.yearlyPrice}/yr): unlimited projects, unlimited feedbacks, unlimited tracked voters, Seamless HS256 JWT End-User SSO & verified MRR, Private/Internal Boards (password, email domain allowlist, JWT-only), automatic Stripe & Dodo server-side MRR enrichment, unlimited scoped MCP keys & Capture Links, unlimited webhooks and delivery logs, instant email alerts & daily digests, voter notifications & changelog subscriber email broadcasts, custom branding (no attribution badge), unlimited What's New updates with scheduling & ${proPlan.productUpdateAnalyticsDays}-day CTR, and ${proPlan.analyticsDays}-day MRR & URL heatmap analytics.
- Machine-readable pricing spec: ${SITE_ORIGIN}/pricing.md
- Full agent-readable documentation corpus: ${SITE_ORIGIN}/llms-full.txt

## Canonical endpoints

- Marketing & documentation: ${SITE_ORIGIN}
- Authenticated dashboard & API: https://app.feedbacks.dev
- Hosted Remote MCP (Streamable HTTP, protocol 2025-03-26, OAuth 2.1 PKCE + scoped Bearer keys): https://app.feedbacks.dev/api/mcp
- One-command Claude Code connect: \`claude mcp add --transport http feedbacks https://app.feedbacks.dev/api/mcp\`
- OAuth 2.1 discovery: GET https://app.feedbacks.dev/.well-known/oauth-protected-resource & GET https://app.feedbacks.dev/.well-known/oauth-authorization-server
- Remote MCP discovery metadata: GET https://app.feedbacks.dev/api/mcp
- Public widget & mobile ingest: POST https://app.feedbacks.dev/api/feedback (publishable key in JSON \`apiKey\`)
- REST API v1 (Bearer or X-API-Key \`fb_live_...\`):
  - POST/GET https://app.feedbacks.dev/api/v1/feedback
  - GET/PATCH/DELETE https://app.feedbacks.dev/api/v1/feedback/{id}
  - POST https://app.feedbacks.dev/api/v1/feedback/{id}/notes
  - GET https://app.feedbacks.dev/api/v1/projects
  - GET https://app.feedbacks.dev/api/v1/projects/{id}
  - GET https://app.feedbacks.dev/api/v1/projects/{id}/setup-packet
  - GET/PATCH https://app.feedbacks.dev/api/v1/projects/{id}/feedback

## Key public pages

- Homepage: ${SITE_ORIGIN}
- Pricing: ${SITE_ORIGIN}/pricing
- Feedback widget overview: ${SITE_ORIGIN}/feedback-widget
- Next.js App Router guide: ${SITE_ORIGIN}/feedback-widget/nextjs
- Canny alternative comparison: ${SITE_ORIGIN}/canny-alternative
- Featurebase alternative comparison: ${SITE_ORIGIN}/featurebase-alternative
- UserJot alternative comparison: ${SITE_ORIGIN}/userjot-alternative
- Public product board directory: ${SITE_ORIGIN}/boards
- Early Adopter Programme (up to 12 months Pro): ${SITE_ORIGIN}/early-access
- Privacy policy: ${SITE_ORIGIN}/privacy
- Terms of service: ${SITE_ORIGIN}/terms

## Documentation (all ${DOCS_PAGES.length} pages)

${docsList}
`

export function GET() {
  return new Response(content, {
    headers: {
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
      'Content-Type': 'text/markdown; charset=utf-8',
    },
  })
}
