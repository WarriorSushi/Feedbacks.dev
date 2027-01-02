export interface ApiSnippetTab {
  label: string
  language: string
  code: string
}

export type ClientHostOs = 'mac' | 'windows' | 'linux'

export function buildClientSnippets({
  remoteMcpUrl,
  activeKeyToken,
  origin,
  os = 'mac',
}: {
  remoteMcpUrl: string
  activeKeyToken: string
  origin: string
  os?: ClientHostOs
}): ApiSnippetTab[] {
  const codexConfigPath =
    os === 'windows'
      ? '%USERPROFILE%\\.codex\\config.toml'
      : '~/.codex/config.toml'
  const claudeDesktopPath =
    os === 'windows'
      ? '%APPDATA%\\Claude\\claude_desktop_config.json'
      : os === 'linux'
        ? '~/.config/Claude/claude_desktop_config.json'
        : '~/Library/Application Support/Claude/claude_desktop_config.json'
  const cursorPath =
    os === 'windows'
      ? '.cursor\\mcp.json (or %USERPROFILE%\\.cursor\\mcp.json)'
      : '.cursor/mcp.json (or ~/.cursor/mcp.json)'

  return [
    {
      label: 'Claude Code',
      language: 'bash',
      code: `# Option A: Zero-key OAuth 2.1 browser connect (recommended)
claude mcp add --transport http feedbacks ${remoteMcpUrl}

# Option B: Connect with a least-privilege scoped key
claude mcp add --transport http feedbacks ${remoteMcpUrl} \\
  --header "Authorization: Bearer ${activeKeyToken}"`,
    },
    {
      label: 'ChatGPT',
      language: 'text',
      code: `Remote MCP Server URL:
${remoteMcpUrl}

Authentication Header:
Authorization: Bearer ${activeKeyToken}

Suggested full-app prompts (36 tools):
- "Show my 30-day MRR-at-risk analytics and top bug-prone URLs"
- "Switch my feedback widget to the ultra-minimal style with compact density"
- "Generate an agent fix packet for the #1 open bug and mark it planned"`,
    },
    {
      label: 'Antigravity',
      language: 'json',
      code: `// mcp_config.json
{
  "mcpServers": {
    "feedbacks": {
      "serverUrl": "${remoteMcpUrl}",
      "headers": {
        "Authorization": "Bearer ${activeKeyToken}"
      }
    }
  }
}`,
    },
    {
      label: 'Cursor',
      language: 'json',
      code: `// ${cursorPath}
{
  "mcpServers": {
    "feedbacks": {
      "url": "${remoteMcpUrl}",
      "headers": {
        "Authorization": "Bearer ${activeKeyToken}"
      }
    }
  }
}`,
    },
    {
      label: 'Codex App',
      language: 'toml',
      code: `# OpenAI Codex App & Codex CLI (${os === 'windows' ? 'Windows' : os === 'linux' ? 'Linux' : 'macOS'})
# Save in: ${codexConfigPath}
[mcp_servers.feedbacks]
url = "${remoteMcpUrl}"
http_headers = { Authorization = "Bearer ${activeKeyToken}" }`,
    },
    {
      label: 'Claude Desktop',
      language: 'json',
      code: `// Claude Desktop App (${os === 'windows' ? 'Windows' : os === 'linux' ? 'Linux' : 'macOS'})
// Option A: Settings -> Integrations -> Add Custom Connector -> URL: ${remoteMcpUrl}
// Option B: Save in ${claudeDesktopPath}
{
  "mcpServers": {
    "feedbacks": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "${remoteMcpUrl}",
        "--header",
        "Authorization: Bearer ${activeKeyToken}"
      ]
    }
  }
}`,
    },
    {
      label: 'VS Code',
      language: 'json',
      code: `// .vscode/mcp.json
{
  "servers": {
    "feedbacks": {
      "type": "http",
      "url": "${remoteMcpUrl}",
      "headers": {
        "Authorization": "Bearer ${activeKeyToken}"
      }
    }
  }
}`,
    },
    {
      label: 'Support Bot',
      language: 'text',
      code: `Remote MCP Server URL:
${remoteMcpUrl}

Authentication Header:
Authorization: Bearer ${activeKeyToken}

Recommended Preset: Support Chatbot
Authorized tools:
- check_known_issues (search open bugs & workarounds before escalating)
- submit_or_upvote_feedback (dedupe & log customer requests with MRR)
- get_feedback_status (check live triage status & public replies)
- get_recent_releases (tell customers what already shipped)`,
    },
    {
      label: 'HTTP JSON-RPC',
      language: 'bash',
      code: `# Ping directly from any chatbot, workflow, or server
curl -X POST ${remoteMcpUrl} \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${activeKeyToken}" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "check_known_issues",
      "arguments": { "query": "billing invoice PDF missing" }
    }
  }'`,
    },
    {
      label: 'Local Stdio',
      language: 'json',
      code: `// Keep in personal MCP settings; never commit this configuration.
{
  "mcpServers": {
    "feedbacks": {
      "type": "stdio",
      "command": "npm",
      "args": ["exec", "--yes", "--package=${origin}/mcp/feedbacks-mcp-server-1.0.0.tgz", "--", "feedbacks-mcp"],
      "env": {
        "FEEDBACKS_API_KEY": "${activeKeyToken}",
        "FEEDBACKS_API_URL": "${origin}"
      }
    }
  }
}`,
    },
  ]
}

export function buildRestSnippets({
  origin,
  activeKeyToken,
}: {
  origin: string
  activeKeyToken: string
}): ApiSnippetTab[] {
  return [
    {
      label: 'Create feedback',
      language: 'bash',
      code: `curl -X POST ${origin}/api/v1/feedback \\
  -H "Authorization: Bearer ${activeKeyToken}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "message": "Export crashes on >10k rows",
    "type": "bug",
    "priority": "high",
    "agent_name": "ci-monitor"
  }'`,
    },
    {
      label: 'List feedback',
      language: 'bash',
      code: `curl "${origin}/api/v1/feedback?status=new&limit=20" \\
  -H "Authorization: Bearer ${activeKeyToken}"`,
    },
    {
      label: 'Get / Triage / Archive',
      language: 'bash',
      code: `# Fetch full detail + telemetry + notes
curl "${origin}/api/v1/feedback/FEEDBACK_UUID" \\
  -H "Authorization: Bearer ${activeKeyToken}"

# Update status, priority, tags, or add a note
curl -X PATCH "${origin}/api/v1/feedback/FEEDBACK_UUID" \\
  -H "Authorization: Bearer ${activeKeyToken}" \\
  -H "Content-Type: application/json" \\
  -d '{"status": "planned", "priority": "high", "note": "Scheduled for next sprint"}'

# Archive a feedback item
curl -X DELETE "${origin}/api/v1/feedback/FEEDBACK_UUID" \\
  -H "Authorization: Bearer ${activeKeyToken}"`,
    },
  ]
}
