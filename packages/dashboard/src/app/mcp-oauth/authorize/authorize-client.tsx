'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowRight, Loader2, ShieldCheck } from 'lucide-react'
import { API_KEY_PRESETS, type ApiKeyPresetId } from '@feedbacks/shared'
import { Button } from '@/components/ui/button'
import { CustomSelect } from '@/components/ui/custom-select'

interface AuthorizeClientProps {
  clientId: string
  clientName: string
  redirectUri: string
  redirectDestination: string
  authorizeReturnPath: string
  state: string
  codeChallenge: string
  projects: Array<{ id: string; name: string }>
}

export function McpOAuthAuthorizeClient({
  clientId,
  clientName,
  redirectUri,
  redirectDestination,
  authorizeReturnPath,
  state,
  codeChallenge,
  projects,
}: AuthorizeClientProps) {
  const [projectId, setProjectId] = React.useState(projects[0]?.id || '')
  const [preset, setPreset] = React.useState<Exclude<ApiKeyPresetId, 'custom'>>('coding_agent')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState('')

  const selectedPreset = API_KEY_PRESETS.find((p) => p.id === preset) || API_KEY_PRESETS[0]

  const cancelAuthorization = () => {
    try {
      const target = new URL(redirectUri)
      target.searchParams.set('error', 'access_denied')
      target.searchParams.set('error_description', 'The user declined the authorization request.')
      if (state) target.searchParams.set('state', state)
      window.location.href = target.toString()
    } catch {
      window.location.href = '/dashboard'
    }
  }

  const approve = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/mcp/oauth/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId,
          redirectUri,
          state,
          codeChallenge,
          projectId,
          scopes: [...selectedPreset.scopes],
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.redirectUrl) {
        setError(data?.error || 'Could not authorize client.')
        return
      }
      window.location.href = data.redirectUrl
    } catch {
      setError('Network error while authorizing client.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-lg rounded-lg border-[1.5px] border-border bg-card p-6 shadow-[var(--shadow-float)] sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-flamingo/20">
            <ShieldCheck className="h-5 w-5 text-foreground" />
          </div>
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Remote MCP OAuth 2.1
            </p>
            <h1 className="font-display text-xl font-bold tracking-[-0.03em] text-foreground">
              Authorize {clientName}
            </h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          Choose which feedbacks.dev project and permission preset this AI client may access. You can revoke access anytime from <strong className="text-foreground">API &amp; AI</strong>.
        </p>

        <div className="mt-3 rounded-md border border-border bg-surface-raised/50 px-3 py-2 font-mono text-[11px] text-muted-foreground">
          Verified callback: <span className="font-semibold text-foreground">{redirectDestination}</span>
        </div>

        {projects.length === 0 ? (
          <div className="mt-5 space-y-3 rounded-md border border-amber-500/40 bg-amber-500/10 p-4">
            <p className="text-sm text-amber-800 dark:text-amber-300">
              Create your first active project before connecting an MCP client.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm">
                <Link href={`/projects/new?redirect=${encodeURIComponent(authorizeReturnPath)}`}>
                  Create your first project
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Link>
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={cancelAuthorization}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <label id="oauth-project-label" className="text-xs font-semibold text-foreground">
                Project
              </label>
              <CustomSelect
                ariaLabel="Select project to authorize"
                value={projectId}
                onChange={setProjectId}
                options={projects.map((p) => ({ value: p.id, label: p.name }))}
              />
            </div>

            <div className="space-y-1.5" role="group" aria-labelledby="oauth-preset-label">
              <p id="oauth-preset-label" className="text-xs font-semibold text-foreground">
                Permission preset
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {API_KEY_PRESETS.map((item) => {
                  const active = item.id === preset
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPreset(item.id)}
                      className={`rounded-md border p-3 text-left transition-colors ${
                        active
                          ? 'border-foreground bg-flamingo/15'
                          : 'border-border bg-background hover:border-foreground/40'
                      }`}
                    >
                      <p className="text-xs font-semibold text-foreground">{item.label}</p>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-muted-foreground">
                        {item.scopes.length} scopes
                      </p>
                    </button>
                  )
                })}
              </div>
              <p className="text-[11px] text-muted-foreground">{selectedPreset.description}</p>
            </div>

            {error && <p role="alert" className="text-xs font-medium text-destructive">{error}</p>}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="outline" onClick={cancelAuthorization} disabled={busy}>
                Cancel
              </Button>
              <Button type="button" onClick={() => void approve()} disabled={busy || !projectId}>
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Approve &amp; Connect
              </Button>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
