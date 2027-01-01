import { NextResponse } from 'next/server'
import { PLAN_MATRIX } from '@feedbacks/shared'

export async function GET() {
  const free = PLAN_MATRIX.free
  const pro = PLAN_MATRIX.pro

  const markdown = `# feedbacks.dev Pricing Specification

Last updated: 2027-01-02
Billing model: Flat workspace rate. Unlimited tracked voters on every plan.

## Free Plan ($${free.monthlyPrice}/month forever)
- Projects: ${free.projectLimit}
- Monthly feedbacks: ${free.feedbackMonthlyLimit}
- Tracked voters / commenters: Unlimited
- Feedbacks history: Full history
- Widget: Flight-Recorder widget (~20 KB gzip, CI budget 25 KB gzip) + lazy screenshot annotation (box, arrow, PII blur)
- Remote MCP: All 36 Streamable HTTP tools (OAuth 2.1 + ${free.mcpKeyLimit} scoped fb_live_ key per project)
- Capture links: ${free.captureLinkLimit} active zero-install links
- Switcher importer: Canny JSON/CSV, Featurebase CSV, GitHub Issues
- Outbound webhooks: ${free.webhookEndpointLimit} endpoint (${free.webhookDeliveryLogLimit} delivery logs)
- Closed-loop auto-ship: GitHub, Linear, Jira Cloud webhooks + Slack /feedbacks capture
- What's New updates: ${free.productUpdateActiveLimit} active updates (7-day stats)
- Analytics: ${free.analyticsDays}-day overview

## Pro Plan ($${pro.monthlyPrice}/month flat, or $${pro.yearlyMonthlyPrice}/month billed annually at $${pro.yearlyPrice}/year)
- Projects: Unlimited
- Monthly feedbacks: Unlimited
- Tracked voters / commenters: Unlimited
- Custom domain: Included (feedback.yourdomain.com via CNAME + TXT verification)
- Seamless JWT End-User SSO & verified MRR: Included (HS256)
- Private / internal boards: Included (password, email domain allowlist, JWT-only)
- Automatic Stripe & Dodo MRR enrichment: Included (server-side, cached 24h)
- Remote MCP: All 36 tools (OAuth 2.1 + Unlimited scoped fb_live_ keys)
- Zero-install capture links: Unlimited
- Outbound webhooks & delivery logs: Unlimited
- What's New updates: Unlimited + scheduling + ${pro.productUpdateAnalyticsDays}-day stats + subscriber email broadcasts
- Analytics: ${pro.analyticsDays}-day MRR, URL heatmaps & CTR
- Email alerts, daily digests & voter notifications: Included
- Custom branding & branding removal: Included
`

  return new NextResponse(markdown, {
    status: 200,
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  })
}
