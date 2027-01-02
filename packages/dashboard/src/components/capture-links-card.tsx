'use client'

import * as React from 'react'
import { Check, Copy, ExternalLink, Link2, Loader2, Plus, Trash2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { CustomSelect } from '@/components/ui/custom-select'
import { toast } from '@/hooks/use-toast'

interface CaptureLinkRow {
  id: string
  token: string
  label: string
  default_type: string
  max_uses: number | null
  use_count: number
  expires_at: string | null
  revoked_at: string | null
  url: string
}

export function CaptureLinksCard({ projectId }: { projectId: string }) {
  const [links, setLinks] = React.useState<CaptureLinkRow[]>([])
  const [label, setLabel] = React.useState('')
  const [defaultType, setDefaultType] = React.useState<'bug' | 'idea' | 'question' | 'praise'>('bug')
  const [expiresInDays, setExpiresInDays] = React.useState<string>('none')
  const [busy, setBusy] = React.useState(false)
  const [copiedId, setCopiedId] = React.useState<string | null>(null)
  const [confirmRevokeId, setConfirmRevokeId] = React.useState<string | null>(null)
  const [error, setError] = React.useState('')

  const load = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/capture-links`, { cache: 'no-store' })
      if (!res.ok) return
      const data = (await res.json()) as { links?: CaptureLinkRow[] }
      setLinks(data.links || [])
    } catch {
      // ignore
    }
  }, [projectId])

  React.useEffect(() => {
    void load()
  }, [load])

  const createLink = async () => {
    setBusy(true)
    setError('')
    try {
      const parsedExpiry = expiresInDays !== 'none' ? Number.parseInt(expiresInDays, 10) : null
      const res = await fetch(`/api/projects/${projectId}/capture-links`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: label.trim() || 'Bug capture link',
          defaultType,
          expiresInDays: parsedExpiry && parsedExpiry > 0 ? parsedExpiry : null,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setError(data?.error || 'Could not create capture link.')
        return
      }
      setLabel('')
      await load()
      toast({ title: 'Capture link created', description: 'Paste it into Slack, Discord, or email - no extension needed.' })
    } finally {
      setBusy(false)
    }
  }

  const revokeLink = async (linkId: string) => {
    await fetch(`/api/projects/${projectId}/capture-links/${linkId}`, { method: 'DELETE' })
    setConfirmRevokeId(null)
    await load()
    toast({ title: 'Capture link revoked' })
  }

  const copy = async (url: string, id: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopiedId(id)
      setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1400)
    } catch {
      // ignore
    }
  }

  const nowMs = Date.now()
  const nonRevokedLinks = links.filter((l) => !l.revoked_at)
  const liveCount = nonRevokedLinks.filter((l) => {
    const expired = Boolean(l.expires_at && Date.parse(l.expires_at) <= nowMs)
    const exhausted = Boolean(l.max_uses && l.use_count >= l.max_uses)
    return !expired && !exhausted
  }).length

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Link2 className="h-4 w-4 text-lapis" />
              Zero-Install Capture Links
            </CardTitle>
            <CardDescription className="mt-1">
              Share a one-click URL in support emails, Slack, or Discord so customers can capture, paste, or drop a screenshot and bug report with no extension or account.
            </CardDescription>
          </div>
          <Badge variant="outline" className="font-mono text-[10px]">
            {liveCount} active
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_136px_136px_auto]">
          <Input
            aria-label="Capture link label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label (e.g. Support ticket #482)"
            className="h-9 text-xs"
          />
          <CustomSelect
            ariaLabel="Default report category"
            value={defaultType}
            onChange={(val) => setDefaultType(val as 'bug' | 'idea' | 'question' | 'praise')}
            options={[
              { value: 'bug', label: 'Bug report' },
              { value: 'idea', label: 'Idea' },
              { value: 'question', label: 'Question' },
              { value: 'praise', label: 'Praise' },
            ]}
          />
          <CustomSelect
            ariaLabel="Capture link expiration"
            value={expiresInDays}
            onChange={setExpiresInDays}
            options={[
              { value: 'none', label: 'No expiry' },
              { value: '7', label: 'Expires 7d' },
              { value: '30', label: 'Expires 30d' },
              { value: '90', label: 'Expires 90d' },
            ]}
          />
          <Button type="button" size="sm" disabled={busy} onClick={() => void createLink()} className="h-9 shrink-0">
            {busy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-1.5 h-3.5 w-3.5" />}
            New link
          </Button>
        </div>

        {error && <p role="alert" className="text-xs text-destructive">{error}</p>}

        {nonRevokedLinks.length === 0 ? (
          <p className="rounded-md border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            No active capture links yet. Create one to collect screenshots and environment context outside your app.
          </p>
        ) : (
          <div className="divide-y divide-border rounded-md border border-border">
            {nonRevokedLinks.map((link) => {
              const expired = Boolean(link.expires_at && Date.parse(link.expires_at) <= nowMs)
              const exhausted = Boolean(link.max_uses && link.use_count >= link.max_uses)
              const isConfirming = confirmRevokeId === link.id
              return (
                <div key={link.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-xs font-semibold text-foreground">{link.label}</p>
                      <Badge variant="outline" className="h-4 px-1 font-mono text-[9.5px] uppercase">
                        {link.default_type || 'bug'}
                      </Badge>
                      {expired && (
                        <Badge variant="destructive" className="h-4 px-1 font-mono text-[9.5px]">
                          Expired
                        </Badge>
                      )}
                      {!expired && exhausted && (
                        <Badge variant="secondary" className="h-4 px-1 font-mono text-[9.5px]">
                          Limit reached
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[10.5px] text-muted-foreground">
                      {link.url} · {link.use_count} {link.use_count === 1 ? 'report' : 'reports'}
                      {link.max_uses ? ` / ${link.max_uses}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => void copy(link.url, link.id)}>
                      {copiedId === link.id ? <Check className="mr-1 h-3 w-3 text-emerald-600" /> : <Copy className="mr-1 h-3 w-3" />}
                      {copiedId === link.id ? 'Copied' : 'Copy'}
                    </Button>
                    <Button asChild size="sm" variant="ghost" className="h-7 w-7 p-0" aria-label={`Open ${link.label}`}>
                      <a href={link.url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                    {isConfirming ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => void revokeLink(link.id)}
                        >
                          Revoke
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => setConfirmRevokeId(null)}
                        >
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0 text-destructive"
                        onClick={() => setConfirmRevokeId(link.id)}
                        aria-label={`Revoke ${link.label}`}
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
      </CardContent>
    </Card>
  )
}
