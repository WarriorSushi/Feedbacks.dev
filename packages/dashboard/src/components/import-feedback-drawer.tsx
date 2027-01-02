'use client'

import * as React from 'react'
import { CheckCircle2, FileUp, Github, Loader2, Upload } from 'lucide-react'
import { RightDrawer } from '@/components/ui/right-drawer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { toast } from '@/hooks/use-toast'

type ImportSource = 'canny' | 'featurebase' | 'csv' | 'github'

interface DryRunResult {
  totalParsed: number
  readyToImport: number
  duplicatesSkipped: number
  invalidSkipped: number
  remainingQuota: number | null
  warnings: string[]
  sample: Array<{ title: string; message: string; type: string; status: string; votes: number }>
}

export function ImportFeedbackDrawer({
  open,
  onClose,
  projectId,
  onImported,
}: {
  open: boolean
  onClose: () => void
  projectId: string
  onImported?: () => void
}) {
  const [source, setSource] = React.useState<ImportSource>('canny')
  const [payload, setPayload] = React.useState('')
  const [githubRepo, setGithubRepo] = React.useState('')
  const [githubToken, setGithubToken] = React.useState('')
  const [makePublic, setMakePublic] = React.useState(true)
  const [createSignals, setCreateSignals] = React.useState(true)
  const [busy, setBusy] = React.useState(false)
  const [preview, setPreview] = React.useState<DryRunResult | null>(null)
  const [error, setError] = React.useState('')
  const fileRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (!open) {
      setPreview(null)
      setError('')
    }
  }, [open])

  const readFile = (file?: File | null) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPayload(reader.result)
        setPreview(null)
        setError('')
      }
    }
    reader.readAsText(file)
  }

  const runImport = async (dryRun: boolean) => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch(`/api/projects/${projectId}/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source,
          payload: payload.trim() || undefined,
          githubRepo: source === 'github' ? githubRepo.trim() || undefined : undefined,
          githubToken: source === 'github' ? githubToken.trim() || undefined : undefined,
          dryRun,
          makePublic,
          createSignals,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setError(data?.error || 'Import failed. Check your export format.')
        return
      }
      if (dryRun) {
        setPreview(data as DryRunResult)
      } else {
        toast({
          title: `Imported ${data.importedCount} feedbacks`,
          description: data.signalsCreated > 0
            ? `${data.signalsCreated} top signals created and ready to triage.`
            : `${data.duplicatesSkipped || 0} duplicates skipped.`,
        })
        onImported?.()
        onClose()
      }
    } catch {
      setError('Network error during import.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <RightDrawer
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow="1-Click Switcher Importer"
      title="Import Feedbacks & Votes"
      description="Migrate posts, vote counts, statuses, and emails from Canny, Featurebase, CSV exports, or GitHub Issues in minutes."
      footer={
        <div className="flex items-center justify-between gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy || (!payload.trim() && !(source === 'github' && githubRepo.trim()))}
              onClick={() => void runImport(true)}
            >
              {busy && !preview && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Preview import
            </Button>
            {preview && preview.readyToImport > 0 && (
              <Button type="button" size="sm" disabled={busy} onClick={() => void runImport(false)}>
                {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Import {preview.readyToImport} items
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(
            [
              ['canny', 'Canny'],
              ['featurebase', 'Featurebase'],
              ['csv', 'Generic CSV'],
              ['github', 'GitHub Issues'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={source === id}
              onClick={() => {
                setSource(id)
                setPreview(null)
                setError('')
              }}
              className={`rounded-md border px-3 py-2.5 text-xs font-semibold transition-colors ${
                source === id ? 'border-foreground bg-flamingo/20 text-foreground' : 'border-border text-muted-foreground hover:border-foreground/40'
              }`}
            >
              {id === 'github' && <Github className="mr-1 inline h-3.5 w-3.5" />}
              {label}
            </button>
          ))}
        </div>

        {source === 'github' && (
          <div className="grid gap-3 border border-border bg-surface-raised/40 p-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">GitHub repo (owner/repo)</label>
              <Input
                value={githubRepo}
                onChange={(e) => { setGithubRepo(e.target.value); setPreview(null) }}
                placeholder="acme/web-app"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Token (optional, private repos)</label>
              <Input
                type="password"
                value={githubToken}
                onChange={(e) => setGithubToken(e.target.value)}
                placeholder="github_pat_..."
              />
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="importer-payload" className="text-xs font-semibold text-foreground">
              {source === 'github' ? 'Or paste GitHub Issues JSON' : 'Upload or paste JSON / CSV export'}
            </label>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 text-xs"
                onClick={() => {
                  const sample =
                    source === 'canny'
                      ? '[{"title":"Dark mode support","details":"Please add dark mode across settings and charts.","status":"planned","score":42,"author":{"email":"alex@acme.com"}},{"title":"CSV export 504 on 10k rows","details":"Export times out when filtering all dates.","status":"open","score":18,"board":{"name":"Bug Reports"}}]'
                      : source === 'github'
                        ? '[{"title":"Webhook retry jitter","body":"Add exponential backoff with jitter.","state":"open","html_url":"https://github.com/acme/app/issues/104","labels":[{"name":"enhancement"}],"reactions":{"+1":9}}]'
                        : 'title,description,status,votes,type,email\nDark mode support,Add dark mode across settings,planned,42,idea,alex@acme.com\nCSV export timeout,Times out over 10k rows,open,18,bug,ops@acme.com'
                  setPayload(sample)
                  setPreview(null)
                  setError('')
                }}
              >
                Load sample
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload className="mr-1.5 h-3.5 w-3.5" />
                Choose file
              </Button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".json,.csv,application/json,text/csv"
              className="hidden"
              onChange={(e) => {
                readFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </div>
          <Textarea
            id="importer-payload"
            rows={7}
            value={payload}
            onChange={(e) => { setPayload(e.target.value); setPreview(null) }}
            placeholder={
              source === 'canny'
                ? '[{"title":"Dark mode","details":"Please add dark mode","status":"planned","score":42,"author":{"email":"user@acme.com"}}]'
                : 'title,description,status,votes,email\nDark mode,Please add dark mode,planned,42,user@acme.com'
            }
            className="font-mono text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-4 border border-border bg-surface-raised/30 p-3 text-xs">
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={makePublic} onChange={(e) => setMakePublic(e.target.checked)} />
            <span>Show imported items on Public Board</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={createSignals} onChange={(e) => setCreateSignals(e.target.checked)} />
            <span>Create Top Issue Signals for voted items</span>
          </label>
        </div>

        {error && <p role="alert" className="border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">{error}</p>}

        {preview && (
          <div className="space-y-3 border border-border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-live" />
              <span className="text-xs font-semibold text-foreground">
                Ready to import {preview.readyToImport} items
              </span>
              <Badge variant="outline" className="font-mono text-[10px]">{preview.duplicatesSkipped} dupes skipped</Badge>
              {preview.remainingQuota !== null && (
                <Badge variant="secondary" className="font-mono text-[10px]">
                  {preview.remainingQuota} Free quota left
                </Badge>
              )}
            </div>
            {preview.warnings.map((w) => (
              <p key={w} className="text-xs text-amber-700 dark:text-amber-300">{w}</p>
            ))}
            <div className="divide-y divide-border/60 border border-border/60">
              {preview.sample.map((row, idx) => (
                <div key={`${row.title}-${idx}`} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <span className="min-w-0 truncate font-medium text-foreground">{row.title || row.message}</span>
                  <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
                    <span>{row.type}</span>
                    <span>·</span>
                    <span>{row.status}</span>
                    <span>·</span>
                    <span>{row.votes} votes</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
          <FileUp className="h-3.5 w-3.5" />
          <span>Up to 500 rows per batch. Duplicate titles and URLs are skipped automatically.</span>
        </div>
      </div>
    </RightDrawer>
  )
}
