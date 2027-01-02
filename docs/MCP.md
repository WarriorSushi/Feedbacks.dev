# feedbacks.dev Hosted Remote MCP & Stdio Server

`feedbacks.dev` provides a **zero-install Hosted Remote MCP server** over Streamable HTTP (`2025-03-26`) with **36 tools**, **4 resources**, **3 prompts**, MCP tool annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`), **OAuth 2.1 PKCE dynamic client registration**, and least-privilege scoped API keys (`fb_live_...`).

- **Endpoint:** `https://app.feedbacks.dev/api/mcp`
- **Authentication:** Zero-key **OAuth 2.1 PKCE** (`/.well-known/oauth-protected-resource` + `/.well-known/oauth-authorization-server`) OR `Authorization: Bearer fb_live_...` / `X-API-Key: fb_live_...`
- **Key & OAuth management + Playground:** Open any project -> **Remote MCP & API** (`/projects/<id>/api`)

---

## Quick Client Configuration

### Claude Code (Zero-Key OAuth 2.1 or Scoped Key)
```bash
# Option A: Zero-key OAuth 2.1 browser connect (recommended)
claude mcp add --transport http feedbacks https://app.feedbacks.dev/api/mcp

# Option B: Least-privilege scoped key
claude mcp add --transport http feedbacks https://app.feedbacks.dev/api/mcp \
  --header "Authorization: Bearer fb_live_YOUR_SCOPED_KEY"
```

### ChatGPT / Claude.ai Connectors
- **Server URL:** `https://app.feedbacks.dev/api/mcp`
- **Authentication:** Bearer token (`fb_live_YOUR_SCOPED_KEY`)

### Antigravity (`mcp_config.json`)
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

### Codex App & Codex CLI (macOS, Windows, Linux)
Save in `~/.codex/config.toml` (macOS/Linux) or `%USERPROFILE%\.codex\config.toml` (Windows):
```toml
[mcp_servers.feedbacks]
url = "https://app.feedbacks.dev/api/mcp"
http_headers = { Authorization = "Bearer fb_live_YOUR_SCOPED_KEY" }
```

### Claude Desktop App (macOS, Windows, Linux)
Save in `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS), `%APPDATA%\Claude\claude_desktop_config.json` (Windows), or `~/.config/Claude/claude_desktop_config.json` (Linux):
```json
{
  "mcpServers": {
    "feedbacks": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://app.feedbacks.dev/api/mcp", "--header", "Authorization: Bearer fb_live_YOUR_SCOPED_KEY"]
    }
  }
}
```

---

## All 36 Remote MCP Tools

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
| `update_signal` | `signals:write` | Write | Update signal status/priority/title or link GitHub, Linear, or Jira issue |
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
| `list_form_templates` | `project:read` or `setup:read` | Read | All 12 templates, 8 style presets (incl. Ultra Minimal), 7 button styles |
| `configure_feedback_form` | `project:write` | Write | Customize widget styles, radius, font, density, triggers, copy & fields |
| `update_project_settings` | `project:write` | Write | Update project name, domain, icon, widget toggle & origin allowlist |
| `configure_public_board` | `board:write` or `project:write` | Write | Customize public board logo, 52 Notion-style art/color/emoji covers, density & visibility |
| `bulk_triage_feedback` | `signals:write` or `project:write` | Write | Batch-update status, priority, tags, read state, or archive up to 50 items |
| `update_release_note` | `updates:write` or `project:write` | Write | Edit an existing draft or published release note or toggle visibility |
| `broadcast_release_note` | `updates:write` or `project:write` | Write* | Preview subscriber audience count or send changelog email broadcast (Pro) |
| `list_webhooks` | `project:read` or `setup:read` | Read | Inspect outbound webhook endpoints (redacted) and recent delivery logs |
| `configure_webhook` | `project:write` | Write | Enable, pause, or update category routing filters on a webhook channel |
| `get_project_analytics` | `analytics:read` or `project:read` | Read | Time-series volume, MRR at risk, bug-prone URLs, changelog CTR & MCP calls |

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
