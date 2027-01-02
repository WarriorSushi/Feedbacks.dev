'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useSearchParams } from 'next/navigation'
import {
  Bot,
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
  type ApiKeyPresetId,
  type ProjectApiScope,
} from '@feedbacks/shared'
import { MCP_TOOLS } from '@/lib/remote-mcp-spec'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AsciiEmptyArt } from '@/components/ui/ascii-art'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { CopyButton } from '@/components/copy-button'
import { CodeSnippet } from '@/components/code-snippet'
import { PageHeader } from '@/components/ui/workspace-shell'
import { InfoTip } from '@/components/ui/info-tip'
import { toast } from '@/hooks/use-toast'
import { formatRelativeTime } from '@/lib/utils'
import { publishConsoleActiveApiKey } from '@/lib/console-context-bridge'
import {
  EMPTY_PLAYGROUND_CONTEXT,
  buildPlaygroundDefaultArgs,
  type PlaygroundContext,
} from '@/lib/mcp-playground'
import { buildClientSnippets, buildRestSnippets, type ClientHostOs } from './api-docs-snippets'
import type { McpToolLogEntry, Project, ProjectApiKeySummary } from '@/lib/types'

const ApiDocsCreateKeyDrawer = dynamic(
  () => import('./api-docs-create-key-drawer').then((m) => m.ApiDocsCreateKeyDrawer),
  { ssr: false },
)

