# @feedbacks/mcp-server

MCP server for [feedbacks.dev](https://feedbacks.dev) - let AI coding agents and support chatbots triage feedback, inspect MRR-ranked signals, pull Flight-Recorder telemetry fix specs, customize forms, and close the loop with release notes.

## Recommended: Zero-Install Hosted Remote MCP

Most modern MCP clients (Claude Code, ChatGPT, Antigravity, Cursor, VS Code, Codex CLI) support Streamable HTTP directly with zero local installation using either **OAuth 2.1 PKCE** (zero API keys) or a least-privilege scoped `fb_live_` key:

```bash
# Option A: Zero-key OAuth 2.1 browser approval
claude mcp add --transport http feedbacks https://app.feedbacks.dev/api/mcp

# Option B: Least-privilege scoped key
claude mcp add --transport http feedbacks https://app.feedbacks.dev/api/mcp \
  --header "Authorization: Bearer fb_live_YOUR_SCOPED_KEY"
```

See [docs/MCP.md](../../docs/MCP.md) for Claude Code, ChatGPT, Antigravity, Cursor, VS Code, and Codex CLI configs.

## Local Stdio Bridge (Legacy Clients)

Always pass `FEEDBACKS_API_KEY` through `env` rather than `--api-key` CLI arguments so secrets stay out of shell history and `ps` listings:

```json
{
  "mcpServers": {
    "feedbacks": {
      "type": "stdio",
      "command": "npm",
      "args": ["exec", "--yes", "--package=https://app.feedbacks.dev/mcp/feedbacks-mcp-server-1.0.0.tgz", "--", "feedbacks-mcp"],
      "env": {
        "FEEDBACKS_API_KEY": "fb_live_YOUR_SCOPED_KEY",
        "FEEDBACKS_API_URL": "https://app.feedbacks.dev"
      }
    }
  }
}
```

## Capabilities

Exposes all **36 Remote MCP tools** (plus local `list_projects`, `verify_widget_install`, `submit_test_feedback`, `submit_feedback`, `update_feedback_status`, and `get_project_stats`).
