'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { ModalPortal } from '@/components/ui/modal-portal'
import { useDialogFocusTrap } from '@/hooks/use-dialog-focus-trap'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Check,
  Loader2,
  ArrowLeft,
  ArrowRight,
  Globe,
  Smartphone,
  Layers,
  Sparkles,
  CircleHelp,
  Moon,
  Sun,
  TriangleAlert,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { DEFAULT_PROJECT_ICON, PROJECT_ICONS } from '@/lib/project-icons'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { FieldError, FormErrorSummary } from '@/components/ui/field-error'
import { readErrorMessage, readFieldErrors, type FieldErrors } from '@/lib/form-errors'
import { getGuidedTutorial, withTutorialContext } from '@/lib/guided-tutorials'
import { openContextSidebarPanel } from '@/lib/console-context-bridge'
import { DEFAULT_FORM_TEMPLATE, FORM_TEMPLATES } from '@feedbacks/shared'
import { WidgetFormPreview, type PreviewBackdrop } from '../[id]/widget-form-preview'

type TargetPlatform = 'web' | 'mobile' | 'both'

const STARTING_TEMPLATES = [DEFAULT_FORM_TEMPLATE, ...FORM_TEMPLATES.slice(0, 5)]

type PlanCapabilitySnapshot = {
  planLabel: string
  projectCount: number
  projectLimit: number | null
}

