'use client'

import * as React from 'react'
import {
  Bug,
  Camera,
  CheckCircle2,
  CircleHelp,
  ClipboardPaste,
  Lightbulb,
  Loader2,
  MonitorSmartphone,
  Smile,
  Trash2,
  Upload,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

type ReportType = 'bug' | 'idea' | 'question' | 'praise'

interface ClientEnvironmentSnapshot {
  viewport: { width: number; height: number }
  screen: { width: number; height: number; pixelRatio: number }
  locale: string
  timezone: string
  referrer?: string
}

interface ReportCaptureClientProps {
  token: string
  projectName: string
  label: string
  defaultType: ReportType
  remainingUses?: number | null
}

function downscaleImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read image file.'))
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Invalid image file.'))
        return
      }
      const rawDataUrl = reader.result
      const img = new window.Image()
      img.onerror = () => reject(new Error('Unsupported image format.'))
      img.onload = () => {
        const maxDim = 1920
        const scale = Math.min(1, maxDim / Math.max(1, img.width, img.height))
        if (scale === 1 && file.size <= 2_400_000) {
          resolve(rawDataUrl)
          return
        }
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(img.width * scale))
        canvas.height = Math.max(1, Math.round(img.height * scale))
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(rawDataUrl)
          return
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.86))
      }
      img.src = rawDataUrl
    }
    reader.readAsDataURL(file)
  })
}

