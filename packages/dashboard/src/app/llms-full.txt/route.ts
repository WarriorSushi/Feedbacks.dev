import { FORM_TEMPLATES, PLAN_MATRIX } from '@feedbacks/shared'
import { DOCS_PAGES, DOCS_REVISION, type DocsBlock } from '@/lib/docs-content'
import { MCP_PROMPTS, MCP_RESOURCES, MCP_TOOLS } from '@/lib/remote-mcp-spec'
import { SITE_ORIGIN } from '@/lib/site'

export const dynamic = 'force-static'

function renderBlock(block: DocsBlock): string {
  switch (block.type) {
    case 'paragraph':
      return block.text
    case 'heading':
      return `### ${block.title}`
    case 'list':
      return block.items.map((item) => `- ${item}`).join('\n')
    case 'steps':
      return block.items.map((item, idx) => `${idx + 1}. **${item.title}:** ${item.body}`).join('\n')
    case 'code':
      return `\`\`\`${block.language}\n${block.code}\n\`\`\``
    case 'table': {
      const header = `| ${block.columns.join(' | ')} |`
      const sep = `| ${block.columns.map(() => '---').join(' | ')} |`
      const rows = block.rows.map((row) => `| ${row.join(' | ')} |`).join('\n')
      return `${header}\n${sep}\n${rows}`
    }
    case 'callout':
      return `> **${block.title}:** ${block.body}`
  }
}

const freePlan = PLAN_MATRIX.free
const proPlan = PLAN_MATRIX.pro

const content = [
  '# feedbacks.dev (Full Agent-Readable Reference)',
  '',
  `Updated: ${DOCS_REVISION}`,
  `Canonical origin: ${SITE_ORIGIN}`,
  'Hosted API & Remote MCP origin: https://app.feedbacks.dev',
  'Widget bundle size: ~20 KB gzip (20,387 bytes; CI budget < 25,600 bytes) + lazy capture.mjs with Box/Arrow/PII-Blur annotation',
  '',
  '## Pricing & Limits',
  '',
  `- **Free ($${freePlan.monthlyPrice}/mo forever):** ${freePlan.projectLimit} projects, ${freePlan.feedbackMonthlyLimit} feedbacks/month, full history, unlimited tracked voters, ${MCP_TOOLS.length} Remote MCP tools, AI Signals, Agent Fix Packets, ${freePlan.webhookEndpointLimit} webhook endpoint (${freePlan.webhookDeliveryLogLimit} logs), ${freePlan.productUpdateActiveLimit} active What's New updates (7-day analytics).`,
  `- **Pro ($${proPlan.monthlyPrice}/mo flat):** Unlimited projects, unlimited feedbacks, unlimited tracked voters, unlimited webhooks and logs, email alerts & daily digests, voter notifications, custom branding, unlimited What's New updates with scheduling & 90-day analytics.`,
  '',
  `## Hosted Remote MCP Tools (${MCP_TOOLS.length})`,
  '',
  'Endpoint: `POST https://app.feedbacks.dev/api/mcp` (`Authorization: Bearer fb_live_...` or `X-API-Key: fb_live_...`, protocol `2025-03-26`).',
  '',
  ...MCP_TOOLS.map(
    (tool) => `- \`${tool.name}\` (scopes: ${tool.requiredScopes.map((s) => `\`${s}\``).join(' | ')}): ${tool.description}`,
  ),
  '',
  `## MCP Resources (${MCP_RESOURCES.length})`,
  '',
  ...MCP_RESOURCES.map((res) => `- \`${res.uri}\` (${res.name}): ${res.description}`),
  '',
  `## MCP Prompts (${MCP_PROMPTS.length})`,
  '',
  ...MCP_PROMPTS.map((prompt) => `- \`${prompt.name}\`: ${prompt.description}`),
  '',
  `## Form Studio Templates (${FORM_TEMPLATES.length})`,
  '',
  ...FORM_TEMPLATES.map(
    (tpl) => `- \`${tpl.id}\` (${tpl.category}): **${tpl.name}** - ${tpl.tagline}`,
  ),
  '',
  '## Full Documentation',
  '',
  ...DOCS_PAGES.flatMap((page) => [
    `## ${page.title}`,
    `URL: ${page.slug === 'overview' ? `${SITE_ORIGIN}/docs` : `${SITE_ORIGIN}/docs/${page.slug}`}`,
    '',
    page.description,
    '',
    ...page.blocks.map((block) => `${renderBlock(block)}\n`),
  ]),
].join('\n')

export function GET() {
  return new Response(content, {
    headers: {
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
      'Content-Type': 'text/markdown; charset=utf-8',
    },
  })
}