export default function NewProjectPage() {
  const [name, setName] = React.useState('')
  const [domain, setDomain] = React.useState('')
  const [icon, setIcon] = React.useState<string>(DEFAULT_PROJECT_ICON)
  const [platform, setPlatform] = React.useState<TargetPlatform>('web')
  const [templateId, setTemplateId] = React.useState<string>('default')
  const [previewBackdrop, setPreviewBackdrop] = React.useState<PreviewBackdrop>('light')
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({})
  const [limitMessage, setLimitMessage] = React.useState('')
  const [limitDialogOpen, setLimitDialogOpen] = React.useState(false)
  const [planSnapshot, setPlanSnapshot] = React.useState<PlanCapabilitySnapshot | null>(null)
  const limitDialogRef = React.useRef<HTMLDivElement>(null)
  const creationRequestId = React.useRef('')
  const router = useRouter()

  useDialogFocusTrap({
    open: limitDialogOpen,
    containerRef: limitDialogRef,
    onClose: () => setLimitDialogOpen(false),
    lockBodyScroll: true,
  })

  React.useEffect(() => {
    let cancelled = false
    void fetch('/api/account/capabilities', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { planLabel?: string; projectCount?: number; projectLimit?: number | null } | null) => {
        if (cancelled || !data) return
        setPlanSnapshot({
          planLabel: data.planLabel || 'Free',
          projectCount: typeof data.projectCount === 'number' ? data.projectCount : 0,
          projectLimit: typeof data.projectLimit === 'number' ? data.projectLimit : null,
        })
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  const isAtProjectLimit = Boolean(
    planSnapshot && planSnapshot.projectLimit !== null && planSnapshot.projectCount >= planSnapshot.projectLimit,
  )

  const selectedTemplate = STARTING_TEMPLATES.find((t) => t.id === templateId) || DEFAULT_FORM_TEMPLATE
  const previewConfig = React.useMemo(
    () => ({
      ...selectedTemplate.config,
      embedMode: 'modal' as const,
      position: 'bottom-right' as const,
      formTitle: name.trim()
        ? `${selectedTemplate.config.formTitle.replace(/[?.!]$/, '')} · ${name.trim()}`
        : selectedTemplate.config.formTitle,
    }),
    [name, selectedTemplate],
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setFieldErrors({})

    if (!name.trim()) {
      setFieldErrors({ name: 'Enter your app or website name first.' })
      setError('Give your project a name to continue.')
      window.requestAnimationFrame(() => document.getElementById('name')?.focus())
      return
    }

    if (isAtProjectLimit) {
      const msg = `${planSnapshot?.planLabel || 'Free'} plan includes ${planSnapshot?.projectLimit} projects. Upgrade to Pro to create more.`
      setLimitMessage(msg)
      setLimitDialogOpen(true)
      return
    }

    setLoading(true)
    setLimitMessage('')
    if (!creationRequestId.current && typeof crypto.randomUUID === 'function') {
      creationRequestId.current = crypto.randomUUID()
    }

    try {
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          domain: domain.trim() || null,
          icon,
          templateId,
          createPrivateKey: false,
          creationRequestId: creationRequestId.current || undefined,
        }),
      })

      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        if (payload.code === 'project_limit_reached') {
          const msg = payload.error || 'Free plan includes 2 projects. Upgrade to Pro to create more.'
          setLimitMessage(msg)
          setLimitDialogOpen(true)
          return
        }
        setFieldErrors(readFieldErrors(payload))
        setError(readErrorMessage(payload, 'The project could not be created. Check your connection and try again.'))
        return
      }

      if (payload.marketing_event_id) {
        window.dispatchEvent(new CustomEvent('feedbacks:marketing-conversion', {
          detail: { eventName: 'ProjectCreated', eventId: payload.marketing_event_id },
        }))
      }

      window.dispatchEvent(new CustomEvent('feedbacks:project-created', {
        detail: { project: { id: payload.id, name: name.trim(), settings: { icon } } },
      }))
      window.dispatchEvent(new CustomEvent('feedbacks:project-selected', {
        detail: { projectId: payload.id, name: name.trim() },
      }))
      const currentSearch = new URLSearchParams(window.location.search)
      const guidedTutorial = getGuidedTutorial(currentSearch.get('guidedTour'))
      const requestedStep = Number.parseInt(currentSearch.get('tourStep') || '', 10)
      const goal = currentSearch.get('goal')
      const installQuery =
        platform === 'mobile'
          ? '?created=1&platform=mobile'
          : platform === 'both'
            ? '?created=1&platform=both'
            : '?created=1'
      const destination = guidedTutorial
        ? withTutorialContext(
            `/projects/${payload.id}/feedback-form`,
            guidedTutorial.id,
            Number.isInteger(requestedStep) ? requestedStep : 0,
          )
        : goal === 'updates'
          ? `/projects/${payload.id}/release-notes?created=1`
          : `/projects/${payload.id}/install${installQuery}`
      router.push(destination)
      router.refresh()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The project could not be created. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        href="/projects"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to projects
      </Link>

      {isAtProjectLimit ? (
        <div
          role="alert"
          className="mt-4 flex flex-col gap-3 border border-amber-500/45 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="text-xs leading-5">
              <p className="font-semibold text-foreground">
                Project limit reached ({planSnapshot?.projectCount} / {planSnapshot?.projectLimit})
              </p>
              <p className="text-muted-foreground">
                Upgrade to Pro to create more projects or delete an unused one in Projects.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button asChild size="sm">
              <Link href="/billing?intent=pro">Upgrade to Pro</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/projects">Manage projects</Link>
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_390px]">
        {/* LEFT COLUMN: Form */}
        <Card>
          <CardHeader>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-lapis">
              New project
            </p>
            <h1 className="mt-2 font-display text-2xl font-medium tracking-[-0.03em] sm:text-3xl">
              Name your app or website
            </h1>
            <p className="mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">
              One name is enough. Pick a platform and starting template on the left while previewing your live widget on the right.
            </p>
          </CardHeader>

          <CardContent>
            <form data-tour="project-create-form" onSubmit={handleSubmit} className="space-y-6" noValidate>
              <div className="space-y-2">
                <Label htmlFor="name">App or website name</Label>
                <Input
                  id="name"
                  placeholder="For example: Acme"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    setFieldErrors((current) => ({ ...current, name: '' }))
                    if (error) setError('')
                  }}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? 'project-name-error' : 'project-name-help'}
                  required
                  autoFocus
                  maxLength={80}
                  className="h-12 text-base"
                />
                <p id="project-name-help" className="text-xs text-muted-foreground">
                  Use the name your users know. You can change it later.
                </p>
                <FieldError id="project-name-error">{fieldErrors.name}</FieldError>
              </div>

              {/* Target Platform Picker */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label>Where are you shipping?</Label>
                  <button
                    type="button"
                    onClick={() => openContextSidebarPanel('platform-guide')}
                    className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-lapis hover:underline"
                  >
                    <CircleHelp className="h-3.5 w-3.5" />
                    How are these different?
                  </button>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {[
                    { id: 'web' as const, label: 'Web app / site', desc: 'Script, React, Next, Vue', icon: Globe },
                    { id: 'mobile' as const, label: 'Mobile app', desc: 'Expo, Flutter, Swift, Kotlin', icon: Smartphone },
                    { id: 'both' as const, label: 'Web + Mobile', desc: 'Both share one inbox', icon: Layers },
                  ].map(({ id, label, desc, icon: Icon }) => {
                    const selected = platform === id
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPlatform(id)}
                        aria-pressed={selected}
                        className={cn(
                          'group cursor-pointer border p-3.5 text-left transition-[background-color,border-color,color,box-shadow,transform] active:scale-[0.99]',
                          selected
                            ? 'border-lapis bg-lapis-soft/65 text-foreground ring-1 ring-lapis/25'
                            : 'border-border bg-background text-muted-foreground hover:border-lapis/55 hover:bg-lapis-soft/25 hover:text-foreground',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Icon className={cn('h-4 w-4', selected ? 'text-lapis' : 'text-muted-foreground group-hover:text-lapis')} />
                          <span
                            aria-hidden="true"
                            className={cn(
                              'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors',
                              selected ? 'border-lapis bg-lapis' : 'border-muted-foreground/45 bg-background group-hover:border-lapis/70',
                            )}
                          >
                            {selected ? <span className="h-1.5 w-1.5 rounded-full bg-[#FAF9F5]" /> : null}
                          </span>
                        </div>
                        <p className="mt-2.5 text-xs font-semibold text-foreground">{label}</p>
                        <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{desc}</p>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Visible Starting Form Templates (Default + Quick Picks) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-lapis" />
                    Starting form template
                  </Label>
                  <button
                    type="button"
                    onClick={() => setTemplateId('default')}
                    className="font-mono text-[11px] text-lapis hover:underline"
                  >
                    Reset to default
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {STARTING_TEMPLATES.map((template) => {
                    const selected = templateId === template.id
                    return (
                      <button
                        key={template.id}
                        type="button"
                        onClick={() => setTemplateId(template.id)}
                        aria-pressed={selected}
                        className={cn(
                          'group cursor-pointer border p-3 text-left transition-[background-color,border-color,color,box-shadow,transform] active:scale-[0.99]',
                          selected
                            ? 'border-lapis bg-lapis-soft/65 ring-1 ring-lapis/25'
                            : 'border-border bg-background hover:border-lapis/55 hover:bg-lapis-soft/25',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 border border-foreground/20"
                              style={{ backgroundColor: template.config.primaryColor }}
                            />
                            <span className="truncate text-xs font-semibold text-foreground">{template.name}</span>
                          </div>
                          <span
                            aria-hidden="true"
                            className={cn(
                              'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors',
                              selected ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/45 bg-background group-hover:border-lapis/70',
                            )}
                          >
                            {selected ? <Check className="h-2.5 w-2.5" /> : null}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-muted-foreground">
                          {template.tagline}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>

              <details className="overflow-hidden border border-border bg-surface-raised px-4">
                <summary className="cursor-pointer py-3 text-sm font-medium text-muted-foreground hover:text-foreground">
                  Add project details <span className="font-normal">· optional</span>
                </summary>
                <div className="space-y-5 border-t border-border py-4">
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium">Project icon</legend>
                    <div className="grid grid-cols-6 gap-2 sm:grid-cols-12">
                      {PROJECT_ICONS.map((option) => {
                        const selected = icon === option.emoji
                        return (
                          <button
                            key={option.emoji}
                            type="button"
                            onClick={() => { setIcon(option.emoji); setFieldErrors((current) => ({ ...current, icon: '' })) }}
                            className={cn(
                              'relative flex h-10 items-center justify-center border text-lg transition-colors',
                              'hover:border-primary/40 hover:bg-primary/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                              selected && 'border-primary/50 bg-primary/[0.09]',
                            )}
                            aria-label={`${option.label} icon`}
                            aria-pressed={selected}
                            title={option.label}
                          >
                            <span aria-hidden="true">{option.emoji}</span>
                            {selected && (
                              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center bg-primary text-primary-foreground">
                                <Check className="h-2.5 w-2.5" />
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                    <p className="text-xs text-muted-foreground">This makes projects easier to spot in the menu.</p>
                    <FieldError id="project-icon-error">{fieldErrors.icon}</FieldError>
                  </fieldset>
                  <div className="space-y-2">
                    <Label htmlFor="domain">Domain (optional)</Label>
                    <Input
                      id="domain"
                      placeholder="myapp.com"
                      value={domain}
                      onChange={(e) => { setDomain(e.target.value); setFieldErrors((current) => ({ ...current, domain: '' })) }}
                      aria-invalid={Boolean(fieldErrors.domain)}
                      aria-describedby={fieldErrors.domain ? 'project-domain-error' : 'project-domain-help'}
                    />
                    <p id="project-domain-help" className="text-xs text-muted-foreground">
                      You do not need this to set up the feedback form.
                    </p>
                    <FieldError id="project-domain-error">{fieldErrors.domain}</FieldError>
                  </div>
                </div>
              </details>

              <FormErrorSummary>{error}</FormErrorSummary>

              <Button
                data-tour="project-create-submit"
                type="submit"
                size="lg"
                className="h-12 w-full gap-2"
                disabled={loading}
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isAtProjectLimit
                  ? 'Upgrade plan to create project'
                  : platform === 'mobile'
                    ? 'Create project and get Mobile SDKs'
                    : platform === 'both'
                      ? 'Create project and get Web + Mobile SDKs'
                      : 'Create project and get the snippet'}
                {!loading && <ArrowRight className="h-4 w-4" />}
              </Button>
              <p className="text-center text-xs leading-5 text-muted-foreground">
                Next: paste into your app or hand the 1-click prompt to Claude Code, ChatGPT, Antigravity, or Cursor.
              </p>
            </form>
          </CardContent>
        </Card>

        {/* RIGHT COLUMN: Live Interactive Widget Preview */}
        <Card className="lg:sticky lg:top-14">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-raised/60 px-4 py-2.5">
            <div className="min-w-0">
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-foreground">
                Live preview
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {selectedTemplate.name}
              </p>
            </div>
            <div className="segmented-track" role="group" aria-label="Preview host backdrop">
              <button
                type="button"
                aria-pressed={previewBackdrop === 'light'}
                onClick={() => setPreviewBackdrop('light')}
                aria-label="Light host backdrop"
                title="Light host backdrop"
                className="segmented-item h-7 w-7"
              >
                <Sun className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-pressed={previewBackdrop === 'dark'}
                onClick={() => setPreviewBackdrop('dark')}
                aria-label="Dark host backdrop"
                title="Dark host backdrop"
                className="segmented-item h-7 w-7"
              >
                <Moon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <CardContent className="p-4">
            <WidgetFormPreview
              config={previewConfig}
              showPoweredBy
              backdrop={previewBackdrop}
            />
            <p className="mt-3 text-center text-[11px] text-muted-foreground">
              You can customize every color, icon, field, and rule anytime after creating the project.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Plan Limit Dialog */}
      {limitDialogOpen ? (
        <ModalPortal>
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="plan-limit-dialog-title"
          onClick={() => setLimitDialogOpen(false)}
        >
          <div
            ref={limitDialogRef}
            tabIndex={-1}
            className="relative w-full max-w-md border border-border bg-card p-6 shadow-[var(--shadow-float)] focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLimitDialogOpen(false)}
              aria-label="Close plan limit dialog"
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center text-muted-foreground hover:bg-surface-raised hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex h-10 w-10 items-center justify-center border border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <TriangleAlert className="h-5 w-5" />
            </div>
            <h2 id="plan-limit-dialog-title" className="mt-4 font-display text-xl font-semibold text-foreground">
              Project limit reached
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {limitMessage || 'Your current plan has reached its project allowance. Upgrade to Pro to create more projects or delete an unused project.'}
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Button asChild className="flex-1">
                <Link href="/billing?intent=pro">Upgrade to Pro ($19/mo)</Link>
              </Button>
              <Button asChild variant="outline" className="flex-1">
                <Link href="/projects">Manage projects</Link>
              </Button>
            </div>
          </div>
        </div>
        </ModalPortal>
      ) : null}
    </div>
  )
}
