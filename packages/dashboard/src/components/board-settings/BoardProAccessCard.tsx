'use client'

import * as React from 'react'
import Link from 'next/link'
import { Check, Copy, Globe, KeyRound, Loader2, Lock, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { toast } from '@/hooks/use-toast'

interface DomainState {
  configured: boolean
  customDomain: string | null
  verified: boolean
  verifiedAt: string | null
  dns: {
    cname: { type: string; host: string; value: string }
    txt: { type: string; host: string; value: string }
  } | null
  migrationPending?: boolean
}

interface SsoState {
  configured: boolean
  hint: string | null
  ssoUrl: string
  accessMode: 'public' | 'unlisted' | 'password' | 'domain_allowlist' | 'jwt_only'
  allowedEmailDomains: string[]
}

export function BoardProAccessCard({ projectId }: { projectId: string }) {
  const [domainState, setDomainState] = React.useState<DomainState | null>(null)
  const [domainInput, setDomainInput] = React.useState('')
  const [domainBusy, setDomainBusy] = React.useState(false)
  const [ssoState, setSsoState] = React.useState<SsoState | null>(null)
  const [revealedSecret, setRevealedSecret] = React.useState<string | null>(null)
  const [ssoBusy, setSsoBusy] = React.useState(false)
  const [accessMode, setAccessMode] = React.useState<SsoState['accessMode']>('public')
  const [domainsInput, setDomainsInput] = React.useState('')
  const [passwordInput, setPasswordInput] = React.useState('')
  const [modeBusy, setModeBusy] = React.useState(false)
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null)
  const [error, setError] = React.useState('')

  const load = React.useCallback(async () => {
    try {
      const [dRes, sRes] = await Promise.all([
        fetch(`/api/projects/${projectId}/board/domain`, { cache: 'no-store' }),
        fetch(`/api/projects/${projectId}/sso-secret`, { cache: 'no-store' }),
      ])
      if (dRes.ok) {
        const d = (await dRes.json()) as DomainState
        setDomainState(d)
        setDomainInput(d.customDomain || '')
      }
      if (sRes.ok) {
        const s = (await sRes.json()) as SsoState
        setSsoState(s)
        setAccessMode(s.accessMode || 'public')
        setDomainsInput((s.allowedEmailDomains || []).join(', '))
      }
    } catch {
      // Ignore transient load failures
    }
  }, [projectId])

  React.useEffect(() => {
    void load()
  }, [load])

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1400)
    } catch {
      // Clipboard unavailable
    }
  }

  const saveDomain = async () => {
    setDomainBusy(true)
    setError('')
    try {
      const res = await fetch(`/api/projects/${projectId}/board/domain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: domainInput }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setError(data?.error || 'Could not save custom domain.')
        return
      }
      setDomainState(data as DomainState)
      toast({ title: 'Custom domain saved', description: 'Add the DNS records below, then click Verify DNS.' })
    } finally {
      setDomainBusy(false)
    }
  }

  const verifyDomain = async () => {
    setDomainBusy(true)
    setError('')
    try {
      const res = await fetch(`/api/projects/${projectId}/board/domain`, { method: 'PUT' })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setError(data?.error || 'Verification check failed.')
        return
      }
      if (data?.verified) {
        toast({ title: 'Custom domain verified!' })
        await load()
      } else {
        setError(data?.message || 'DNS record not found yet.')
      }
    } finally {
      setDomainBusy(false)
    }
  }

  const removeDomain = async () => {
    setDomainBusy(true)
    try {
      await fetch(`/api/projects/${projectId}/board/domain`, { method: 'DELETE' })
      setDomainInput('')
      await load()
      toast({ title: 'Custom domain removed' })
    } finally {
      setDomainBusy(false)
    }
  }

  const generateSso = async () => {
    setSsoBusy(true)
    setError('')
    try {
      const res = await fetch(`/api/projects/${projectId}/sso-secret`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generate: true }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setError(data?.error || 'Could not generate JWT signing secret.')
        return
      }
      setRevealedSecret(data.generatedSecret || null)
      await load()
      toast({ title: 'JWT SSO signing secret generated', description: 'Copy it now - it is shown once.' })
    } finally {
      setSsoBusy(false)
    }
  }

  const removeSso = async () => {
    setSsoBusy(true)
    try {
      await fetch(`/api/projects/${projectId}/sso-secret`, { method: 'DELETE' })
      setRevealedSecret(null)
      await load()
      toast({ title: 'JWT SSO disabled' })
    } finally {
      setSsoBusy(false)
    }
  }

  const saveAccessMode = async () => {
    setModeBusy(true)
    setError('')
    try {
      const boardRes = await fetch(`/api/projects/${projectId}/board`, { cache: 'no-store' })
      const current = await boardRes.json().catch(() => null)
      if (!current?.board) {
        setError('Save your public board settings first before changing access mode.')
        return
      }
      const res = await fetch(`/api/projects/${projectId}/board`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...current.board,
          branding: current.board.profile,
          announcements: current.board.announcements,
          access_mode: accessMode,
          allowed_email_domains: domainsInput.split(',').map((d) => d.trim()).filter(Boolean),
          ...(passwordInput.trim() ? { access_password: passwordInput.trim() } : {}),
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setError(data?.error || 'Could not update board access mode.')
        return
      }
      setPasswordInput('')
      toast({ title: 'Board access mode updated' })
      await load()
    } finally {
      setModeBusy(false)
    }
  }

  return (
    <div className="space-y-4 border-t border-border pt-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-foreground">Pro Brand &amp; Access Controls</p>
        <Badge variant="outline" className="font-mono text-[10px] text-[#9E2449] dark:text-[#F79BB2]">
          Pro · $19/mo flat
        </Badge>
      </div>

      {error && (
        <div className="border border-destructive/40 bg-destructive/10 p-2.5 text-[11px] text-destructive">
          <p>{error}</p>
          {/pro/i.test(error) && (
            <Link href="/billing?intent=pro" className="mt-1 inline-block font-semibold underline">
              Upgrade to Pro &rarr;
            </Link>
          )}
        </div>
      )}

      {/* Custom Domain */}
      <div className="space-y-2 border border-border bg-surface-raised/30 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Globe className="h-3.5 w-3.5" />
            Custom Domain
          </span>
          {domainState?.verified && (
            <Badge className="bg-emerald-600 text-[10px] text-white">Verified</Badge>
          )}
        </div>
        <div className="flex gap-2">
          <Input
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="feedback.yourdomain.com"
            className="h-8 text-xs"
          />
          <Button type="button" size="sm" className="h-8 shrink-0 text-xs" disabled={domainBusy || !domainInput.trim()} onClick={() => void saveDomain()}>
            {domainBusy && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
            Save
          </Button>
        </div>
        {domainState?.dns && !domainState.verified && (
          <div className="space-y-1.5 border border-border bg-card p-2.5 font-mono text-[10.5px]">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">CNAME: {domainState.dns.cname.host} &rarr; {domainState.dns.cname.value}</span>
              <button type="button" onClick={() => void copy(domainState.dns!.cname.value, 'cname')} className="shrink-0 underline">
                {copiedKey === 'cname' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">TXT: {domainState.dns.txt.host} = {domainState.dns.txt.value}</span>
              <button type="button" onClick={() => void copy(domainState.dns!.txt.value, 'txt')} className="shrink-0 underline">
                {copiedKey === 'txt' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="flex gap-2 pt-1">
              <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" disabled={domainBusy} onClick={() => void verifyDomain()}>
                <RefreshCw className="mr-1 h-3 w-3" /> Verify DNS
              </Button>
              <Button type="button" size="sm" variant="ghost" className="h-7 text-[11px] text-destructive" disabled={domainBusy} onClick={() => void removeDomain()}>
                <Trash2 className="mr-1 h-3 w-3" /> Remove
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Private / Internal Board Access Mode */}
      <div className="space-y-2 border border-border bg-surface-raised/30 p-3">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <Lock className="h-3.5 w-3.5" />
          Board Access Mode
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              ['public', 'Public'],
              ['unlisted', 'Unlisted'],
              ['password', 'Password'],
              ['domain_allowlist', 'Email Domain'],
              ['jwt_only', 'JWT SSO Only'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setAccessMode(id)}
              className={`border px-2 py-1.5 text-[11px] font-medium ${
                accessMode === id ? 'border-foreground bg-flamingo/20 text-foreground' : 'border-border text-muted-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {accessMode === 'password' && (
          <Input
            type="password"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            placeholder="Set new board password"
            className="h-8 text-xs"
          />
        )}
        {accessMode === 'domain_allowlist' && (
          <Input
            value={domainsInput}
            onChange={(e) => setDomainsInput(e.target.value)}
            placeholder="acme.com, partner.io"
            className="h-8 text-xs"
          />
        )}
        <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" disabled={modeBusy} onClick={() => void saveAccessMode()}>
          {modeBusy && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
          Save access mode
        </Button>
      </div>

      {/* Seamless JWT End-User SSO */}
      <div className="space-y-2 border border-border bg-surface-raised/30 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <ShieldCheck className="h-3.5 w-3.5" />
            JWT End-User SSO &amp; Verified MRR
          </span>
          <Badge variant={ssoState?.configured ? 'default' : 'secondary'} className="text-[10px]">
            {ssoState?.configured ? ssoState.hint || 'Active' : 'Off'}
          </Badge>
        </div>
        <p className="text-[11px] leading-4 text-muted-foreground">
          Sign an HS256 JWT on your backend to auto-login board voters and cryptographically verify customer MRR inside <code className="font-mono">identify({'{ token }'})</code>.
        </p>
        {revealedSecret && (
          <div className="flex items-center gap-2 border border-lapis/40 bg-lapis-soft/40 p-2">
            <code className="min-w-0 flex-1 break-all font-mono text-[10px]">{revealedSecret}</code>
            <button type="button" onClick={() => void copy(revealedSecret, 'sso')} className="shrink-0 text-[10px] font-semibold underline">
              {copiedKey === 'sso' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" disabled={ssoBusy} onClick={() => void generateSso()}>
            <KeyRound className="mr-1 h-3 w-3" />
            {ssoState?.configured ? 'Rotate secret' : 'Generate signing secret'}
          </Button>
          {ssoState?.configured && (
            <Button type="button" size="sm" variant="ghost" className="h-7 text-[11px] text-destructive" disabled={ssoBusy} onClick={() => void removeSso()}>
              Disable
            </Button>
          )}
        </div>
        {ssoState?.ssoUrl && (
          <code className="block truncate border border-border/60 bg-card px-2 py-1 font-mono text-[10px] text-muted-foreground">
            {ssoState.ssoUrl}?token=YOUR_HS256_JWT
          </code>
        )}
      </div>
    </div>
  )
}
