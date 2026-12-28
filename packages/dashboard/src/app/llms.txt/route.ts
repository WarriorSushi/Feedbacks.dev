import { SITE_ORIGIN } from '@/lib/site'

export const dynamic = 'force-static'

const content = `# feedbacks.dev

> feedbacks.dev is an agent-native feedback engine & Hosted Remote MCP platform (<20KB Flight-Recorder widget + Feedbacks.identify() MRR + AI Signals + Agent Fix Packets + 28-tool Streamable HTTP MCP + Public Voting Boards + In-App Changelog + Mobile iOS/Android SDK helpers).

## Canonical locations

- Public website and documentation: ${SITE_ORIGIN}
- Authenticated console & API: https://app.feedbacks.dev
- Hosted Remote MCP endpoint (Streamable HTTP): https://app.feedbacks.dev/api/mcp
- REST API v1 endpoints: https://app.feedbacks.dev/api/v1/feedback, https://app.feedbacks.dev/api/v1/feedback/{id}, https://app.feedbacks.dev/api/v1/feedback/{id}/notes, https://app.feedbacks.dev/api/v1/projects
- Public board directory: ${SITE_ORIGIN}/boards

## Product capabilities

- Sub-20KB Flight-Recorder web widget with 12 curated form templates, 7 button styles, custom fields, and header artwork
- Native Mobile App support (React Native / Expo, Flutter, iOS SwiftUI, Android Jetpack Compose)
- Feedbacks.identify() customer MRR attribution and AI Signal clustering
- 28-tool Hosted Remote MCP server with least-privilege scoped keys (fb_live_...) and MCP 2025-03-26 tool annotations
- 1-click Agent Fix Packets for Claude Code, Cursor, Windsurf, and Antigravity
- Public voting boards with live duplicate deflection and in-app What's New changelog
- Per-project closed-loop webhooks for GitHub Issues and Linear plus Slack, Discord, and signed generic webhooks

## Start here

- Product overview: ${SITE_ORIGIN}
- Quickstart: ${SITE_ORIGIN}/docs/quickstart
- Website installation: ${SITE_ORIGIN}/docs/install/website
- Framework installation: ${SITE_ORIGIN}/docs/install/frameworks
- Mobile app installation (iOS & Android): ${SITE_ORIGIN}/docs/install/mobile
- Webhook integrations: ${SITE_ORIGIN}/docs/integrations/webhooks
- REST API: ${SITE_ORIGIN}/docs/api/rest
- Hosted Remote MCP (28 tools): ${SITE_ORIGIN}/docs/api/mcp

## Trust and limits

- Security: ${SITE_ORIGIN}/docs/operate/security
- Product limits: ${SITE_ORIGIN}/docs/operate/limits
- Privacy policy: ${SITE_ORIGIN}/privacy
- Terms of service: ${SITE_ORIGIN}/terms
`

export function GET() {
  return new Response(content, {
    headers: {
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
      'Content-Type': 'text/markdown; charset=utf-8',
    },
  })
}
