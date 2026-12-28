# feedbacks.dev Hosted Remote MCP & Stdio Server

`feedbacks.dev` provides a **zero-install Hosted Remote MCP server** over Streamable HTTP (`2025-03-26`) with **28 tools**, **4 resources**, **3 prompts**, MCP tool annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`), and least-privilege scoped API keys (`fb_live_...`).

- **Endpoint:** `https://app.feedbacks.dev/api/mcp`
- **Auth headers:** `Authorization: Bearer fb_live_...` or `X-API-Key: fb_live_...`
- **Key management & Playground:** Open any project -> **Remote MCP & API** (`/projects/<id>/api`)

---

## Quick Client Configuration

### Claude Code
```bash
claude mcp add --transport http feedbacks https://app.feedbacks.dev/api/mcp \
  --header "Authorization: Bearer fb_live_YOUR_SCOPED_KEY"
```

### Remote HTTP: Cursor (`.cursor/mcp.json`)
```json
{
  "mcpServers": {
    "feedbacks": {
      "url": "https://app.feedbacks.dev/api/mcp",
      "headers": {
        "Authorization": "Bearer fb_live_YOUR_SCOPED_KEY"
      }
    }
  }
}
```

### VS Code (`.vscode/mcp.json`)
```json
{
  "servers": {
    "feedbacks": {
      "type": "http",
      "url": "https://app.feedbacks.dev/api/mcp",
      "headers": {
        "Authorization": "Bearer fb_live_YOUR_SCOPED_KEY"
      }
    }
  }
}
```

### Windsurf / Antigravity (`mcp_config.json`)
```json
{
  "mcpServers": {
    "feedbacks": {
      "serverUrl": "https://app.feedbacks.dev/api/mcp",
      "headers": {
        "Authorization": "Bearer fb_live_YOUR_SCOPED_KEY"
      }
    }
  }
}
```

### Codex CLI (`~/.codex/config.toml`)
```toml
[mcp_servers.feedbacks]
url = "https://app.feedbacks.dev/api/mcp"
http_headers = { Authorization = "Bearer fb_live_YOUR_SCOPED_KEY" }
```

### ChatGPT / Claude.ai Connectors
- **Server URL:** `https://app.feedbacks.dev/api/mcp`
- **Authentication:** Bearer token (`fb_live_YOUR_SCOPED_KEY`)

---

## All 28 Remote MCP Tools

| Tool | Required Scope | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `get_project_overview` | `project:read` or `analytics:read` | Read | Exact counts, avg rating, top MRR signals, recent releases |
| `get_project_config` | `project:read` or `setup:read` | Read | Remote widget config, public board status, redacted webhooks |
| `check_known_issues` | `feedback:read` / `board:read` / `signals:read` | Read | Chatbot-first match against tracked bugs, roadmap, and team replies |
| `search_public_roadmap` | `board:read` | Read | Search public voting board items by query, status, or type |
| `get_public_roadmap` | `board:read` | Read | List public voting board sorted by votes |
| `submit_or_upvote_feedback` | `feedback:write` | Write | Submit feedback or deduplicate & upvote existing request with MRR |
| `get_feedback_status` | `feedback:read` or `board:read` | Read | Look up status, linked signal status, votes, and official replies |
| `list_feedback` | `feedback:read` | Read | Filter feedback by status, type, priority, min MRR, search, cursor |
| `get_feedback_detail` | `feedback:read` | Read | Full feedback record with Flight-Recorder telemetry, signal & notes |
| `search_feedback` | `feedback:read` | Read | Search across feedback messages, customer companies, and tags |
| `triage_feedback` | `signals:write` / `board:write` / `project:write` | Write | Update status, priority, tags, or add internal note / public reply |
| `archive_feedback` | `signals:write` or `project:write` | Write | Archive/restore feedback or toggle read/unread state |
| `publish_to_board` | `board:write` | Write | Publish or unpublish feedback on the public voting board |
| `list_top_signals` | `signals:read` | Read | Revenue-weighted clustered signals sorted by Impact Score |
| `merge_into_signal` | `signals:write` | Write | Merge feedback items into a new or existing signal cluster |
| `update_signal` | `signals:write` | Write | Update signal status/priority/title or link GitHub/Linear issue |
| `list_actionable_bugs` | `agent:specs` | Read | Open bugs ranked by MRR impact, severity, and captured telemetry |
| `get_agent_fix_packet` | `agent:specs` | Read | Executable Markdown + JSON engineering fix spec with errors/APIs |
| `get_weekly_digest` | `analytics:read` / `signals:read` / `project:read` | Read | Executive weekly summary of velocity, MRR signals, bugs & releases |
| `get_analytics_summary` | `analytics:read` | Read | Velocity, type/status breakdown, ratings, MRR & keywords |
| `get_recent_releases` | `updates:read` or `board:read` | Read | Recently published What's New release notes |
| `list_release_notes` | `updates:read` or `updates:write` | Read | Draft, published, and archived release notes with visibility |
| `draft_release_note` | `updates:write` | Write | Create a draft What's New release note |
| `publish_release_note` | `updates:write` | Write* | Publish a draft or create+publish a release note (plan limits enforced) |
| `mark_shipped_and_notify` | `signals:write` or `updates:write` | Write* | Close loop: mark shipped, post public reply, draft note, notify |
| `get_project_setup_packet` | `setup:read` or `project:read` | Read | Exact embed snippets, `Feedbacks.identify()`, mobile guide & verify URL |
| `list_form_templates` | `project:read` or `setup:read` | Read | All 12 templates, 4 style presets, 7 button styles, header art |
| `configure_feedback_form` | `project:write` | Write | Apply template, style, copy, colors & custom fields remotely |

`Write*` = triggers external customer notifications or public publication (`destructiveHint: true, openWorldHint: true`).

---

## Legacy Local Stdio Transport

Prefer the Hosted Remote HTTP endpoint above. If an older MCP client only supports `stdio`, pass `FEEDBACKS_API_KEY` via environment variables (never CLI flags, so keys stay out of shell history and process listings).

### Claude Code (Stdio Fallback)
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
      "args": [
        "exec",
        "--yes",
        "--package=https://app.feedbacks.dev/mcp/feedbacks-mcp-server-1.0.0.tgz",
        "--",
        "feedbacks-mcp"
      ],
      "env": {
        "FEEDBACKS_API_KEY": "${env:FEEDBACKS_API_KEY}",
        "FEEDBACKS_API_URL": "https://app.feedbacks.dev"
      }
    }
  }
}
```

## Generic MCP Clients
Point any Streamable HTTP MCP client at `https://app.feedbacks.dev/api/mcp` with `Authorization: Bearer fb_live_YOUR_SCOPED_KEY`.
