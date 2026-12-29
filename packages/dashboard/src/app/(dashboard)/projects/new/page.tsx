'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Check, Loader2, ArrowLeft, ArrowRight, Globe, Smartphone, Layers, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { DEFAULT_PROJECT_ICON, PROJECT_ICONS } from '@/lib/project-icons'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { FieldError, FormErrorSummary } from '@/components/ui/field-error'
import { readErrorMessage, readFieldErrors, type FieldErrors } from '@/lib/form-errors'
import { getGuidedTutorial, withTutorialContext } from '@/lib/guided-tutorials'
import { FORM_TEMPLATES } from '@feedbacks/shared'

type TargetPlatform = 'web' | 'mobile' | 'both'

const QUICK_TEMPLATES = FORM_TEMPLATES.slice(0, 6)

export default function NewProjectPage() {
  const [name, setName] = React.useState('')
  const [domain, setDomain] = React.useState('')
  const [icon, setIcon] = React.useState<string>(DEFAULT_PROJECT_ICON)
  const [platform, setPlatform] = React.useState<TargetPlatform>('web')
  const [templateId, setTemplateId] = React.useState<string>('bug-flight-recorder')
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({})
  const [limitMessage, setLimitMessage] = React.useState('')
  const creationRequestId = React.useRef('')
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setLoading(true)
    setError('')
    setFieldErrors({})
    setLimitMessage('')
    if (!creationRequestId.current && typeof crypto.randomUUID === 'function') {
      creationRequestId.current = crypto.randomUUID()
    }

    try {
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: name.trim(),
          domain: domain.trim() || null,
          icon,
          templateId,
          createPrivateKey: false,
          creationRequestId: creationRequestId.current || undefined,
        }),
      })

      const payload = await response.json()
      if (!response.ok) {
        if (payload.code === 'project_limit_reached') {
          setLimitMessage(payload.error || 'Free plan includes 2 projects. Upgrade to Pro to create more.')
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
    <div className="mx-auto max-w-2xl">
      <Link
        href="/projects"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to projects
      </Link>

      <Card className="mt-6">
        <CardHeader>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-lapis">
            New project
          </p>
          <h1 className="mt-2 font-display text-2xl font-medium tracking-[-0.03em] sm:text-3xl">
            Name your app or website
          </h1>
          <p className="mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">
            One name is enough. Pick a platform &amp; starting form template, or let your AI agent customize it via MCP right after.
          </p>
        </CardHeader>

        <CardContent>
          <form data-tour="project-create-form" onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="name">App or website name</Label>
              <Input
                id="name"
                placeholder="For example: Acme"
                value={name}
                onChange={(e) => { setName(e.target.value); setFieldErrors((current) => ({ ...current, name: '' })) }}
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
              <Label>Where are you shipping?</Label>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {[
                  { id: 'web' as const, label: 'Web app / site', desc: '<20KB script, React, Next, Vue', icon: Globe },
                  { id: 'mobile' as const, label: 'Mobile (iOS / Android)', desc: 'Expo, Flutter, Swift, Kotlin', icon: Smartphone },
                  { id: 'both' as const, label: 'Web + Mobile', desc: 'Unified inbox & signals', icon: Layers },
                ].map(({ id, label, desc, icon: Icon }) => {
                  const selected = platform === id
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPlatform(id)}
                      aria-pressed={selected}
                      className={cn(
                        'group cursor-pointer border p-3.5 text-left transition-all active:scale-[0.99]',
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
                          {selected ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
                        </span>
                      </div>
                      <p className="mt-2.5 text-xs font-semibold text-foreground">{label}</p>
                      <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{desc}</p>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Starting Form Template (collapsed by default so Create stays above the fold) */}
            <details className="overflow-hidden border border-border bg-surface-raised px-4">
              <summary className="flex cursor-pointer items-center justify-between gap-2 py-3 text-sm font-medium text-foreground">
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-lapis" />
                  Starting form template
                </span>
                <span className="font-mono text-[11px] font-normal text-muted-foreground">
                  {QUICK_TEMPLATES.find((t) => t.id === templateId)?.name || 'Bug & Flight Recorder'} · Change
                </span>
              </summary>
              <div className="space-y-2.5 border-t border-border py-4">
                <p className="text-xs text-muted-foreground">
                  You can switch across all 12 templates or customize every field remotely anytime.
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {QUICK_TEMPLATES.map((template) => {
                    const selected = templateId === template.id
                    return (
                      <button
                        key={template.id}
                        type="button"
                        onClick={() => setTemplateId(template.id)}
                        aria-pressed={selected}
                        className={cn(
                          'group cursor-pointer border p-3 text-left transition-all active:scale-[0.99]',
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
                              selected ? 'border-lapis bg-lapis text-white' : 'border-muted-foreground/45 bg-background group-hover:border-lapis/70',
                            )}
                          >
                            {selected ? <Check className="h-2.5 w-2.5" /> : null}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-4 text-muted-foreground">
                          {template.tagline}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>
            </details>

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
            {limitMessage && (
              <div className="border border-primary/30 bg-primary/[0.04] p-4">
                <p className="text-sm font-medium text-foreground">Free plan project limit reached</p>
                <p className="mt-1 text-sm text-muted-foreground">{limitMessage}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href="/billing">
                    <Button type="button" variant="outline" size="sm">Open Billing</Button>
                  </Link>
                  <Link href="/projects">
                    <Button type="button" variant="ghost" size="sm">Back to projects</Button>
                  </Link>
                </div>
              </div>
            )}

            <Button data-tour="project-create-submit" type="submit" size="lg" className="h-12 w-full gap-2" disabled={loading || !name.trim()}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {platform === 'mobile'
                ? 'Create project and get Mobile SDKs'
                : platform === 'both'
                  ? 'Create project and get Web + Mobile SDKs'
                  : 'Create project and get the snippet'}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </Button>
            <p className="text-center text-xs leading-5 text-muted-foreground">
              Next: paste into your app or hand the 1-click prompt to Claude Code / Cursor / Antigravity.
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