export function ReportCaptureClient({
  token,
  projectName,
  label,
  defaultType,
  remainingUses = null,
}: ReportCaptureClientProps) {
  const [type, setType] = React.useState<ReportType>(
    defaultType === 'idea' || defaultType === 'question' || defaultType === 'praise'
      ? defaultType
      : 'bug',
  )
  const [message, setMessage] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [pageUrl, setPageUrl] = React.useState('')
  const [screenshot, setScreenshot] = React.useState<string | null>(null)
  const [canCaptureScreen, setCanCaptureScreen] = React.useState(false)
  const [dragging, setDragging] = React.useState(false)
  const [clientEnv, setClientEnv] = React.useState<ClientEnvironmentSnapshot | null>(null)
  const [capturing, setCapturing] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)
  const [submitted, setSubmitted] = React.useState(false)
  const [usesLeftAfterSubmit, setUsesLeftAfterSubmit] = React.useState<number | null>(remainingUses)
  const [error, setError] = React.useState('')
  const fileRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    setCanCaptureScreen(Boolean(navigator.mediaDevices?.getDisplayMedia))
    setClientEnv({
      viewport: { width: window.innerWidth, height: window.innerHeight },
      screen: {
        width: window.screen?.width || window.innerWidth,
        height: window.screen?.height || window.innerHeight,
        pixelRatio: window.devicePixelRatio || 1,
      },
      locale: navigator.language || 'en',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      ...(document.referrer ? { referrer: document.referrer.slice(0, 300) } : {}),
    })

    const params = new URLSearchParams(window.location.search)
    const prefillUrl = params.get('url')?.trim()
    const prefillEmail = params.get('email')?.trim()
    const prefillType = params.get('type')?.trim()
    if (prefillUrl) setPageUrl(prefillUrl.slice(0, 500))
    if (prefillEmail) setEmail(prefillEmail.slice(0, 200))
    if (prefillType === 'bug' || prefillType === 'idea' || prefillType === 'question' || prefillType === 'praise') {
      setType(prefillType)
    }
  }, [])

  const captureScreen = async () => {
    setError('')
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      setError('Screen capture is not supported in this browser. Upload or paste an image instead.')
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
      setError('Screen capture cancelled or denied. You can upload or paste a screenshot instead.')
    } finally {
      setCapturing(false)
    }
  }

  const acceptImageFile = async (file?: File | null) => {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please pick or paste a PNG, JPEG, or WebP image.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image must be under 10 MB.')
      return
    }
    try {
      const optimized = await downscaleImageFileToDataUrl(file)
      setScreenshot(optimized)
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process screenshot image.')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const handlePaste = (event: React.ClipboardEvent) => {
    const items = event.clipboardData?.items
    if (!items) return
    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile()
        if (file) {
          event.preventDefault()
          void acceptImageFile(file)
          return
        }
      }
    }
  }

  const submitReport = async () => {
    if (submitting || message.trim().length < 3) return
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
          clientContext: clientEnv || undefined,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setError(data?.error || 'Failed to submit report.')
        return
      }
      setUsesLeftAfterSubmit((prev) => (typeof prev === 'number' ? Math.max(0, prev - 1) : null))
      setSubmitted(true)
    } catch {
      setError('Network error while sending report.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void submitReport()
  }

  if (submitted) {
    const canSendAnother = usesLeftAfterSubmit === null || usesLeftAfterSubmit > 0
    return (
      <div className="w-full max-w-lg rounded-lg border-[1.5px] border-border bg-card p-8 text-center shadow-[var(--shadow-float)]">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-live" />
        <h1 className="mt-4 font-display text-2xl font-bold tracking-[-0.03em] text-foreground">
          Report sent to {projectName}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Thanks for helping the team reproduce and ship a fix faster.
        </p>
        {canSendAnother ? (
          <Button
            type="button"
            variant="outline"
            className="mt-6"
            onClick={() => {
              setSubmitted(false)
              setMessage('')
              setScreenshot(null)
              if (fileRef.current) fileRef.current.value = ''
            }}
          >
            Send another report
          </Button>
        ) : null}
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      onPaste={handlePaste}
      className="w-full max-w-xl rounded-lg border-[1.5px] border-border bg-card p-6 shadow-[var(--shadow-float)] sm:p-8"
    >
      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#9E2449] dark:text-[#F79BB2]">
        {projectName} · Capture Link
      </p>
      <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.03em] text-foreground">
        {label}
      </h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        No extension or account required. Describe what happened and capture, paste, or drop a screenshot.
      </p>

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Report category">
        {(
          [
            ['bug', 'Bug', Bug],
            ['idea', 'Idea', Lightbulb],
            ['question', 'Question', CircleHelp],
            ['praise', 'Praise', Smile],
          ] as const
        ).map(([id, text, Icon]) => {
          const active = type === id
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => setType(id)}
              className={`flex items-center justify-center gap-1.5 rounded-md border py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'border-foreground bg-flamingo/20 text-foreground'
                  : 'border-border text-muted-foreground hover:border-foreground/40'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {text}
            </button>
          )
        })}
      </div>

      <div className="mt-4 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="capture-message" className="text-xs font-semibold text-foreground">
            What happened? *
          </label>
          <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
            {message.length} / 2,000
          </span>
        </div>
        <Textarea
          id="capture-message"
          required
          minLength={3}
          maxLength={2000}
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault()
              void submitReport()
            }
          }}
          placeholder="Describe what you expected vs what actually happened (Cmd/Ctrl+V anywhere to paste a screenshot)..."
        />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="capture-email" className="text-xs font-semibold text-foreground">
            Email (optional)
          </label>
          <Input
            id="capture-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="capture-page-url" className="text-xs font-semibold text-foreground">
            Page URL (optional)
          </label>
          <Input
            id="capture-page-url"
            type="text"
            inputMode="url"
            value={pageUrl}
            onChange={(e) => setPageUrl(e.target.value)}
            placeholder="https://app.example.com/..."
          />
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          const dropped = e.dataTransfer?.files?.[0]
          if (dropped) void acceptImageFile(dropped)
        }}
        className={`mt-4 space-y-2.5 rounded-md border border-dashed p-3 transition-colors ${
          dragging ? 'border-lapis bg-lapis-soft/40' : 'border-border bg-surface-raised/30'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {canCaptureScreen && (
              <Button type="button" variant="outline" size="sm" onClick={() => void captureScreen()} disabled={capturing}>
                {capturing ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Camera className="mr-1.5 h-3.5 w-3.5" />}
                Capture screen
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload className="mr-1.5 h-3.5 w-3.5" />
              {canCaptureScreen ? 'Upload image' : 'Upload / take screenshot'}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => void acceptImageFile(e.target.files?.[0])}
            />
            {screenshot && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setScreenshot(null)
                  if (fileRef.current) fileRef.current.value = ''
                }}
                className="text-destructive"
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                Remove
              </Button>
            )}
          </div>
          {!screenshot && (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
              <ClipboardPaste className="h-3 w-3" />
              Drop or paste image
            </span>
          )}
        </div>
        {screenshot && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={screenshot}
            alt="Captured screen preview"
            className="max-h-56 w-full rounded border border-border bg-surface-raised object-contain"
          />
        )}
      </div>

      {clientEnv && (
        <p className="mt-3 flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] text-muted-foreground">
          <MonitorSmartphone className="h-3 w-3 shrink-0 text-lapis" />
          <span>
            Auto-attached context: {clientEnv.viewport.width}x{clientEnv.viewport.height} viewport · {clientEnv.locale} · {clientEnv.timezone}
          </span>
        </p>
      )}

      {error && <p role="alert" className="mt-4 text-xs font-medium text-destructive">{error}</p>}

      <Button type="submit" disabled={submitting || message.trim().length < 3} className="mt-5 w-full">
        {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Send report
      </Button>

      <p className="mt-4 text-center font-mono text-[10px] text-muted-foreground">
        Powered by{' '}
        <a
          href="https://www.feedbacks.dev?utm_source=capture_link&utm_medium=powered_by"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-foreground"
        >
          feedbacks.dev
        </a>{' '}
        · Zero-install capture link
      </p>
    </form>
  )
}
