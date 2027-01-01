'use client'

import * as React from 'react'
import { Bug, Camera, CheckCircle2, CircleHelp, Lightbulb, Loader2, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

interface ReportCaptureClientProps {
  token: string
  projectName: string
  label: string
  defaultType: 'bug' | 'idea' | 'praise' | 'question'
}

export function ReportCaptureClient({ token, projectName, label, defaultType }: ReportCaptureClientProps) {
  const [type, setType] = React.useState<'bug' | 'idea' | 'question'>(
    defaultType === 'idea' || defaultType === 'question' ? defaultType : 'bug',
  )
  const [message, setMessage] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [pageUrl, setPageUrl] = React.useState('')
  const [screenshot, setScreenshot] = React.useState<string | null>(null)
  const [capturing, setCapturing] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)
  const [submitted, setSubmitted] = React.useState(false)
  const [error, setError] = React.useState('')
  const fileRef = React.useRef<HTMLInputElement>(null)

  const captureScreen = async () => {
    setError('')
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      setError('Screen capture is not supported in this browser. Upload an image instead.')
      return
    }
    setCapturing(true)
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: { cursor: 'always' } as MediaTrackConstraints })
      const video = document.createElement('video')
      video.srcObject = stream
      await video.play()
      await new Promise((r) => setTimeout(r, 150))
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 1600 / Math.max(1, video.videoWidth))
      canvas.width = Math.round(video.videoWidth * scale)
      canvas.height = Math.round(video.videoHeight * scale)
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        setScreenshot(canvas.toDataURL('image/jpeg', 0.85))
      }
      stream.getTracks().forEach((track) => track.stop())
    } catch {
      setError('Screen capture cancelled or denied. You can also upload a screenshot.')
    } finally {
      setCapturing(false)
    }
  }

  const onFilePick = (file?: File | null) => {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please pick a PNG, JPEG, or WebP image.')
      return
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Image must be under 4 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setScreenshot(reader.result)
        setError('')
      }
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      const res = await fetch(`/api/report/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          type,
          email: email.trim() || undefined,
          pageUrl: pageUrl.trim() || undefined,
          screenshotDataUrl: screenshot || undefined,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setError(data?.error || 'Failed to submit report.')
        return
      }
      setSubmitted(true)
    } catch {
      setError('Network error while sending report.')
    } finally {
      setSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <div className="w-full max-w-lg border-[1.5px] border-border bg-card p-8 text-center shadow-[var(--shadow-float)]">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-live" />
        <h1 className="mt-4 font-display text-2xl font-bold tracking-[-0.03em] text-foreground">
          Feedbacks sent to {projectName}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Thanks for helping the team reproduce and ship a fix faster.
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-6"
          onClick={() => {
            setSubmitted(false)
            setMessage('')
            setScreenshot(null)
          }}
        >
          Send another report
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-xl border-[1.5px] border-border bg-card p-6 shadow-[var(--shadow-float)] sm:p-8">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#9E2449] dark:text-[#F79BB2]">
        {projectName} · Capture Link
      </p>
      <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.03em] text-foreground">
        {label}
      </h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        No extension or account required. Share what happened and attach a screen capture in one click.
      </p>

      <div className="mt-5 grid grid-cols-3 gap-2">
        {(
          [
            ['bug', 'Bug', Bug],
            ['idea', 'Idea', Lightbulb],
            ['question', 'Question', CircleHelp],
          ] as const
        ).map(([id, text, Icon]) => {
          const active = type === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => setType(id)}
              className={`flex items-center justify-center gap-1.5 border py-2 text-xs font-semibold transition-colors ${
                active ? 'border-foreground bg-flamingo/20 text-foreground' : 'border-border text-muted-foreground hover:border-foreground/40'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {text}
            </button>
          )
        })}
      </div>

      <div className="mt-4 space-y-1.5">
        <label className="text-xs font-semibold text-foreground">What happened? *</label>
        <Textarea
          required
          minLength={3}
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe what you expected vs what actually happened..."
        />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">Email (optional)</label>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">Page URL (optional)</label>
          <Input type="url" value={pageUrl} onChange={(e) => setPageUrl(e.target.value)} placeholder="https://..." />
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void captureScreen()} disabled={capturing}>
            {capturing ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Camera className="mr-1.5 h-3.5 w-3.5" />}
            Capture screen
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            Upload image
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => onFilePick(e.target.files?.[0])}
          />
          {screenshot && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setScreenshot(null)} className="text-destructive">
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Remove
            </Button>
          )}
        </div>
        {screenshot && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={screenshot}
            alt="Captured screen preview"
            className="max-h-56 w-full border border-border object-contain bg-surface-raised"
          />
        )}
      </div>

      {error && <p role="alert" className="mt-4 text-xs font-medium text-destructive">{error}</p>}

      <Button type="submit" disabled={submitting || message.trim().length < 3} className="mt-6 w-full">
        {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Submit Feedbacks
      </Button>

      <p className="mt-4 text-center font-mono text-[10px] text-muted-foreground">
        Powered by feedbacks.dev · Zero-install capture link
      </p>
    </form>
  )
}
