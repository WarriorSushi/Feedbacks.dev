'use client'

import * as React from 'react'
import { Check, Copy, DollarSign, Loader2, MessageSquarePlus, Settings2, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RightDrawer } from '@/components/ui/right-drawer'
import { toast } from '@/hooks/use-toast'

export function MrrAndSlackCards({ projectId }: { projectId: string }) {
  const [mrrStatus, setMrrStatus] = React.useState<{
    stripe: { configured: boolean; hint: string | null }
    dodo: { configured: boolean; hint: string | null }
  } | null>(null)
  const [slackStatus, setSlackStatus] = React.useState<{
    configured: boolean
    hint: string | null
    webhookUrl: string
  } | null>(null)

  const [drawer, setDrawer] = React.useState<'mrr' | 'slack' | null>(null)
  const [mrrProvider, setMrrProvider] = React.useState<'stripe' | 'dodo'>('stripe')
  const [mrrKey, setMrrKey] = React.useState('')
  const [slackSecret, setSlackSecret] = React.useState('')
  const [confirmRemove, setConfirmRemove] = React.useState<'stripe' | 'dodo' | 'slack' | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [copied, setCopied] = React.useState(false)

  const load = React.useCallback(async () => {
    try {
      const [mRes, sRes] = await Promise.all([
        fetch(`/api/projects/${projectId}/mrr-enrichment`, { cache: 'no-store' }),
        fetch(`/api/projects/${projectId}/slack-secret`, { cache: 'no-store' }),
      ])
      if (mRes.ok) setMrrStatus(await mRes.json())
      if (sRes.ok) setSlackStatus(await sRes.json())
    } catch {
      // ignore
    }
  }, [projectId])

  React.useEffect(() => {
    void load()
  }, [load])

  const saveMrr = async () => {
    setBusy(true)
    try {
      const res = await fetch(`/api/projects/${projectId}/mrr-enrichment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: mrrProvider, apiKey: mrrKey }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Could not save MRR key.')
      setMrrKey('')
      await load()
      toast({ title: `${mrrProvider === 'stripe' ? 'Stripe' : 'Dodo'} MRR enrichment enabled` })
    } catch (err) {
      toast({ title: 'Save failed', description: err instanceof Error ? err.message : 'Try again.', variant: 'destructive' })
    } finally {
      setBusy(false)
    }
  }

  const removeMrr = async (provider: 'stripe' | 'dodo') => {
    setBusy(true)
    try {
      await fetch(`/api/projects/${projectId}/mrr-enrichment`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider }),
      })
      await load()
      toast({ title: `${provider === 'stripe' ? 'Stripe' : 'Dodo'} key removed` })
    } finally {
      setBusy(false)
    }
  }

  const saveSlack = async () => {
    setBusy(true)
    try {
      const res = await fetch(`/api/projects/${projectId}/slack-secret`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ signingSecret: slackSecret }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Could not save Slack signing secret.')
      setSlackSecret('')
      await load()
      toast({ title: 'Slack capture configured' })
    } catch (err) {
      toast({ title: 'Save failed', description: err instanceof Error ? err.message : 'Try again.', variant: 'destructive' })
    } finally {
      setBusy(false)
    }
  }

  const removeSlack = async () => {
    setBusy(true)
    try {
      await fetch(`/api/projects/${projectId}/slack-secret`, { method: 'DELETE' })
      await load()
      toast({ title: 'Slack capture disabled' })
    } finally {
      setBusy(false)
    }
  }

  const anyMrr = Boolean(mrrStatus?.stripe.configured || mrrStatus?.dodo.configured)

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="flex flex-col justify-between gap-3 border border-border border-l-[3px] border-l-emerald-600 bg-card p-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <DollarSign className="h-4 w-4 text-emerald-600" />
              Auto-MRR Enrichment (Pro)
            </p>
            <Badge variant={anyMrr ? 'default' : 'secondary'}>
              {anyMrr ? 'Active' : 'Not configured'}
            </Badge>
          </div>
          <p className="text-xs leading-5 text-muted-foreground">
            Automatically look up submitter MRR from Stripe or Dodo Payments server-side by email - zero frontend identify code needed.
          </p>
        </div>
        <div className="flex items-center justify-between border-t border-border/60 pt-3">
          <span className="font-mono text-[11px] text-muted-foreground">
            {mrrStatus?.stripe.configured ? mrrStatus.stripe.hint : mrrStatus?.dodo.configured ? mrrStatus.dodo.hint : 'Read-only key'}
          </span>
          <Button type="button" size="sm" variant="outline" onClick={() => setDrawer('mrr')}>
            <Settings2 className="mr-1.5 h-3.5 w-3.5" /> Configure
          </Button>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-3 border border-border border-l-[3px] border-l-[#9E2449] bg-card p-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <MessageSquarePlus className="h-4 w-4 text-[#9E2449]" />
              Slack Command &amp; Emoji Capture
            </p>
            <Badge variant={slackStatus?.configured ? 'default' : 'secondary'}>
              {slackStatus?.configured ? 'Active' : 'Not configured'}
            </Badge>
          </div>
          <p className="text-xs leading-5 text-muted-foreground">
            Run <code className="font-mono">/feedbacks ...</code> or react with <code className="font-mono">:bulb:</code> / <code className="font-mono">:bug:</code> in Slack to file items directly into Inbox.
          </p>
        </div>
        <div className="flex items-center justify-between border-t border-border/60 pt-3">
          <span className="font-mono text-[11px] text-muted-foreground">
            {slackStatus?.configured ? slackStatus.hint : 'Slack v0 HMAC'}
          </span>
          <Button type="button" size="sm" variant="outline" onClick={() => setDrawer('slack')}>
            <Settings2 className="mr-1.5 h-3.5 w-3.5" /> Configure
          </Button>
        </div>
      </div>

      <RightDrawer
        open={drawer === 'mrr'}
        onClose={() => setDrawer(null)}
        size="md"
        eyebrow="Server-Side Revenue Intelligence · Pro"
        title="Automatic Stripe / Dodo MRR Enrichment"
        description="Attach verified monthly recurring revenue to every feedback & Signal automatically using a read-only billing key."
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            {(['stripe', 'dodo'] as const).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={mrrProvider === p}
                onClick={() => {
                  setMrrProvider(p)
                  setConfirmRemove(null)
                }}
                className={`flex-1 rounded-md border py-2 text-xs font-semibold ${
                  mrrProvider === p ? 'border-foreground bg-flamingo/20' : 'border-border text-muted-foreground'
                }`}
              >
                {p === 'stripe' ? 'Stripe (Read-Only rk_live_)' : 'Dodo Payments'}
              </button>
            ))}
          </div>
          <Input
            type="password"
            value={mrrKey}
            onChange={(e) => setMrrKey(e.target.value)}
            placeholder={mrrProvider === 'stripe' ? 'rk_live_... (Customers & Subscriptions read)' : 'Dodo API key'}
            className="text-xs"
          />
          <div className="flex gap-2">
            <Button type="button" size="sm" disabled={busy || mrrKey.trim().length < 16} onClick={() => void saveMrr()}>
              {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Save encrypted key
            </Button>
            {mrrStatus?.[mrrProvider].configured && (
              confirmRemove === mrrProvider ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={busy}
                    onClick={async () => {
                      await removeMrr(mrrProvider)
                      setConfirmRemove(null)
                    }}
                  >
                    Confirm remove
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmRemove(null)}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button type="button" size="sm" variant="ghost" className="text-destructive" disabled={busy} onClick={() => setConfirmRemove(mrrProvider)}>
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Remove
                </Button>
              )
            )}
          </div>
        </div>
      </RightDrawer>

      <RightDrawer
        open={drawer === 'slack'}
        onClose={() => setDrawer(null)}
        size="md"
        eyebrow="Slack App Capture · HMAC-SHA256"
        title="Slack Slash Command & Emoji Capture"
        description="Point your Slack App Slash Command (/feedbacks) and Event Subscriptions (reaction_added) to the URL below."
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2 border border-border bg-surface-code px-3 py-2 text-surface-code-foreground">
            <code className="min-w-0 flex-1 truncate font-mono text-[11px]">
              {slackStatus?.webhookUrl || `https://app.feedbacks.dev/api/webhooks/slack/${projectId}`}
            </code>
            <button
              type="button"
              aria-label="Copy Slack webhook URL"
              onClick={async () => {
                const targetUrl = slackStatus?.webhookUrl || `https://app.feedbacks.dev/api/webhooks/slack/${projectId}`
                await navigator.clipboard.writeText(targetUrl)
                setCopied(true)
                setTimeout(() => setCopied(false), 1400)
              }}
              className="shrink-0 text-surface-code-foreground"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-live" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </div>
          <Input
            type="password"
            value={slackSecret}
            onChange={(e) => setSlackSecret(e.target.value)}
            placeholder="Slack Signing Secret"
            className="text-xs"
          />
          <div className="flex gap-2">
            <Button type="button" size="sm" disabled={busy || slackSecret.trim().length < 16} onClick={() => void saveSlack()}>
              {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Save signing secret
            </Button>
            {slackStatus?.configured && (
              confirmRemove === 'slack' ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={busy}
                    onClick={async () => {
                      await removeSlack()
                      setConfirmRemove(null)
                    }}
                  >
                    Confirm disable
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmRemove(null)}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button type="button" size="sm" variant="ghost" className="text-destructive" disabled={busy} onClick={() => setConfirmRemove('slack')}>
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Disable
                </Button>
              )
            )}
          </div>
        </div>
      </RightDrawer>
    </div>
  )
}
