# feedbacks.dev Remote MCP & Agent Setup

Connect ChatGPT, Claude.ai, Claude Code, Cursor, Windsurf, or your own customer support chatbots directly to **feedbacks.dev** over **Streamable HTTP** (`https://app.feedbacks.dev/api/mcp`) using named, least-privilege project API keys.

## Hosted Remote MCP Endpoint (Recommended - Zero Local Install)

```text
https://app.feedbacks.dev/api/mcp
```

Authenticate using either header:

```text
Authorization: Bearer fb_live_your_scoped_key
X-API-Key: fb_live_your_scoped_key
```

Create separate, least-privilege keys per bot or developer in **Dashboard -> Remote MCP & API Hub**:

| Preset | Scopes Included | Best For |
| :--- | :--- | :--- |
| **Support Chatbot** | `feedback:read`, `feedback:write`, `board:read`, `updates:read`, `signals:read` | Customer-facing bots checking known issues & logging deduplicated requests |
| **AI Coding Agent** | `feedback:read`, `feedback:write`, `signals:read`, `signals:write`, `agent:specs`, `updates:read`, `updates:write`, `project:read`, `setup:read` | Claude Code, Cursor, Codex, Devin |
| **Analytics & Digest Bot** | `feedback:read`, `signals:read`, `board:read`, `updates:read`, `analytics:read`, `project:read` | Read-only executive product briefs in ChatGPT / Claude.ai / Slack |
| **Full Automation** | All 13 project scopes | Trusted internal pipelines |

## Available Remote MCP Tools (15 Tools)

### Chatbot & Support Tools
- `check_known_issues` - Match a user's bug or question against tracked issues, returning status and official team replies before escalating
- `submit_or_upvote_feedback` - Submit new feedback or automatically deduplicate & upvote an existing request while attaching customer plan/MRR
- `get_public_roadmap` - Read public voting board items sorted by votes
- `get_recent_releases` - Read published What's New changelog updates so chatbots can tell users what recently shipped

### AI Coding Agent Tools
- `get_agent_fix_packet` - Compile an executable engineering spec (Markdown + JSON) with user quotes, MRR impact, captured console errors, failed API requests, and breadcrumbs
- `list_top_signals` - List clustered product signals ranked by revenue-weighted Impact Score
- `mark_shipped_and_notify` - Close the loop by marking a feedback item or signal shipped and posting a public team reply
- `draft_release_note` - Draft a What's New release note for review

### Triage, Search & Analytics Tools
- `get_project_overview` - Project stats, unread counts, average rating, and top MRR signals
- `list_feedback` - Filter feedback by status, type, priority, minimum customer MRR, and keyword
- `get_feedback_detail` - Read full feedback details including Flight-Recorder telemetry and team notes
- `search_feedback` - Search messages, tags, and companies
- `triage_feedback` - Update status, priority, tags, or post an internal note / public reply
- `get_analytics_summary` - Velocity, ratings, MRR represented, and top keywords
- `get_project_setup_packet` - Exact widget install snippet and `Feedbacks.identify()` SDK snippet

## MCP Resources & Prompts

- **Resources**: `feedbacks://project/overview`, `feedbacks://signals/top`, `feedbacks://roadmap/public`, `feedbacks://releases/recent`
- **Prompts**: `triage_inbox`, `weekly_product_brief`, `fix_top_bug`

## Quick Connect

### Claude Code (Remote HTTP)

```bash
claude mcp add --transport http feedbacks https://app.feedbacks.dev/api/mcp \
  --header "Authorization: Bearer fb_live_your_key"
```

### Remote HTTP for Cursor

```json
{
  "mcpServers": {
    "feedbacks": {
      "url": "https://app.feedbacks.dev/api/mcp",
      "headers": {
        "Authorization": "Bearer fb_live_your_key"
      }
    }
  }
}
```

### Any Support Chatbot (Direct HTTP JSON-RPC)

```bash
curl -X POST https://app.feedbacks.dev/api/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer fb_live_your_key" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "check_known_issues",
      "arguments": { "query": "csv export fails" }
    }
  }'
```

## Legacy Local Stdio Transport (Optional Fallback)

If your client only supports local stdio MCP servers:

## Claude Code

```bash
claude mcp add --transport stdio feedbacks --env FEEDBACKS_API_KEY=fb_live_your_key -- npm exec --yes --package=https://app.feedbacks.dev/mcp/feedbacks-mcp-server-1.0.0.tgz -- feedbacks-mcp
```

## Cursor

```json
{
  "mcpServers": {
    "feedbacks": {
      "type": "stdio",
      "command": "npm",
      "args": ["exec", "--yes", "--package=https://app.feedbacks.dev/mcp/feedbacks-mcp-server-1.0.0.tgz", "--", "feedbacks-mcp"],
      "env": {
        "FEEDBACKS_API_KEY": "${env:FEEDBACKS_API_KEY}",
        "FEEDBACKS_API_URL": "https://app.feedbacks.dev"
      }
    }
  }
}
```

## Generic MCP Clients

Use either Streamable HTTP (`https://app.feedbacks.dev/api/mcp`) with `Authorization: Bearer fb_live_...` or the stdio command above.