const ApiDocsPlaygroundDrawer = dynamic(
  () => import('./api-docs-playground-drawer').then((m) => m.ApiDocsPlaygroundDrawer),
  { ssr: false },
)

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
  const [oauthTokens, setOauthTokens] = React.useState<Array<{
    id: string
    client_id: string
    client_name: string
    scopes: string[]
    created_at: string
    expires_at: string
    last_used_at: string | null
  }>>([])
  const [logs, setLogs] = React.useState<McpToolLogEntry[]>([])
  const [playgroundContext, setPlaygroundContext] = React.useState<PlaygroundContext>(EMPTY_PLAYGROUND_CONTEXT)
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

  // Active workspace tab
  const [activeTab, setActiveTab] = React.useState<'keys' | 'clients' | 'rest' | 'logs'>('keys')
  const [clientOs, setClientOs] = React.useState<ClientHostOs>('mac')

  // Live MCP Playground state
  const [showPlayground, setShowPlayground] = React.useState(false)
  const [selectedTool, setSelectedTool] = React.useState<string>(MCP_TOOLS[0].name)
  const [playgroundKeyId, setPlaygroundKeyId] = React.useState<string>('playground-full')
  const [toolArgs, setToolArgs] = React.useState<string>(() => buildPlaygroundDefaultArgs(MCP_TOOLS[0].name))
  const [selectedTargetId, setSelectedTargetId] = React.useState<string>('')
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

  const keysAbortRef = React.useRef<AbortController | null>(null)
  const keysSeqRef = React.useRef(0)

  const fetchKeysAndLogs = React.useCallback(async () => {
    keysAbortRef.current?.abort()
    const controller = new AbortController()
    keysAbortRef.current = controller
    const seq = ++keysSeqRef.current
    setLoadingKeys(true)
    try {
      const res = await fetch(`/api/projects/${project.id}/api-keys`, { signal: controller.signal })
      if (seq !== keysSeqRef.current || !res.ok) return undefined
      const data = await res.json()
      if (seq !== keysSeqRef.current) return undefined
      setKeys(Array.isArray(data.keys) ? data.keys : [])
      setOauthTokens(Array.isArray(data.oauth_tokens) ? data.oauth_tokens : [])
      setLogs(Array.isArray(data.mcp_logs) ? data.mcp_logs : [])
      if (data.playground_context && typeof data.playground_context === 'object') {
        const nextCtx: PlaygroundContext = {
          feedback: Array.isArray(data.playground_context.feedback) ? data.playground_context.feedback : [],
          signals: Array.isArray(data.playground_context.signals) ? data.playground_context.signals : [],
          updates: Array.isArray(data.playground_context.updates) ? data.playground_context.updates : [],
        }
        setPlaygroundContext(nextCtx)
        return nextCtx
      }
      return undefined
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return undefined
      return undefined
    } finally {
      if (seq === keysSeqRef.current) {
        setLoadingKeys(false)
      }
    }
  }, [project.id])

  const openPresetKeyDrawer = React.useCallback((presetId: ApiKeyPresetId, suggestedName: string) => {
    setSelectedPreset(presetId)
    const found = API_KEY_PRESETS.find((p) => p.id === presetId)
    if (found) setSelectedScopes([...found.scopes])
    setNewKeyName(suggestedName)
    setShowCreateForm(true)
  }, [])

  React.useEffect(() => {
    setRevealedKey(null)
    setToolOutput(null)
    setConfirmRevokeId(null)
    void fetchKeysAndLogs()
    return () => {
      keysAbortRef.current?.abort()
    }
  }, [fetchKeysAndLogs])

  const remoteMcpUrl = `${origin}/api/mcp`
  const hasLiveKeyVisible = Boolean(revealedKey?.key || projectKey)
  const activeKeyToken = revealedKey?.key || projectKey || 'fb_live_YOUR_SCOPED_KEY'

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

  const handleRevokeKey = async (keyId: string, name: string, kind: 'api_key' | 'oauth' = 'api_key') => {
    setRevokingId(keyId)
    try {
      const url = kind === 'oauth'
        ? `/api/projects/${project.id}/api-keys/${keyId}?kind=oauth`
        : `/api/projects/${project.id}/api-keys/${keyId}`
      const res = await fetch(url, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('Failed to revoke access')
      setConfirmRevokeId(null)
      await fetchKeysAndLogs()
      toast({
        title: kind === 'oauth' ? 'OAuth client disconnected' : 'Key revoked',
        description: `"${name}" can no longer access REST or MCP endpoints.`,
      })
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

  const clientSnippets = buildClientSnippets({ remoteMcpUrl, activeKeyToken, origin, os: clientOs })
  const restSnippets = buildRestSnippets({ origin, activeKeyToken })

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={project.name}
        title="API & AI"
        description="Control your entire feedback operation from Claude Code, ChatGPT, Antigravity, Cursor, Codex App (Mac/Win/Linux), or Claude Desktop."
        meta={
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
            <span>{MCP_TOOLS.length} Remote MCP tools · Full read + write control</span>
            <InfoTip
              label="Explain Remote MCP & Scoped Keys"
              title="Let your AI agent run the entire app"
              description="Scoped fb_live_... keys connect your desktop or terminal coding agent directly to feedbacks.dev over Streamable HTTP. Your agent can triage bugs, customize forms, update your public board, inspect analytics, manage webhooks, and broadcast changelogs."
              useCase="Create a Coding Agent key (or Full Admin key for form/board design), paste the snippet for macOS, Windows, or Linux, and prompt away."
              agentPrompt="Connect to feedbacks-dev MCP, check our 30-day analytics, restyle our widget to ultra-minimal, and triage all open bug reports."
            />
          </span>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setShowPlayground(true)} className="gap-1.5">
              <Play className="h-3.5 w-3.5" />
              Playground ({MCP_TOOLS.length})
            </Button>
            <Button size="sm" onClick={() => setShowCreateForm(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              New key
            </Button>
          </div>
        }
      />

      {/* Minimal Single-Row MCP Endpoint Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-card px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-live" />
            MCP Endpoint
          </span>
          <code className="truncate font-mono text-xs font-medium text-foreground">{remoteMcpUrl}</code>
          <CopyButton value={remoteMcpUrl} variant="ghost" size="sm" className="h-7 px-2" />
        </div>
        <span className="shrink-0 font-mono text-[10.5px] text-muted-foreground">
          {MCP_TOOLS.length} tools · OAuth 2.1 + Streamable HTTP
        </span>
      </div>

      {/* One-Command OAuth 2.1 Connect Callout */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-flamingo/10 px-4 py-3">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-semibold text-foreground">
            One-command OAuth connect (no API key copy needed)
          </p>
          <code className="block break-all font-mono text-[11px] text-muted-foreground sm:truncate">
            claude mcp add --transport http feedbacks {remoteMcpUrl}
          </code>
        </div>
        <CopyButton
          value={`claude mcp add --transport http feedbacks ${remoteMcpUrl}`}
          label="Copy command"
          copiedLabel="Copied"
          variant="outline"
          size="sm"
          className="h-8 shrink-0 text-xs"
        />
      </div>

      {/* Focused 4-Tab Workspace Switcher */}
      <div
        role="tablist"
        aria-label="API and AI sections"
        className="segmented-track grid w-full grid-cols-2 sm:inline-flex sm:w-auto sm:max-w-full sm:overflow-x-auto"
      >
        {([
          { id: 'keys', label: 'API Keys', icon: KeyRound, badge: activeKeys.length + oauthTokens.length > 0 ? String(activeKeys.length + oauthTokens.length) : undefined },
          { id: 'clients', label: 'Connect AI', icon: Bot, badge: undefined },
          { id: 'rest', label: 'REST API', icon: Code2, badge: undefined },
          { id: 'logs', label: 'Activity Logs', icon: Terminal, badge: logs.length > 0 ? String(logs.length) : undefined },
        ] as const).map((tab) => {
          const TabIcon = tab.icon
          const selected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.id)}
              className="segmented-item h-8 shrink-0 px-3 text-xs"
            >
              <TabIcon className={`h-3.5 w-3.5 ${selected ? 'text-lapis' : 'text-muted-foreground'}`} />
              <span>{tab.label}</span>
              {tab.badge ? (
                <span className={`rounded-[4px] px-1.5 py-px font-mono text-[10px] ${selected ? 'bg-surface-inset text-foreground' : 'bg-card/80 text-muted-foreground'}`}>
                  {tab.badge}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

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
      {showCreateForm ? (
        <ApiDocsCreateKeyDrawer
          open={showCreateForm}
          onClose={() => setShowCreateForm(false)}
          projectName={project.name}
          creating={creating}
          newKeyName={newKeyName}
          setNewKeyName={setNewKeyName}
          newKeyDesc={newKeyDesc}
          setNewKeyDesc={setNewKeyDesc}
          selectedPreset={selectedPreset}
          onSelectPreset={handleSelectPreset}
          selectedScopes={selectedScopes}
          onToggleScope={toggleScope}
          rateLimit={rateLimit}
          setRateLimit={setRateLimit}
          expiresInDays={expiresInDays}
          setExpiresInDays={setExpiresInDays}
          onSubmit={handleCreateKey}
        />
      ) : null}

      {/* Active Keys Table */}
      {activeTab === 'keys' && (
      <Card>
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Scoped API &amp; MCP keys</CardTitle>
            <CardDescription>
              SHA-256 hashed at rest, scoped to this project, and individually revocable.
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
              <AsciiEmptyArt variant="keys" />
              <div>
                <p className="text-sm font-medium">No active scoped keys yet</p>
                <p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">
                  Using Claude Code or Cursor? Skip manual keys and run the 1-command OAuth connect above. Create a scoped <code className="font-mono">fb_live_</code> key for CI, support bots, or Codex/ChatGPT.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button size="sm" onClick={() => setShowCreateForm(true)} className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  Create your first scoped key
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setActiveTab('clients')}
                >
                  Open Connect AI snippets
                </Button>
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => openPresetKeyDrawer('coding_agent', 'Claude Code')}
                >
                  Create Coding Agent key
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => openPresetKeyDrawer('chatbot', 'Support Chatbot')}
                >
                  Create Support Bot key
                </Button>
              </div>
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
          {oauthTokens.length > 0 && (
            <div className="border-t">
              <div className="bg-surface-raised/40 px-5 py-2.5">
                <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  Connected OAuth 2.1 Clients ({oauthTokens.length})
                </p>
              </div>
              <div className="divide-y">
                {oauthTokens.map((tok) => {
                  const isConfirming = confirmRevokeId === `oauth:${tok.id}`
                  return (
                    <div
                      key={tok.id}
                      className="flex flex-col gap-3 px-5 py-3.5 md:flex-row md:items-center md:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">{tok.client_name}</span>
                          <Badge variant="outline" className="font-mono text-[10px]">
                            OAuth 2.1 PKCE
                          </Badge>
                          <span className="font-mono text-[10px] text-muted-foreground">
                            expires {new Date(tok.expires_at).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {(tok.scopes || []).length} authorized scopes ·{' '}
                          {tok.last_used_at ? `Used ${formatRelativeTime(tok.last_used_at)}` : `Connected ${formatRelativeTime(tok.created_at)}`}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {isConfirming ? (
                          <>
                            <Button
                              variant="destructive"
                              size="sm"
                              disabled={revokingId === tok.id}
                              onClick={() => void handleRevokeKey(tok.id, tok.client_name, 'oauth')}
                              className="h-8 text-xs"
                            >
                              {revokingId === tok.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Disconnect'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmRevokeId(null)}
                              className="h-8 text-xs"
                            >
                              Cancel
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setConfirmRevokeId(`oauth:${tok.id}`)}
                            className="h-8 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            Revoke OAuth
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      )}

      {/* Connect any AI Client or Chatbot */}
      {activeTab === 'clients' && (
      <Card>
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bot className="h-4 w-4 text-lapis" />
              Connect AI apps (macOS, Windows &amp; Linux)
            </CardTitle>
            <CardDescription>
              Claude Code, ChatGPT, Antigravity, Cursor, Codex App, Claude Desktop, VS Code, and support bots.
              {!hasLiveKeyVisible ? ' Create a scoped key first to auto-fill a live token.' : ''}
            </CardDescription>
          </div>
          <div className="inline-flex shrink-0 items-center border border-border bg-surface-raised p-0.5" role="group" aria-label="Operating system">
            {([
              ['mac', 'macOS'],
              ['windows', 'Windows'],
              ['linux', 'Linux'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={clientOs === id}
                onClick={() => setClientOs(id)}
                className={`px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                  clientOs === id
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {activeKeys.length === 0 && !hasLiveKeyVisible ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border border-border/80 bg-surface-raised/60 px-3.5 py-2">
              <p className="text-xs text-muted-foreground">
                <strong className="font-semibold text-foreground">Quick start:</strong> Generate a scoped key to pre-fill every snippet below.
              </p>
              <div className="flex shrink-0 flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => openPresetKeyDrawer('coding_agent', 'Claude Code')}
                >
                  Coding Agent key
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => openPresetKeyDrawer('full', 'Full App Control')}
                >
                  Full App Control key
                </Button>
              </div>
            </div>
          ) : null}
          <CodeSnippet tabs={clientSnippets} maxHeightClassName="max-h-96" />

          <div className="grid gap-2.5 border-t border-border pt-4 sm:grid-cols-3">
            {[
              [
                'Triage & Fix Bugs',
                'Pull top MRR bug signals with console/HTTP traces via feedbacks-dev MCP and propose a PR.',
              ],
              [
                'Design Forms & Boards',
                'Use configure_feedback_form and configure_public_board on feedbacks-dev MCP to switch our form to ultra-minimal and set a Notion-style art or emoji board cover.',
              ],
              [
                'Ship & Broadcast Updates',
                'Draft a release note from closed bugs, publish it via publish_release_note, and preview subscriber emails via broadcast_release_note.',
              ],
            ].map(([title, prompt]) => (
              <div key={title} className="flex flex-col justify-between gap-2 border border-border bg-surface-soft/55 p-3">
                <div>
                  <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-lapis">{title}</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">&ldquo;{prompt}&rdquo;</p>
                </div>
                <CopyButton
                  value={prompt}
                  label="Copy prompt"
                  copiedLabel="Copied"
                  variant="outline"
                  size="sm"
                  className="h-7 self-start text-[11px]"
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      )}

      {/* REST API v1 Quick Reference */}
      {activeTab === 'rest' && (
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
          <CodeSnippet tabs={restSnippets} maxHeightClassName="max-h-96" />
        </CardContent>
      </Card>
      )}

      {/* Live Interactive MCP Playground Slide-Over Drawer */}
      {showPlayground ? (
        <ApiDocsPlaygroundDrawer
          open={showPlayground}
          onClose={() => setShowPlayground(false)}
          projectId={project.id}
          projectName={project.name}
          activeKeys={activeKeys}
          playgroundContext={playgroundContext}
          selectedTool={selectedTool}
          setSelectedTool={setSelectedTool}
          playgroundKeyId={playgroundKeyId}
          setPlaygroundKeyId={setPlaygroundKeyId}
          toolArgs={toolArgs}
          setToolArgs={setToolArgs}
          selectedTargetId={selectedTargetId}
          setSelectedTargetId={setSelectedTargetId}
          runningTool={runningTool}
          toolOutput={toolOutput}
          setToolOutput={setToolOutput}
          onRunPlayground={() => void handleRunPlayground()}
          onRefreshContext={fetchKeysAndLogs}
        />
      ) : null}

      {/* Recent MCP Audit Log */}
      {activeTab === 'logs' && (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Terminal className="h-4 w-4 text-lapis" />
              Recent MCP tool calls
            </CardTitle>
            <CardDescription>Live trace of every chatbot and AI agent call against this project.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => void fetchKeysAndLogs()} disabled={loadingKeys} aria-label="Refresh logs">
            <RefreshCw className={`h-3.5 w-3.5 ${loadingKeys ? 'animate-spin' : ''}`} />
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {logs.length === 0 ? (
            <div className="flex flex-col items-center gap-3 border-t px-5 py-8 text-center">
              <AsciiEmptyArt variant="terminal" />
              <p className="max-w-md text-xs leading-5 text-muted-foreground">
                No MCP calls recorded yet. Run a tool in the Playground or connect an AI client to see live traces here.
              </p>
            </div>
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
      )}
    </div>
  )
}
