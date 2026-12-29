'use client'

import * as React from 'react'
import { useSearchParams } from 'next/navigation'
import {
  Bot,
  Check,
  Code2,
  KeyRound,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react'
import {
  API_KEY_PRESETS,
  PROJECT_API_SCOPES,
  SCOPE_DESCRIPTIONS,
  type ApiKeyPresetId,
  type ProjectApiScope,
} from '@feedbacks/shared'
import { MCP_TOOLS } from '@/lib/remote-mcp-spec'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { CopyButton } from '@/components/copy-button'
import { CodeSnippet } from '@/components/code-snippet'
import { RightDrawer } from '@/components/ui/right-drawer'
import { PageHeader } from '@/components/ui/workspace-shell'
import { toast } from '@/hooks/use-toast'
import { formatRelativeTime } from '@/lib/utils'
import { publishConsoleActiveApiKey } from '@/lib/console-context-bridge'
import type { McpToolLogEntry, Project, ProjectApiKeySummary } from '@/lib/types'

const DEFAULT_TOOL_ARGS: Record<string, string> = {
  get_project_overview: '{}',
  get_project_config: '{}',
  check_known_issues: JSON.stringify({ query: 'export crash', limit: 5 }, null, 2),
  search_public_roadmap: JSON.stringify({ query: 'export', limit: 10 }, null, 2),
  get_public_roadmap: JSON.stringify({ limit: 15 }, null, 2),
  submit_or_upvote_feedback: JSON.stringify({ message: 'CSV export times out on large datasets', type: 'bug', priority: 'high', upvote_if_duplicate: true }, null, 2),
  get_feedback_status: JSON.stringify({ email: 'user@example.com' }, null, 2),
  list_feedback: JSON.stringify({ limit: 10 }, null, 2),
  get_feedback_detail: JSON.stringify({ feedback_id: '00000000-0000-4000-8000-000000000000' }, null, 2),
  search_feedback: JSON.stringify({ query: 'export', limit: 10 }, null, 2),
  triage_feedback: JSON.stringify({ feedback_id: '00000000-0000-4000-8000-000000000000', status: 'planned', priority: 'high' }, null, 2),
  archive_feedback: JSON.stringify({ feedback_id: '00000000-0000-4000-8000-000000000000', mark_read: true }, null, 2),
  publish_to_board: JSON.stringify({ feedback_id: '00000000-0000-4000-8000-000000000000', is_public: true }, null, 2),
  list_top_signals: JSON.stringify({ limit: 10 }, null, 2),
  merge_into_signal: JSON.stringify({ feedback_ids: ['00000000-0000-4000-8000-000000000000'], title: 'Export timeout cluster' }, null, 2),
  update_signal: JSON.stringify({ signal_id: '00000000-0000-4000-8000-000000000000', status: 'in_progress' }, null, 2),
  get_weekly_digest: JSON.stringify({ days: 7 }, null, 2),
  list_actionable_bugs: JSON.stringify({ limit: 10 }, null, 2),
  get_agent_fix_packet: '{}',
  get_recent_releases: JSON.stringify({ limit: 5 }, null, 2),
  list_release_notes: JSON.stringify({ limit: 10 }, null, 2),
  draft_release_note: JSON.stringify({ title: 'Faster CSV exports', body: 'Fixed timeout on exports above 10,000 rows.' }, null, 2),
  publish_release_note: JSON.stringify({ update_id: '00000000-0000-4000-8000-000000000000' }, null, 2),
  get_analytics_summary: JSON.stringify({ days: 30 }, null, 2),
  get_project_setup_packet: '{}',
  mark_shipped_and_notify: JSON.stringify({ feedback_id: '00000000-0000-4000-8000-000000000000', release_summary: 'Fixed in v2.4.1', draft_release_note: true }, null, 2),
  list_form_templates: '{}',
  configure_feedback_form: JSON.stringify({ template_id: 'bug-flight-recorder', style_preset: 'sharp', button_style: 'sharp', header_art: 'bug-radar' }, null, 2),
}

export function ApiDocs({
  project,
  projectKey,
  apiKeyLastFour,
  rotatingApiKey,
  onRotateApiKey,
}: {
  project: Project
  projectKey: string | null
  apiKeyLastFour: string | null
  rotatingApiKey: boolean
  onRotateApiKey: () => Promise<void>
}) {
  const [origin, setOrigin] = React.useState('https://app.feedbacks.dev')
  const [keys, setKeys] = React.useState<ProjectApiKeySummary[]>([])
  const [logs, setLogs] = React.useState<McpToolLogEntry[]>([])
  const [loadingKeys, setLoadingKeys] = React.useState(true)

  // New scoped key form
  const [creating, setCreating] = React.useState(false)
  const [showCreateForm, setShowCreateForm] = React.useState(false)
  const [newKeyName, setNewKeyName] = React.useState('')
  const [newKeyDesc, setNewKeyDesc] = React.useState('')
  const [selectedPreset, setSelectedPreset] = React.useState<ApiKeyPresetId>('coding_agent')
  const [selectedScopes, setSelectedScopes] = React.useState<ProjectApiScope[]>(() => {
    const preset = API_KEY_PRESETS.find((p) => p.id === 'coding_agent') || API_KEY_PRESETS[0]
    return [...preset.scopes]
  })
  const [rateLimit, setRateLimit] = React.useState(60)
  const [expiresInDays, setExpiresInDays] = React.useState<string>('')
  const [revealedKey, setRevealedKey] = React.useState<{ key: string; name: string } | null>(null)
  const [confirmRevokeId, setConfirmRevokeId] = React.useState<string | null>(null)
  const [revokingId, setRevokingId] = React.useState<string | null>(null)
  const [expandedKeyScopes, setExpandedKeyScopes] = React.useState<Set<string>>(() => new Set())

  // Live MCP Playground state
  const [showPlayground, setShowPlayground] = React.useState(false)
  const [selectedTool, setSelectedTool] = React.useState<string>(MCP_TOOLS[0].name)
  const [playgroundKeyId, setPlaygroundKeyId] = React.useState<string>('playground-full')
  const [toolArgs, setToolArgs] = React.useState<string>(DEFAULT_TOOL_ARGS[MCP_TOOLS[0].name] || '{}')
  const [runningTool, setRunningTool] = React.useState(false)
  const [toolOutput, setToolOutput] = React.useState<{
    durationMs: number
    isError: boolean
    payload: string
  } | null>(null)

  const searchParams = useSearchParams()

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin)
    }
    if (searchParams.get('newKey') === '1') setShowCreateForm(true)
    if (searchParams.get('playground') === '1') setShowPlayground(true)
  }, [searchParams])

  React.useEffect(() => {
    publishConsoleActiveApiKey(revealedKey?.key || projectKey || null)
    return () => publishConsoleActiveApiKey(null)
  }, [projectKey, revealedKey])

  const fetchKeysAndLogs = React.useCallback(async () => {
    setLoadingKeys(true)
    try {
      const res = await fetch(`/api/projects/${project.id}/api-keys`)
      if (!res.ok) return
      const data = await res.json()
      setKeys(Array.isArray(data.keys) ? data.keys : [])
      setLogs(Array.isArray(data.mcp_logs) ? data.mcp_logs : [])
    } finally {
      setLoadingKeys(false)
    }
  }, [project.id])

  React.useEffect(() => {
    void fetchKeysAndLogs()
  }, [fetchKeysAndLogs])

  const remoteMcpUrl = `${origin}/api/mcp`
  const hasLiveKeyVisible = Boolean(revealedKey?.key || projectKey)
  const activeKeyToken = revealedKey?.key || projectKey || 'fb_live_YOUR_SCOPED_KEY'
  const selectedToolMeta = MCP_TOOLS.find((t) => t.name === selectedTool) || MCP_TOOLS[0]

  const handleSelectPreset = (presetId: ApiKeyPresetId) => {
    setSelectedPreset(presetId)
    if (presetId !== 'custom') {
      const found = API_KEY_PRESETS.find((p) => p.id === presetId)
      if (found) setSelectedScopes([...found.scopes])
    }
  }

  const toggleScope = (scope: ProjectApiScope) => {
    setSelectedPreset('custom')
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope],
    )
  }

  const toggleExpandedScopes = (keyId: string) => {
    setExpandedKeyScopes((prev) => {
      const next = new Set(prev)
      if (next.has(keyId)) next.delete(keyId)
      else next.add(keyId)
      return next
    })
  }

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newKeyName.trim()) {
      toast({ title: 'Name required', description: 'Give this key a descriptive name like "Claude Code" or "Support Chatbot".', variant: 'destructive' })
      return
    }
    if (selectedScopes.length === 0) {
      toast({ title: 'Select scopes', description: 'Choose at least one permission scope.', variant: 'destructive' })
      return
    }

    setCreating(true)
    try {
      const parsedExpiry = expiresInDays ? Number.parseInt(expiresInDays, 10) : undefined
      const res = await fetch(`/api/projects/${project.id}/api-keys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newKeyName.trim(),
          description: newKeyDesc.trim() || undefined,
          preset: selectedPreset,
          scopes: selectedScopes,
          rate_limit_per_min: rateLimit,
          ...(parsedExpiry && parsedExpiry > 0 ? { expires_in_days: parsedExpiry } : {}),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to create API key')

      setRevealedKey({ key: data.api_key, name: newKeyName.trim() })
      setNewKeyName('')
      setNewKeyDesc('')
      setExpiresInDays('')
      setShowCreateForm(false)
      await fetchKeysAndLogs()
      toast({
        title: 'Scoped MCP key created',
        description: 'Copy this key now. For security, it will only be shown once.',
      })
    } catch (err) {
      toast({
        title: 'Failed to create key',
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'destructive',
      })
    } finally {
      setCreating(false)
    }
  }

  const handleRevokeKey = async (keyId: string, name: string) => {
    setRevokingId(keyId)
    try {
      const res = await fetch(`/api/projects/${project.id}/api-keys/${keyId}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('Failed to revoke key')
      setConfirmRevokeId(null)
      await fetchKeysAndLogs()
      toast({ title: 'Key revoked', description: `"${name}" can no longer access REST or MCP endpoints.` })
    } catch (err) {
      toast({
        title: 'Revoke failed',
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'destructive',
      })
    } finally {
      setRevokingId(null)
    }
  }

  const handleRunPlayground = async () => {
    let parsedArgs: Record<string, unknown> = {}
    try {
      parsedArgs = toolArgs.trim() ? JSON.parse(toolArgs) : {}
    } catch {
      toast({ title: 'Invalid JSON arguments', description: 'Fix the JSON syntax before running the tool.', variant: 'destructive' })
      return
    }

    setRunningTool(true)
    try {
      const res = await fetch(`/api/projects/${project.id}/mcp-test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool: selectedTool,
          arguments: parsedArgs,
          api_key_id: playgroundKeyId,
        }),
      })
      const data = await res.json()
      setToolOutput({
        durationMs: data.duration_ms || 0,
        isError: !res.ok || Boolean(data.isError),
        payload: JSON.stringify(data.result ?? data, null, 2),
      })
      void fetchKeysAndLogs()
    } catch (err) {
      setToolOutput({
        durationMs: 0,
        isError: true,
        payload: JSON.stringify({ error: err instanceof Error ? err.message : 'Request failed' }, null, 2),
      })
    } finally {
      setRunningTool(false)
    }
  }

  const activeKeys = keys.filter((k) => !k.revoked_at)
  const revokedKeys = keys.filter((k) => Boolean(k.revoked_at))

  const clientSnippets = [
    {
      label: 'Claude Code',
      language: 'bash',
      code: `# Zero-install Remote Streamable HTTP MCP (recommended)
claude mcp add --transport http feedbacks ${remoteMcpUrl} \\
  --header "Authorization: Bearer ${activeKeyToken}"`,
    },
    {
      label: 'Cursor',
      language: 'json',
      code: `{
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
      label: 'Windsurf / Antigravity',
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
      label: 'Codex CLI',
      language: 'toml',
      code: `# ~/.codex/config.toml
[mcp_servers.feedbacks]
url = "${remoteMcpUrl}"
http_headers = { Authorization = "Bearer ${activeKeyToken}" }`,
    },
    {
      label: 'ChatGPT / Claude.ai',
      language: 'text',
      code: `Remote MCP Server URL:
${remoteMcpUrl}

Authentication Header:
Authorization: Bearer ${activeKeyToken}

Suggested prompts:
- "Check known issues for CSV export failures before replying to the user"
- "What are our top 5 revenue-impacting feature requests this month?"
- "Generate an agent fix packet for the highest-priority open bug"`,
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
      label: 'Local Stdio (Legacy)',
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

  const restSnippets = [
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

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={project.name}
        title="Remote MCP & API Hub"
        description="Connect Claude Code, Cursor, VS Code, Windsurf, Antigravity, ChatGPT, or REST automation using scoped project keys."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setShowPlayground(true)} className="gap-1.5">
              <Play className="h-3.5 w-3.5" />
              MCP Playground ({MCP_TOOLS.length})
            </Button>
            <Button size="sm" onClick={() => setShowCreateForm(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              New scoped key
            </Button>
          </div>
        }
      />

      {/* Flat TypeSafe Endpoint Strip */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center border border-border bg-surface-raised">
              <Terminal className="h-4 w-4 text-lapis" />
            </span>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 border border-border bg-surface-raised px-2 py-0.5 font-mono text-[11px] font-medium text-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-live" />
                  Streamable HTTP · 2025-03-26
                </span>
                <Badge variant="outline">{MCP_TOOLS.length} Tools · 4 Resources · 3 Prompts</Badge>
                <Badge variant="outline">Tool annotations</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Point any MCP client to this endpoint with a scoped <code className="font-mono text-xs">Authorization: Bearer</code> key.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex max-w-full items-center gap-2 border border-border bg-surface-raised px-3 py-1.5">
              <code className="truncate font-mono text-xs font-semibold sm:text-sm">{remoteMcpUrl}</code>
              <CopyButton value={remoteMcpUrl} variant="ghost" size="sm" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* One-time revealed key callout */}
      {(revealedKey || projectKey) && (
        <Card className="border-emerald-500/40 bg-emerald-500/5">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Copy your new private key ({revealedKey?.name || 'Project API key'}) - shown once
              </p>
              <code className="block break-all border border-border bg-background px-2.5 py-1.5 font-mono text-xs">
                {revealedKey?.key || projectKey}
              </code>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <CopyButton value={revealedKey?.key || projectKey || ''} variant="outline" size="sm" />
              {revealedKey && (
                <Button variant="ghost" size="sm" onClick={() => setRevealedKey(null)}>
                  Dismiss
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Create Scoped Key Slide-Over Drawer */}
      <RightDrawer
        open={showCreateForm}
        onClose={() => setShowCreateForm(false)}
        size="lg"
        eyebrow={`${project.name} · Remote MCP`}
        title="Create scoped MCP / API key"
        description="Issue separate keys per chatbot or coding agent so you can enforce least-privilege scopes and revoke individually."
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowCreateForm(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-scoped-key-form"
              size="sm"
              disabled={creating}
              className="gap-1.5"
            >
              {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
              Generate scoped key
            </Button>
          </div>
        }
      >
        <form id="create-scoped-key-form" onSubmit={handleCreateKey} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-1">
              <Label htmlFor="mcp-key-name">Key name</Label>
              <Input
                id="mcp-key-name"
                placeholder="e.g. Claude Code"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                maxLength={80}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mcp-key-rate">Rate limit (req / min)</Label>
              <Input
                id="mcp-key-rate"
                type="number"
                min={10}
                max={600}
                value={rateLimit}
                onChange={(e) => setRateLimit(Number(e.target.value) || 60)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mcp-key-expiry">Expiration</Label>
              <select
                id="mcp-key-expiry"
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(e.target.value)}
                className="h-10 w-full border border-border bg-background px-2.5 text-sm text-foreground"
              >
                <option value="">Never expires</option>
                <option value="30">30 days</option>
                <option value="90">90 days</option>
                <option value="180">180 days</option>
                <option value="365">1 year</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mcp-key-desc">Description (optional)</Label>
            <Input
              id="mcp-key-desc"
              placeholder="Where is this key used?"
              value={newKeyDesc}
              onChange={(e) => setNewKeyDesc(e.target.value)}
              maxLength={240}
            />
          </div>

          <div className="space-y-2">
            <Label>Role preset</Label>
            <div className="grid gap-2 sm:grid-cols-2">
              {API_KEY_PRESETS.map((preset) => {
                const active = selectedPreset === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`group cursor-pointer border p-3 text-left transition-all active:scale-[0.99] ${
                      active
                        ? 'border-lapis bg-lapis-soft/65 text-foreground ring-1 ring-lapis/25'
                        : 'border-border bg-background hover:border-lapis/55 hover:bg-lapis-soft/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">{preset.label}</span>
                      <span
                        aria-hidden="true"
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          active ? 'border-lapis bg-lapis text-white' : 'border-muted-foreground/45 bg-background group-hover:border-lapis/70'
                        }`}
                      >
                        {active ? <Check className="h-2.5 w-2.5" /> : null}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-4 text-muted-foreground">
                      {preset.recommendedFor}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Granular permissions ({selectedScopes.length} selected)</Label>
            <div className="grid gap-2 sm:grid-cols-2">
              {PROJECT_API_SCOPES.map((scope) => {
                const checked = selectedScopes.includes(scope)
                const meta = SCOPE_DESCRIPTIONS[scope]
                return (
                  <label
                    key={scope}
                    className={`flex cursor-pointer items-start gap-2.5 border p-2.5 text-xs transition-colors ${
                      checked ? 'border-lapis/45 bg-lapis-soft/60' : 'border-border/60 hover:bg-surface-raised'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleScope(scope)}
                      className="mt-0.5 border-border"
                    />
                    <span className="min-w-0">
                      <span className="block font-mono font-medium text-foreground">{scope}</span>
                      <span className="block text-[11px] text-muted-foreground">{meta.label}</span>
                    </span>
                  </label>
                )
              })}
            </div>
          </div>
        </form>
      </RightDrawer>

      {/* Active Keys Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Project MCP &amp; API keys</CardTitle>
            <CardDescription>
              Each key is SHA-256 hashed at rest, scoped to this project only, and revocable without interrupting other clients.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void fetchKeysAndLogs()} disabled={loadingKeys} aria-label="Refresh keys">
              <RefreshCw className={`h-3.5 w-3.5 ${loadingKeys ? 'animate-spin' : ''}`} />
            </Button>
            {activeKeys.length === 0 && apiKeyLastFour && (
              <Button variant="outline" size="sm" onClick={() => void onRotateApiKey()} disabled={rotatingApiKey}>
                {rotatingApiKey ? 'Rotating...' : `Rotate legacy (…${apiKeyLastFour})`}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loadingKeys ? (
            <div className="px-5 py-8 text-center text-sm text-muted-foreground">Loading keys…</div>
          ) : activeKeys.length === 0 ? (
            <div className="flex flex-col items-center gap-3 border-t px-5 py-10 text-center">
              <KeyRound className="h-8 w-8 text-muted-foreground/60" />
              <div>
                <p className="text-sm font-medium">No active scoped keys yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Create a dedicated key for Claude Code, Cursor, VS Code, Windsurf, or a support chatbot.
                </p>
              </div>
              <Button size="sm" onClick={() => setShowCreateForm(true)} className="gap-1.5">
                <Plus className="h-4 w-4" />
                Create your first scoped key
              </Button>
            </div>
          ) : (
            <div className="divide-y border-t">
              {activeKeys.map((k) => {
                const isExpanded = expandedKeyScopes.has(k.id)
                const visibleScopes = isExpanded ? k.scopes : k.scopes.slice(0, 5)
                const isConfirmingRevoke = confirmRevokeId === k.id
                return (
                  <div
                    key={k.id}
                    className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center md:justify-between"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{k.name}</span>
                        <code className="border border-border/50 bg-surface-raised px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
                          fb_live_••••{k.key_last_four}
                        </code>
                        <Badge variant="outline" className="text-[11px] capitalize">
                          {k.preset.replace('_', ' ')}
                        </Badge>
                        {typeof k.rate_limit_per_min === 'number' && (
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {k.rate_limit_per_min} req/min
                          </span>
                        )}
                        {k.expires_at && (
                          <span className="font-mono text-[10px] text-muted-foreground">
                            · expires {new Date(k.expires_at).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                      {k.description && <p className="text-xs text-muted-foreground">{k.description}</p>}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {visibleScopes.map((s) => (
                          <span key={s} className="border border-border/40 bg-surface-raised px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                            {s}
                          </span>
                        ))}
                        {k.scopes.length > 5 && (
                          <button
                            type="button"
                            onClick={() => toggleExpandedScopes(k.id)}
                            className="font-mono text-[11px] text-lapis hover:underline"
                          >
                            {isExpanded ? 'Show less' : `+${k.scopes.length - 5} more`}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <div className="text-right text-xs text-muted-foreground">
                        <p className="font-medium text-foreground">{(k.request_count || 0).toLocaleString()} calls</p>
                        <p>{k.last_used_at ? `Used ${formatRelativeTime(k.last_used_at)}` : 'Never used'}</p>
                      </div>
                      {isConfirmingRevoke ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={revokingId === k.id}
                            onClick={() => void handleRevokeKey(k.id, k.name)}
                            className="h-8 text-xs"
                          >
                            {revokingId === k.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Confirm revoke'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmRevokeId(null)}
                            className="h-8 text-xs"
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmRevokeId(k.id)}
                          aria-label={`Revoke ${k.name}`}
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {revokedKeys.length > 0 && (
            <details className="border-t bg-muted/20 px-5 py-3">
              <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
                {revokedKeys.length} revoked key{revokedKeys.length === 1 ? '' : 's'}
              </summary>
              <div className="mt-2 space-y-1.5">
                {revokedKeys.slice(0, 8).map((k) => (
                  <div key={k.id} className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {k.name} <code className="ml-1 font-mono">••••{k.key_last_four}</code>
                    </span>
                    <span>Revoked {k.revoked_at ? formatRelativeTime(k.revoked_at) : ''}</span>
                  </div>
                ))}
              </div>
            </details>
          )}
        </CardContent>
      </Card>

      {/* Connect any AI Client or Chatbot */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bot className="h-4 w-4 text-lapis" />
            Connect AI coding agents &amp; chatbots
          </CardTitle>
          <CardDescription>
            Paste into Claude Code, Cursor, VS Code, Windsurf, Antigravity, Codex CLI, or ChatGPT.
            {!hasLiveKeyVisible ? ' Replace fb_live_YOUR_SCOPED_KEY with a key created above.' : ''}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CodeSnippet tabs={clientSnippets} maxHeightClassName="max-h-80" />
        </CardContent>
      </Card>

      {/* REST API v1 Quick Reference */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Code2 className="h-4 w-4 text-lapis" />
            REST API v1
          </CardTitle>
          <CardDescription>
            Use the same scoped <code className="font-mono text-xs">fb_live_...</code> keys for CI jobs, backend automations, or custom workflows.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CodeSnippet tabs={restSnippets} maxHeightClassName="max-h-80" />
        </CardContent>
      </Card>

      {/* Live Interactive MCP Playground Slide-Over Drawer */}
      <RightDrawer
        open={showPlayground}
        onClose={() => setShowPlayground(false)}
        size="lg"
        eyebrow={`${project.name} · Streamable HTTP`}
        title="Live MCP Playground"
        description={`Run any of the ${MCP_TOOLS.length} Remote MCP tools against your live project without leaving the console.`}
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <span className="truncate font-mono text-[11px] text-muted-foreground">
              tools/call · {selectedTool}
            </span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowPlayground(false)}>
                Close
              </Button>
              <Button size="sm" onClick={() => void handleRunPlayground()} disabled={runningTool} className="gap-1.5">
                {runningTool ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                Run tool
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="mcp-playground-tool" className="text-xs text-muted-foreground">
                MCP tool ({MCP_TOOLS.length} available)
              </Label>
              <Badge variant={selectedToolMeta.annotations.readOnlyHint ? 'secondary' : 'outline'} className="font-mono text-[10px]">
                {selectedToolMeta.annotations.readOnlyHint ? 'READ-ONLY' : selectedToolMeta.annotations.destructiveHint ? 'WRITE · NOTIFIES' : 'WRITE'}
              </Badge>
            </div>
            <select
              id="mcp-playground-tool"
              value={selectedTool}
              onChange={(e) => {
                const name = e.target.value
                setSelectedTool(name)
                setToolArgs(DEFAULT_TOOL_ARGS[name] || '{}')
              }}
              className="h-9 w-full border border-border bg-background px-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
            >
              {MCP_TOOLS.map((tool) => (
                <option key={tool.name} value={tool.name}>
                  {tool.name} ({tool.annotations.readOnlyHint ? 'read' : 'write'})
                </option>
              ))}
            </select>
            <p className="text-xs leading-5 text-muted-foreground">{selectedToolMeta.description}</p>
            <p className="font-mono text-[10px] text-muted-foreground">
              Scopes: {selectedToolMeta.requiredScopes.join(' or ')}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mcp-playground-key" className="text-xs text-muted-foreground">
              Execute as key
            </Label>
            <select
              id="mcp-playground-key"
              aria-label="Run playground as key"
              value={playgroundKeyId}
              onChange={(e) => setPlaygroundKeyId(e.target.value)}
              className="h-9 w-full border border-border bg-background px-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
            >
              <option value="playground-full">Key: Owner Full Access</option>
              {activeKeys.map((k) => (
                <option key={k.id} value={k.id}>
                  Key: {k.name} (••••{k.key_last_four})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mcp-playground-args" className="font-mono text-xs">
              JSON arguments
            </Label>
            <Textarea
              id="mcp-playground-args"
              value={toolArgs}
              onChange={(e) => setToolArgs(e.target.value)}
              rows={5}
              className="font-mono text-xs"
              placeholder="{}"
            />
          </div>

          {toolOutput && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className={toolOutput.isError ? 'font-medium text-destructive' : 'font-medium text-live'}>
                  {toolOutput.isError ? 'Tool returned error' : '200 OK'} · {toolOutput.durationMs}ms
                </span>
                <CopyButton value={toolOutput.payload} variant="ghost" size="sm" />
              </div>
              <pre className="max-h-96 overflow-auto border border-border bg-surface-raised p-3 font-mono text-xs leading-5">
                {toolOutput.payload}
              </pre>
            </div>
          )}
        </div>
      </RightDrawer>

      {/* Recent MCP Audit Log */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Terminal className="h-4 w-4 text-lapis" />
            Recent MCP tool calls
          </CardTitle>
          <CardDescription>Live trace of every chatbot and AI agent call against this project.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {logs.length === 0 ? (
            <p className="border-t px-5 py-6 text-sm text-muted-foreground">
              No MCP calls recorded yet. Run a tool in the playground above or connect an MCP client to see live traces here.
            </p>
          ) : (
            <div className="divide-y border-t">
              {logs.slice(0, 12).map((log) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <Badge
                      variant={log.status === 'ok' ? 'secondary' : 'destructive'}
                      className="font-mono text-[10px] uppercase"
                    >
                      {log.status}
                    </Badge>
                    <code className="font-mono font-medium text-foreground">{log.tool_name}</code>
                    <span className="text-muted-foreground">via {log.key_name}</span>
                  </div>
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <span>{log.duration_ms}ms</span>
                    <span>{formatRelativeTime(log.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
