'use client'

import * as React from 'react'
import { Check, Copy, Link2, Loader2, Plus, Trash2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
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
  const [busy, setBusy] = React.useState(false)
  const [copiedId, setCopiedId] = React.useState<string | null>(null)
  const [error, setError] = React.useState('')

  const load = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/capture-links`, { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json() as { links?: CaptureLinkRow[] }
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
      const res = await fetch(`/api/projects/${projectId}/capture-links`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: label.trim() || 'Bug capture link', defaultType: 'bug' }),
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

  const activeLinks = links.filter((l) => !l.revoked_at)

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
              Share a one-click URL in support emails, Slack, or Discord so customers can submit a screen capture and bug report with no extension or account.
            </CardDescription>
          </div>
          <Badge variant="outline" className="font-mono text-[10px]">
            {activeLinks.length} active
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label (e.g. Support ticket #482)"
            className="h-9 text-xs"
          />
          <Button type="button" size="sm" disabled={busy} onClick={() => void createLink()} className="h-9 shrink-0">
            {busy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-1.5 h-3.5 w-3.5" />}
            New capture link
          </Button>
        </div>

        {error && <p role="alert" className="text-xs text-destructive">{error}</p>}

        {activeLinks.length === 0 ? (
          <p className="border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            No active capture links yet. Create one to collect screenshots from customers outside your app.
          </p>
        ) : (
          <div className="divide-y divide-border border border-border">
            {activeLinks.map((link) => (
              <div key={link.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-foreground">{link.label}</p>
                  <p className="truncate font-mono text-[10.5px] text-muted-foreground">
                    {link.url} · {link.use_count} {link.use_count === 1 ? 'report' : 'reports'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => void copy(link.url, link.id)}>
                    {copiedId === link.id ? <Check className="mr-1 h-3 w-3 text-emerald-600" /> : <Copy className="mr-1 h-3 w-3" />}
                    {copiedId === link.id ? 'Copied' : 'Copy'}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => void revokeLink(link.id)} aria-label="Revoke capture link">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
