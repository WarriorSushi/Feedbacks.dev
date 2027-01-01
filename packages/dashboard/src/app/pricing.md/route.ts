import { PLAN_MATRIX } from '@feedbacks/shared'
import { SITE_ORIGIN } from '@/lib/site'

export const dynamic = 'force-static'

const freePlan = PLAN_MATRIX.free
const proPlan = PLAN_MATRIX.pro

const content = `# Pricing - feedbacks.dev

Canonical pricing page: ${SITE_ORIGIN}/pricing
Last updated: 2026-12-30

feedbacks.dev uses flat pricing with unlimited tracked voters on every plan. We do not charge per tracked user, voter, or commenter.

## Free Forever
- Price: $${freePlan.monthlyPrice}/month (no credit card required)
- Projects: ${freePlan.projectLimit}
- Monthly feedback: ${freePlan.feedbackMonthlyLimit}
- Tracked voters / commenters: Unlimited
- History retention: Full history
- Widget: <20 KB gzip Flight-Recorder widget (CI-enforced byte budget), 12 Form Studio templates, up to 3 custom fields
- Mobile helpers: React Native / Expo, Flutter, SwiftUI, Jetpack Compose
- Developer & AI access: REST API v1, 36-tool Hosted Remote MCP server (up to 25 scoped keys per project), AI Signals, 1-click Agent Fix Packets
- Public voting boards & duplicate deflection: Included
- Outbound webhooks: ${freePlan.webhookEndpointLimit} active endpoint (${freePlan.webhookDeliveryLogLimit} delivery history logs)
- What's New Product Updates: ${freePlan.productUpdateActiveLimit} active updates, immediate publish, 7-day analytics
- Email alerts & daily digests: Not included
- Branding: feedbacks.dev attribution badge shown

## Pro Flat
- Price: $${proPlan.monthlyPrice}/month flat (month-to-month, no annual commitment required)
- Projects: Unlimited
- Monthly feedback: Unlimited
- Tracked voters / commenters: Unlimited
- History retention: Full history
- Widget & Mobile helpers: Everything in Free
- Developer & AI access: Everything in Free (36 Remote MCP tools, REST API v1, AI Signals, Agent Fix Packets) + 365-day Pro Analytics & Subscriber Changelog Emails
- Public voting boards & duplicate deflection: Included
- Outbound webhooks: Unlimited active endpoints and unlimited delivery history logs
- What's New Product Updates: Unlimited active updates, scheduled publishing, 90-day analytics
- Email alerts, daily digests & voter notifications: Included
- Branding: Custom branding (attribution badge removed)

## Early Adopter Programme
- Limited to 100 activated members
- Complete guided onboarding and share one monthly product check-in to extend Pro by 1 month at a time, up to 12 total months
- Five-year Pro list price protection from enrolment
- Details: ${SITE_ORIGIN}/early-access

## Downgrade Policy
- Paid access remains active through the provider-authoritative paid-through date.
- At expiry, workspaces return to Free limits without deleting projects or feedback items.
- Projects beyond the Free allowance are safely frozen and automatically restored upon upgrading again.
`

export function GET() {
  return new Response(content, {
    headers: {
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
      'Content-Type': 'text/markdown; charset=utf-8',
    },
  })
}
