'use client'

import * as React from 'react'
import { Check, ChevronRight, Copy, GitMerge, KeyRound, Loader2, Settings2, Trash2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RightDrawer } from '@/components/ui/right-drawer'
import { toast } from '@/hooks/use-toast'

type Provider = 'github' | 'linear' | 'jira'

interface ProviderState {
  configured: boolean
  hint: string | null
  webhookUrl: string
}

export function ClosedLoopSecretsCard({ projectId, bare = false }: { projectId: string; bare?: boolean }) {
  const [status, setStatus] = React.useState<Record<Provider, ProviderState> | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState<Provider | null>(null)
  const [secretInput, setSecretInput] = React.useState<Record<Provider, string>>({ github: '', linear: '', jira: '' })
  const [revealedSecret, setRevealedSecret] = React.useState<{ provider: Provider; value: string } | null>(null)
  const [copiedUrl, setCopiedUrl] = React.useState<string | null>(null)
  const [activeProvider, setActiveProvider] = React.useState<Provider | null>(null)

  const loadAbortRef = React.useRef<AbortController | null>(null)

  const load = React.useCallback(async () => {
    loadAbortRef.current?.abort()
    const controller = new AbortController()
    loadAbortRef.current = controller
    setLoading(true)
    try {
      const res = await fetch(`/api/projects/${projectId}/closed-loop-secrets`, {
        cache: 'no-store',
        signal: controller.signal,
      })
      if (!res.ok) return
      const data = await res.json() as Record<Provider, ProviderState>
      setStatus(data)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
    } finally {
      if (loadAbortRef.current === controller) {
        setLoading(false)
      }
    }
  }, [projectId])

  React.useEffect(() => {
    setRevealedSecret(null)
    void load()
    return () => {
      loadAbortRef.current?.abort()
    }
  }, [load])

  const saveSecret = async (provider: Provider, generate: boolean) => {
    setBusy(provider)
    try {
      const res = await fetch(`/api/projects/${projectId}/closed-loop-secrets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(generate ? { provider, generate: true } : { provider, secret: secretInput[provider] }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save webhook secret')
      if (data.generatedSecret) {
        setRevealedSecret({ provider, value: data.generatedSecret })
      }
      setSecretInput((prev) => ({ ...prev, [provider]: '' }))
      await load()
      toast({
        title: `${provider === 'github' ? 'GitHub' : provider === 'linear' ? 'Linear' : 'Jira'} closed-loop secret saved`,
        description: data.generatedSecret
          ? 'Copy the generated signing secret below and paste it into your repo or Linear webhook settings.'
          : 'Your custom webhook signing secret is now stored encrypted at rest.',
      })
    } catch (err) {
      toast({
        title: 'Could not save secret',
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'destructive',
      })
    } finally {
      setBusy(null)
    }
  }

  const removeSecret = async (provider: Provider) => {
    setBusy(provider)
    try {
      const res = await fetch(`/api/projects/${projectId}/closed-loop-secrets`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider }),
      })
      if (!res.ok) throw new Error('Failed to remove secret')
      if (revealedSecret?.provider === provider) setRevealedSecret(null)
      await load()
      toast({ title: `${provider === 'github' ? 'GitHub' : provider === 'linear' ? 'Linear' : 'Jira'} closed-loop webhook disabled` })
    } catch (err) {
      toast({
        title: 'Could not remove secret',
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'destructive',
      })
    } finally {
      setBusy(null)
    }
  }

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedUrl(key)
      window.setTimeout(() => setCopiedUrl((curr) => (curr === key ? null : curr)), 1600)
    } catch {
      // Clipboard unavailable.
    }
  }

  const providers: Array<{ id: Provider; title: string; summary: string; steps: string }> = [
    {
      id: 'github',
      title: 'GitHub Issues Auto-Ship',
      summary: 'Automatically mark linked signals Shipped and draft a changelog note when a GitHub issue closes.',
      steps: 'In your GitHub repo -> Settings -> Webhooks -> Add webhook -> Payload URL below, Content type application/json, subscribe to "Issues", and paste the secret.',
    },
    {
      id: 'linear',
      title: 'Linear Auto-Ship',
      summary: 'Automatically mark linked signals Shipped and draft a changelog note when a Linear issue closes.',
      steps: 'In your Linear workspace -> Settings -> API -> Webhooks -> New webhook -> URL below, enable "Issues", and paste the Linear signing secret here.',
    },
    {
      id: 'jira',
      title: 'Jira Cloud Auto-Ship',
      summary: 'Automatically mark linked signals Shipped and draft a changelog note when a Jira issue moves to Done.',
      steps: 'In Jira Cloud -> Settings -> System -> WebHooks (or Automation) -> Send POST to URL below on issue updated with header x-feedbacks-webhook-secret.',
    },
  ]

  const gridBody = loading && !status ? (
    <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" /> Loading project webhook endpoints...
    </div>
  ) : (
    <div className="grid gap-4 md:grid-cols-3">
      {providers.map(({ id, title, summary }) => {
        const info = status?.[id]
        const accent = id === 'github' ? 'border-l-foreground/50' : id === 'linear' ? 'border-l-lapis' : 'border-l-sky-600'
        return (
          <div
            key={id}
            className={`flex flex-col justify-between gap-3 border border-border border-l-[3px] ${accent} bg-card p-5 transition-colors hover:border-foreground/35`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">{title}</p>
                <Badge variant={info?.configured ? 'default' : 'secondary'}>
                  {info?.configured ? 'Configured' : 'Not configured'}
                </Badge>
              </div>
              <p className="text-xs leading-5 text-muted-foreground">{summary}</p>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3">
              <span className="font-mono text-[11px] text-muted-foreground">
                {info?.configured ? info.hint || 'Encrypted secret active' : 'HMAC-SHA256 verified'}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setActiveProvider(id)}
                className="gap-1.5"
              >
                <Settings2 className="h-3.5 w-3.5" />
                {info?.configured ? 'Configure' : 'Set up'}
                <ChevronRight className="h-3.5 w-3.5 opacity-70" />
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )

  const drawer = (() => {
        const current = activeProvider ? providers.find((p) => p.id === activeProvider) || null : null
        const info = current ? status?.[current.id] : null
        const isBusy = current ? busy === current.id : false
        const url = current
          ? info?.webhookUrl || `https://app.feedbacks.dev/api/webhooks/${current.id}/${projectId}`
          : ''

        return (
          <RightDrawer
            open={current !== null}
            onClose={() => setActiveProvider(null)}
            size="md"
            eyebrow="Closed-Loop Auto-Ship · AES-256-GCM"
            title={current?.title || 'Closed-Loop Webhook'}
            description="When a linked issue closes, feedbacks.dev marks the signal Shipped, drafts a Changelog note, and notifies requesters."
            footer={
              <div className="flex items-center justify-between gap-2">
                {current && info?.configured ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={isBusy}
                    onClick={() => void removeSecret(current.id)}
                    className="gap-1.5 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Disable webhook
                  </Button>
                ) : (
                  <span className="font-mono text-[11px] text-muted-foreground">
                    Per-project encrypted secret
                  </span>
                )}
                <Button type="button" size="sm" variant="outline" onClick={() => setActiveProvider(null)}>
                  Done
                </Button>
              </div>
            }
          >
            {current && (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2 border border-border bg-surface-raised/50 px-3 py-2.5">
                  <span className="text-xs font-medium text-foreground">Status</span>
                  <Badge variant={info?.configured ? 'default' : 'secondary'}>
                    {info?.configured ? `Configured (${info.hint || 'active'})` : 'Not configured'}
                  </Badge>
                </div>

                <div className="space-y-1.5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
                    1. Copy Project Webhook URL
                  </p>
                  <div className="flex items-center gap-2 border border-border bg-surface-code px-2.5 py-2 text-surface-code-foreground">
                    <code className="min-w-0 flex-1 truncate font-mono text-[11px]">{url}</code>
                    <button
                      type="button"
                      onClick={() => void copyText(url, `url-${current.id}`)}
                      className="inline-flex h-6 shrink-0 items-center gap-1 border border-border/60 bg-surface-raised/20 px-2 text-[11px] text-surface-code-foreground hover:bg-surface-raised/35"
                    >
                      {copiedUrl === `url-${current.id}` ? <Check className="h-3 w-3 text-live" /> : <Copy className="h-3 w-3" />}
                      {copiedUrl === `url-${current.id}` ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-xs leading-5 text-muted-foreground">{current.steps}</p>
                </div>

                {revealedSecret?.provider === current.id && (
                  <div className="space-y-1.5 border border-lapis/40 bg-lapis-soft/50 p-3">
                    <p className="font-mono text-[10px] font-semibold uppercase text-lapis">
                      Copy signing secret now (shown once)
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="min-w-0 flex-1 break-all font-mono text-[11px] text-foreground">
                        {revealedSecret.value}
                      </code>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void copyText(revealedSecret.value, `sec-${current.id}`)}
                        className="h-7 shrink-0 text-xs"
                      >
                        {copiedUrl === `sec-${current.id}` ? 'Copied' : 'Copy'}
                      </Button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
                    2. Set or Generate Signing Secret
                  </p>
                  <Input
                    type="password"
                    value={secretInput[current.id]}
                    onChange={(e) => setSecretInput((prev) => ({ ...prev, [current.id]: e.target.value }))}
                    placeholder={info?.configured ? `Replace secret (${info.hint || 'configured'})` : 'Paste your signing secret (16+ chars)'}
                    className="h-9 text-xs"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy || secretInput[current.id].trim().length < 16}
                      onClick={() => void saveSecret(current.id, false)}
                    >
                      {isBusy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                      Save custom secret
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => void saveSecret(current.id, true)}
                      className="gap-1.5"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Generate secret
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </RightDrawer>
        )
      })()

  if (bare) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="max-w-2xl text-xs leading-5 text-muted-foreground">
            Closing a linked GitHub or Linear issue automatically marks the signal Shipped, drafts a Changelog note, and notifies requesters.
          </p>
          <Badge variant="outline" className="font-mono text-[10px]">AES-256-GCM encrypted</Badge>
        </div>
        {gridBody}
        {drawer}
      </div>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <GitMerge className="h-4 w-4 text-lapis" />
              Two-Way Closed-Loop Auto-Ship
            </CardTitle>
            <CardDescription className="mt-1">
              Closing a linked issue automatically marks the signal Shipped, drafts a Changelog note, and notifies requesters.
            </CardDescription>
          </div>
          <Badge variant="outline">AES-256-GCM encrypted</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">{gridBody}</CardContent>
      {drawer}
    </Card>
  )
}
