'use client'

import * as React from 'react'
import {
  FEEDBACKS_CONFIG_UPDATE_EVENT,
  FORM_TEMPLATE_CATEGORIES,
  FORM_TEMPLATES,
  WIDGET_BUTTON_STYLES,
  WIDGET_HEADER_ART_OPTIONS,
  WIDGET_STYLE_PRESETS,
  buildRuntimeWidgetConfig,
  buildWidgetEditorConfig,
  getDefaultWidgetTarget,
  getWidgetModeLabel,
  type EmbedMode,
  type FormTemplateCategory,
  type FormTemplateDefinition,
  type WidgetButtonStyle,
  type WidgetCustomField,
  type WidgetCustomFieldType,
  type WidgetHeaderArt,
  type WidgetStylePreset,
} from '@feedbacks/shared'
import Link from 'next/link'
import type { Project, WidgetConfig } from '@/lib/types'
import { publicEnv } from '@/lib/public-env'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Loader2, MousePointerClick, PanelTop, Plus, Send, ShieldCheck, Sparkles, Trash2 } from 'lucide-react'
import { toast } from '@/hooks/use-toast'
import { WidgetFormPreview } from './widget-form-preview'
import { PageHeader } from '@/components/ui/workspace-shell'
import { mutationVersionHeaders } from '@/lib/optimistic-concurrency'
import { FieldError, FormErrorSummary } from '@/components/ui/field-error'
import { readErrorMessage, readFieldErrors, type FieldErrors } from '@/lib/form-errors'
import { CopyButton } from '@/components/copy-button'
import {
  publishConsoleFormSelection,
  subscribeApplyFormTemplate,
} from '@/lib/console-context-bridge'

interface CustomizeTabProps {
  project: Project
  projectKey: string
  canRemoveBranding?: boolean
}

const TRACKED_WIDGET_FIELDS: Array<[keyof WidgetConfig, string]> = [
  ['embedMode', 'Embed mode'],
  ['target', 'Placement target'],
  ['primaryColor', 'Primary color'],
  ['buttonText', 'Button text'],
  ['buttonStyle', 'Button style'],
  ['position', 'Launcher position'],
  ['formTitle', 'Form title'],
  ['messagePlaceholder', 'Message placeholder'],
  ['enableRating', 'Rating stars'],
  ['enableType', 'Feedback type picker'],
  ['enableScreenshot', 'Screenshot capture'],
  ['requireEmail', 'Require email'],
  ['requireCaptcha', 'Human verification'],
  ['captchaProvider', 'Captcha provider'],
  ['templateId', 'Form template'],
  ['stylePreset', 'Visual style preset'],
  ['headerArt', 'Header artwork'],
  ['headerArtUrl', 'Custom header image'],
  ['customFields', 'Custom fields'],
]

const HEX_COLOR_RE = /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i

function triggerMarkupForSelector(selector: string): string {
  const trimmed = selector.trim()
  const id = trimmed.match(/^#([a-zA-Z][\w:-]*)$/)?.[1]
  if (id) return `<button id="${id}" type="button">Send feedback</button>`
  const className = trimmed.match(/^\.([a-zA-Z][\w-]*)$/)?.[1]
  if (className) return `<button class="${className}" type="button">Send feedback</button>`
  const attribute = trimmed.match(/^\[([a-zA-Z][\w-]*)\]$/)?.[1]
  if (attribute) return `<button ${attribute} type="button">Send feedback</button>`
  return `<!-- Make an existing button match this selector: ${trimmed || '#feedback-button'} -->`
}

export function CustomizeTab({
  project,
  projectKey,
  canRemoveBranding = false,
}: CustomizeTabProps) {
  const appOrigin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
  const previewProjectKey = projectKey
  const [templateCategory, setTemplateCategory] = React.useState<'All' | FormTemplateCategory>('All')
  const [saving, setSaving] = React.useState(false)
  const [saveError, setSaveError] = React.useState('')
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({})
  const [draftRestored, setDraftRestored] = React.useState(false)
  const [draftHydrated, setDraftHydrated] = React.useState(false)
  const [conflictingProject, setConflictingProject] = React.useState<Project | null>(null)
  const storageKey = React.useMemo(() => `feedbacks-widget-draft:${project.id}`, [project.id])
  const serverSavedConfig = React.useMemo(
    () => buildWidgetEditorConfig(previewProjectKey, project.settings?.widget_config || {}, { appOrigin }),
    [appOrigin, previewProjectKey, project.settings?.widget_config],
  )
  const [savedConfig, setSavedConfig] = React.useState<WidgetConfig>(serverSavedConfig)
  const [config, setConfig] = React.useState<WidgetConfig>(serverSavedConfig)
  const [projectVersion, setProjectVersion] = React.useState(project.updated_at)

  const notifyInstalledWidget = React.useCallback((nextConfig: WidgetConfig) => {
    window.dispatchEvent(new CustomEvent(FEEDBACKS_CONFIG_UPDATE_EVENT, {
      detail: { projectKey: previewProjectKey, config: nextConfig },
    }))
  }, [previewProjectKey])

  React.useEffect(() => {
    setSavedConfig(serverSavedConfig)
  }, [serverSavedConfig])

  React.useEffect(() => {
    setProjectVersion(project.updated_at)
  }, [project.id, project.updated_at])

  const fingerprintConfig = React.useCallback(
    (nextConfig: WidgetConfig) => {
      const runtimeConfig = buildRuntimeWidgetConfig(previewProjectKey, nextConfig, {
        appOrigin,
      })
      return JSON.stringify(
        Object.fromEntries(
          Object.entries(runtimeConfig).filter(
            ([key]) => key !== 'feedbackEnabled' && key !== 'enableUpdates',
          ),
        ),
      )
    },
    [appOrigin, previewProjectKey],
  )

  const editorConfigFromProject = React.useCallback(
    (nextProject: Project) =>
      buildWidgetEditorConfig(
        previewProjectKey,
        nextProject.settings?.widget_config || {},
        { appOrigin },
      ),
    [appOrigin, previewProjectKey],
  )

  const loadLatestProject = React.useCallback(async () => {
    const response = await fetch(`/api/projects/${project.id}`, {
      cache: 'no-store',
    })
    const payload = await response.json().catch(() => null)
    if (!response.ok || !payload?.updated_at) {
      throw new Error(readErrorMessage(payload, 'The latest saved feedback form could not be loaded.'))
    }
    return payload as Project
  }, [project.id])

  React.useEffect(() => {
    let cancelled = false

    void loadLatestProject()
      .then((latestProject) => {
        if (cancelled) return
        setProjectVersion(latestProject.updated_at)
        setSavedConfig(editorConfigFromProject(latestProject))
      })
      .catch(() => undefined)

    return () => {
      cancelled = true
    }
  }, [editorConfigFromProject, loadLatestProject])

  React.useEffect(() => {
    setDraftHydrated(false)
    setConfig(savedConfig)
    setDraftRestored(false)

    if (typeof window === 'undefined') {
      setDraftHydrated(true)
      return
    }

    const raw = window.sessionStorage.getItem(storageKey)
    if (!raw) {
      setDraftHydrated(true)
      return
    }

    try {
      const parsed = buildWidgetEditorConfig(previewProjectKey, JSON.parse(raw) as WidgetConfig, { appOrigin })
      if (fingerprintConfig(parsed) !== fingerprintConfig(savedConfig)) {
        setConfig(parsed)
        setDraftRestored(true)
      } else {
        window.sessionStorage.removeItem(storageKey)
      }
    } catch {
      window.sessionStorage.removeItem(storageKey)
    } finally {
      setDraftHydrated(true)
    }
  }, [appOrigin, fingerprintConfig, previewProjectKey, savedConfig, storageKey])

  const savedFingerprint = React.useMemo(
    () => fingerprintConfig(savedConfig),
    [fingerprintConfig, savedConfig],
  )
  const draftFingerprint = React.useMemo(
    () => fingerprintConfig(config),
    [config, fingerprintConfig],
  )
  const hasUnsavedChanges = savedFingerprint !== draftFingerprint
  const runtimePreviewConfig = React.useMemo(
    () => buildRuntimeWidgetConfig(previewProjectKey, config, { appOrigin }),
    [appOrigin, config, previewProjectKey],
  )
  const savedRuntimeConfig = React.useMemo(
    () => buildRuntimeWidgetConfig(previewProjectKey, savedConfig, { appOrigin }),
    [appOrigin, previewProjectKey, savedConfig],
  )
  const savedModeLabel = React.useMemo(
    () => getWidgetModeLabel(savedRuntimeConfig),
    [savedRuntimeConfig],
  )
  const draftModeLabel = React.useMemo(
    () => getWidgetModeLabel(runtimePreviewConfig),
    [runtimePreviewConfig],
  )
  const changedFields = React.useMemo(
    () =>
      TRACKED_WIDGET_FIELDS
        .filter(([key]) => savedConfig[key] !== config[key])
        .map(([, label]) => label),
    [config, savedConfig],
  )
  const changedFieldsSummary = changedFields.length === 0
    ? 'No local draft changes.'
    : changedFields.length <= 4
      ? changedFields.join(', ')
      : `${changedFields.slice(0, 4).join(', ')} +${changedFields.length - 4} more`

  React.useEffect(() => {
    if (typeof window === 'undefined' || !draftHydrated) return

    if (hasUnsavedChanges) {
      window.sessionStorage.setItem(storageKey, JSON.stringify(config))
    } else {
      window.sessionStorage.removeItem(storageKey)
    }
  }, [config, draftHydrated, hasUnsavedChanges, storageKey])

  React.useEffect(() => {
    if (typeof window === 'undefined') return

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!hasUnsavedChanges) return
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [hasUnsavedChanges])

  const updateConfig = (key: keyof WidgetConfig, value: unknown) => {
    setConfig((prev) => ({ ...prev, [key]: value }))
    setFieldErrors((current) => ({ ...current, [key]: '' }))
    setSaveError('')
  }

  const applyFormTemplate = React.useCallback((template: FormTemplateDefinition) => {
    setConfig((prev) => ({
      ...prev,
      ...template.config,
      embedMode: prev.embedMode || 'modal',
      target: prev.target,
      position: prev.position || 'bottom-right',
    }))
    setSaveError('')
    toast({
      title: `Applied "${template.name}" template`,
      description: 'Preview on the right, then click Save changes to publish remotely.',
    })
  }, [])

  React.useEffect(() => {
    publishConsoleFormSelection({
      projectId: project.id,
      projectName: project.name,
      templateId: config.templateId || null,
      stylePreset: config.stylePreset || 'sharp',
      headerArt: config.headerArt || 'none',
      customFields: config.customFields || [],
    })
  }, [config.customFields, config.headerArt, config.stylePreset, config.templateId, project.id, project.name])

  React.useEffect(() => () => publishConsoleFormSelection(null), [])

  React.useEffect(() => {
    return subscribeApplyFormTemplate((templateId) => {
      const template = FORM_TEMPLATES.find((item) => item.id === templateId)
      if (template) applyFormTemplate(template)
    })
  }, [applyFormTemplate])

  const addCustomField = () => {
    const existing = config.customFields || []
    if (existing.length >= 3) return
    const next: WidgetCustomField = {
      id: `field_${existing.length + 1}`,
      label: 'Feature area',
      type: 'text',
      placeholder: 'e.g. Checkout, Dashboard',
      required: false,
    }
    updateConfig('customFields', [...existing, next])
  }

  const updateCustomField = (index: number, patch: Partial<WidgetCustomField>) => {
    const existing = [...(config.customFields || [])]
    const current = existing[index]
    if (!current) return
    existing[index] = { ...current, ...patch }
    updateConfig('customFields', existing)
  }

  const removeCustomField = (index: number) => {
    const existing = [...(config.customFields || [])]
    existing.splice(index, 1)
    updateConfig('customFields', existing.length > 0 ? existing : undefined)
  }

  const selectEmbedMode = (mode: EmbedMode) => {
    setConfig((current) => {
      const currentMode = current.embedMode || 'modal'
      if (currentMode === mode) return current
      return {
        ...current,
        embedMode: mode,
        target: mode === 'modal' ? undefined : getDefaultWidgetTarget(mode, previewProjectKey),
      }
    })
    setFieldErrors((current) => ({ ...current, embedMode: '', target: '' }))
    setSaveError('')
  }

  const handleReset = () => {
    setConfig(savedConfig)
    setDraftRestored(false)
    setConflictingProject(null)
    setSaveError('')
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(storageKey)
    }
  }

  const reloadSavedSettings = async () => {
    setSaving(true)
    try {
      const latestProject = await loadLatestProject()
      const latestConfig = editorConfigFromProject(latestProject)
      setProjectVersion(latestProject.updated_at)
      setSavedConfig(latestConfig)
      setConfig(latestConfig)
      setConflictingProject(null)
      setSaveError('')
      setDraftRestored(false)
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(storageKey)
      }
      toast({ title: 'Latest saved feedback form loaded' })
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'The latest saved feedback form could not be loaded.')
    } finally {
      setSaving(false)
    }
  }

  const handleSave = async () => {
    setSaveError('')
    setFieldErrors({})
    const primaryColor = config.primaryColor?.trim() || ''
    if (!HEX_COLOR_RE.test(primaryColor)) {
      setFieldErrors({ primaryColor: 'Enter a hex color such as #6366f1.' })
      setSaveError('Review the highlighted feedback form field.')
      window.requestAnimationFrame(() => document.getElementById('primary-color-hex')?.focus())
      return
    }
    setSaving(true)
    try {
      let expectedVersion = projectVersion
      let payload: Project | null = null

      for (let attempt = 0; attempt < 2; attempt += 1) {
        const response = await fetch(`/api/projects/${project.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...mutationVersionHeaders(expectedVersion),
          },
          body: JSON.stringify({
            settings: { widget_config: config },
          }),
        })
        const data = await response.json().catch(() => null)

        if (response.ok) {
          payload = data as Project
          break
        }

        if (response.status === 409 && data?.code === 'EDIT_CONFLICT') {
          const latestProject = await loadLatestProject()
          const latestConfig = editorConfigFromProject(latestProject)
          const latestFingerprint = fingerprintConfig(latestConfig)

          if (latestFingerprint === draftFingerprint) {
            setProjectVersion(latestProject.updated_at)
            setSavedConfig(latestConfig)
            setConfig(latestConfig)
            setConflictingProject(null)
            setDraftRestored(false)
            if (typeof window !== 'undefined') {
              window.sessionStorage.removeItem(storageKey)
              notifyInstalledWidget(latestConfig)
            }
            toast({
              title: 'Feedback form already saved',
              description: 'The saved version already matches this draft.',
            })
            return
          }

          if (attempt === 0 && latestFingerprint === savedFingerprint) {
            expectedVersion = latestProject.updated_at
            setProjectVersion(latestProject.updated_at)
            setSavedConfig(latestConfig)
            continue
          }

          setConflictingProject(latestProject)
          setSaveError('The saved feedback form changed while this draft was open. Reload the saved settings, review them, then make your changes again.')
          return
        }

        setFieldErrors(readFieldErrors(data))
        throw new Error(readErrorMessage(data, 'Failed to save widget settings'))
      }

      if (!payload) throw new Error('Failed to save widget settings')
      setProjectVersion(payload.updated_at)
      const nextSavedConfig = buildWidgetEditorConfig(previewProjectKey, payload.settings?.widget_config || {}, { appOrigin })
      setSavedConfig(nextSavedConfig)
      setConfig(nextSavedConfig)
      setConflictingProject(null)

      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(storageKey)
        notifyInstalledWidget(nextSavedConfig)
      }
      setDraftRestored(false)
      toast({
        title: 'Feedback form updated',
        description: nextSavedConfig.embedMode === 'trigger'
          ? `The shared embed stays unchanged. Make sure your button matches ${nextSavedConfig.target}.`
          : nextSavedConfig.embedMode === 'inline'
            ? 'The installed host now renders the inline form remotely. Move only the host element if you want the form somewhere else.'
            : 'Installed embeds will use this floating-button configuration remotely. No code change is required.',
      })
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Feedback form settings could not be saved. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  const embedMode = config.embedMode || 'modal'
  const isFloatingButton = embedMode === 'modal'
  const isInlineForm = embedMode === 'inline'
  const inlineHostMarkup = `<div data-feedbacks-host="${previewProjectKey}"></div>`
  const triggerSelector = runtimePreviewConfig.target || getDefaultWidgetTarget('trigger', previewProjectKey) || '#feedback-button'
  const triggerMarkup = triggerMarkupForSelector(triggerSelector)

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={project.name}
        title="Form & Templates"
        description={hasUnsavedChanges
          ? 'Preview your draft on the right, then save once to update every installed embed remotely.'
          : 'Pick a curated template, add custom fields or header artwork, or let your AI agent customize it via MCP.'}
        meta={
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant={hasUnsavedChanges ? 'default' : 'secondary'}>{hasUnsavedChanges ? 'Unsaved draft' : 'Saved'}</Badge>
            <span>Placement: {draftModeLabel}</span>
            {savedModeLabel !== draftModeLabel && <span>(Live: {savedModeLabel})</span>}
            {draftRestored && hasUnsavedChanges && <span>Local draft restored</span>}
          </div>
        }
      />

      {/* Curated Form Templates Library */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-flamingo" />
                Curated Form Templates
              </CardTitle>
              <CardDescription className="mt-1">
                One-click templates with pre-tuned copy, button styles, and custom fields. Everything updates remotely without changing your snippet.
              </CardDescription>
            </div>
            <Badge variant="outline">{FORM_TEMPLATES.length} templates · AI MCP ready</Badge>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-2" role="tablist" aria-label="Filter form templates">
            {(['All', ...FORM_TEMPLATE_CATEGORIES] as const).map((cat) => {
              const active = templateCategory === cat
              const count = cat === 'All'
                ? FORM_TEMPLATES.length
                : FORM_TEMPLATES.filter((t) => t.category === cat).length
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTemplateCategory(cat)}
                  className={`border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                    active
                      ? 'border-foreground bg-foreground text-background'
                      : 'border-border bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground'
                  }`}
                >
                  {cat} ({count})
                </button>
              )
            })}
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {FORM_TEMPLATES.filter((t) => templateCategory === 'All' || t.category === templateCategory).map((template) => {
              const isSelected = config.templateId === template.id
              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => applyFormTemplate(template)}
                  aria-pressed={isSelected}
                  className={`flex flex-col justify-between border p-3.5 text-left transition-colors ${
                    isSelected
                      ? 'border-foreground bg-flamingo/15 dark:bg-rose/15'
                      : 'border-border bg-background hover:border-lapis/50 hover:bg-lapis-soft/40'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
                        {template.badge}
                      </span>
                      <span
                        className="h-2.5 w-2.5 shrink-0 border border-foreground/20"
                        style={{ backgroundColor: template.config.primaryColor }}
                      />
                    </div>
                    <p className="mt-2 text-xs font-semibold text-foreground">{template.name}</p>
                    <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{template.tagline}</p>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="text-lapis">{template.bestFor}</span>
                    <span className="shrink-0 whitespace-nowrap border border-border/70 px-1.5 py-0.5 uppercase text-muted-foreground">
                      {template.config.buttonStyle}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_420px]">
        <Card data-tour="widget-settings">
          <CardHeader>
            <CardTitle className="text-lg">Widget settings</CardTitle>
            <CardDescription>
              Choose where feedback appears, then tune the form details below.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-7">
            <div data-tour="widget-placement" className="space-y-3">
              <div>
                <p className="text-sm font-semibold text-foreground">Placement</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Choose how the feedback form appears. The shared embed applies this remotely.
                </p>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                {[
                  {
                    mode: 'modal',
                    title: 'Floating button',
                    body: 'Adds a feedback button to your site.',
                    Icon: Send,
                  },
                  {
                    mode: 'trigger',
                    title: 'Custom trigger',
                    body: 'Connects feedback to your own button.',
                    Icon: MousePointerClick,
                  },
                  {
                    mode: 'inline',
                    title: 'Inline form',
                    body: 'Embeds the full form on a page.',
                    Icon: PanelTop,
                  },
                ].map(({ mode, title, body, Icon }) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={embedMode === mode}
                    onClick={() => selectEmbedMode(mode as EmbedMode)}
                    className={`rounded-lg border p-4 text-left transition-colors ${
                      embedMode === mode
                        ? 'border-primary bg-primary/[0.06]'
                        : 'border-foreground/10 hover:bg-muted/25'
                    }`}
                  >
                    <Icon className="h-4 w-4 text-primary" />
                    <p className="mt-3 text-sm font-semibold text-foreground">{title}</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">{body}</p>
                  </button>
                ))}
              </div>

              <div className="border-y bg-muted/20 px-4 py-4">
                {isFloatingButton ? (
                  <div>
                    <p className="text-sm font-semibold text-foreground">No code change needed</p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      Save this setting and every installed embed switches to the floating launcher remotely. Keep the original host and script exactly where they are.
                    </p>
                  </div>
                ) : isInlineForm ? (
                  <div>
                    <p className="text-sm font-semibold text-foreground">The existing host becomes the inline form</p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      Save this setting to switch remotely. You do not replace the script. If the form should appear somewhere else, move only this host element to that location in your page.
                    </p>
                    <div className="mt-3 flex items-center gap-2 rounded-md border bg-surface-code p-2 text-surface-code-foreground">
                      <code className="min-w-0 flex-1 overflow-x-auto px-1 text-xs">{inlineHostMarkup}</code>
                      <CopyButton value={inlineHostMarkup} label="Copy host" copiedLabel="Copied" variant="secondary" size="sm" />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Connect feedback to your own button</p>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">
                        Keep the shared host and script installed. Add a button that matches this CSS selector wherever you want the trigger to appear. Until it exists, feedbacks.dev keeps a managed fallback button in the original host.
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="trigger-selector">Trigger selector</Label>
                      <Input
                        id="trigger-selector"
                        value={config.target || triggerSelector}
                        onChange={(event) => updateConfig('target', event.target.value)}
                        placeholder="#feedback-button"
                        maxLength={120}
                      />
                      <p className="text-xs leading-5 text-muted-foreground">Use an ID, class, or data attribute selector that uniquely identifies your button.</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-foreground">Paste or adapt this where the button should appear</p>
                      <div className="mt-2 flex items-center gap-2 rounded-md border bg-surface-code p-2 text-surface-code-foreground">
                        <code className="min-w-0 flex-1 overflow-x-auto px-1 text-xs">{triggerMarkup}</code>
                        <CopyButton value={triggerMarkup} label="Copy button" copiedLabel="Copied" variant="secondary" size="sm" />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <Separator />

            <div data-tour="widget-appearance" className="space-y-3">
              <div>
                <p className="text-sm font-semibold text-foreground">Appearance</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Keep this light: color, launcher label, and position.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="primary-color">Primary color</Label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      id="primary-color"
                      value={/^#[0-9a-f]{6}$/i.test(config.primaryColor || '') ? config.primaryColor : '#6366f1'}
                      onChange={(e) => updateConfig('primaryColor', e.target.value)}
                      className="h-11 w-11 cursor-pointer rounded border"
                    />
                    <Input
                      id="primary-color-hex"
                      value={config.primaryColor || ''}
                      onChange={(e) => updateConfig('primaryColor', e.target.value)}
                      aria-label="Primary color hex value"
                      aria-invalid={Boolean(fieldErrors.primaryColor)}
                      aria-describedby={fieldErrors.primaryColor ? 'primary-color-error' : undefined}
                    />
                  </div>
                  <FieldError id="primary-color-error">{fieldErrors.primaryColor}</FieldError>
                </div>

                {isFloatingButton && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="button-text">Button text</Label>
                      <Input
                        id="button-text"
                        value={config.buttonText || ''}
                        onChange={(e) => updateConfig('buttonText', e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="position-select">Position</Label>
                      <select
                        id="position-select"
                        aria-label="Widget position"
                        className="h-11 w-full rounded-md border bg-background px-3 text-sm"
                        value={config.position || 'bottom-right'}
                        onChange={(e) => updateConfig('position', e.target.value)}
                      >
                        <option value="bottom-right">Bottom right</option>
                        <option value="bottom-left">Bottom left</option>
                        <option value="top-right">Top right</option>
                        <option value="top-left">Top left</option>
                      </select>
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label>Launcher button style</Label>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {WIDGET_BUTTON_STYLES.map((styleOpt) => {
                          const active = (config.buttonStyle || 'pill') === styleOpt.id
                          return (
                            <button
                              key={styleOpt.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => updateConfig('buttonStyle', styleOpt.id as WidgetButtonStyle)}
                              className={`flex flex-col justify-between border p-2.5 text-left transition-colors ${
                                active
                                  ? 'border-foreground bg-flamingo/15 dark:bg-rose/15'
                                  : 'border-border bg-background hover:border-lapis/40 hover:bg-surface-raised'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-foreground">{styleOpt.label}</span>
                                <span
                                  className={`h-3.5 w-6 shrink-0 border ${
                                    styleOpt.id === 'pill'
                                      ? 'rounded-full border-transparent bg-primary'
                                      : styleOpt.id === 'rounded'
                                        ? 'rounded border-transparent bg-primary'
                                        : styleOpt.id === 'sharp'
                                          ? 'rounded-none border-foreground bg-primary shadow-[1.5px_1.5px_0_currentColor]'
                                          : styleOpt.id === 'outline'
                                            ? 'rounded border-primary bg-background'
                                            : styleOpt.id === 'soft'
                                              ? 'rounded border-primary/40 bg-primary/20'
                                              : styleOpt.id === 'edge-tab'
                                                ? 'rounded-r-none rounded-l border-transparent bg-primary'
                                                : 'w-3.5 rounded-full border-transparent bg-primary'
                                  }`}
                                  aria-hidden="true"
                                />
                              </div>
                              <p className="mt-1 text-[11px] leading-4 text-muted-foreground">
                                {styleOpt.description}
                              </p>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </>
                )}

                {!isFloatingButton && (
                  <div className="rounded-lg border bg-muted/20 p-3 text-sm text-muted-foreground sm:col-span-2">
                    {isInlineForm
                      ? 'Inline forms do not need a launcher label or corner position.'
                      : 'Your app controls the trigger button label and placement. feedbacks.dev controls the form that opens.'}
                  </div>
                )}
              </div>
            </div>

            <Separator />

            <div data-tour="widget-content" className="space-y-4">
              <div>
                <p className="text-sm font-semibold text-foreground">Visual Style &amp; Header Artwork</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Choose a surface style and optional header art or custom brand image inside the feedback form.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="style-preset-select">Style preset</Label>
                  <select
                    id="style-preset-select"
                    className="h-10 w-full border border-border bg-background px-3 text-sm"
                    value={config.stylePreset || 'rounded'}
                    onChange={(e) => updateConfig('stylePreset', e.target.value as WidgetStylePreset)}
                  >
                    {WIDGET_STYLE_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="header-art-select">Header artwork</Label>
                  <select
                    id="header-art-select"
                    className="h-10 w-full border border-border bg-background px-3 text-sm"
                    value={config.headerArt || 'none'}
                    onChange={(e) => updateConfig('headerArt', e.target.value as WidgetHeaderArt)}
                  >
                    {WIDGET_HEADER_ART_OPTIONS.map((art) => (
                      <option key={art.id} value={art.id}>
                        {art.label}
                      </option>
                    ))}
                  </select>
                </div>
                {config.headerArt === 'custom' && (
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="header-art-url">Custom header artwork URL (HTTPS)</Label>
                    <Input
                      id="header-art-url"
                      placeholder="https://example.com/logo-mark.png"
                      value={config.headerArtUrl || ''}
                      onChange={(e) => updateConfig('headerArtUrl', e.target.value)}
                    />
                  </div>
                )}
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <div>
                <p className="text-sm font-semibold text-foreground">Form content</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Write the title, subtitle, and placeholder users see inside the feedback form.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="form-title">Form title</Label>
                  <Input
                    id="form-title"
                    value={config.formTitle || ''}
                    onChange={(e) => updateConfig('formTitle', e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="form-subtitle">Form subtitle</Label>
                  <Input
                    id="form-subtitle"
                    value={config.formSubtitle || ''}
                    onChange={(e) => updateConfig('formSubtitle', e.target.value)}
                    placeholder="Help us improve by sharing your thoughts"
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="msg-placeholder">Message placeholder</Label>
                  <Input
                    id="msg-placeholder"
                    value={config.messagePlaceholder || ''}
                    onChange={(e) => updateConfig('messagePlaceholder', e.target.value)}
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* Custom Fields Builder (up to 3 lightweight fields) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-foreground">Custom fields</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Add up to 3 structured fields (text, dropdown, or checkbox). Responses appear in Inbox &amp; MCP fix specs.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addCustomField}
                  disabled={(config.customFields?.length || 0) >= 3}
                  className="gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add field
                </Button>
              </div>

              {(config.customFields || []).length > 0 ? (
                <div className="space-y-3">
                  {(config.customFields || []).map((field, index) => (
                    <div key={`${field.id}-${index}`} className="space-y-3 border border-border bg-surface-raised/50 p-3.5">
                      <div className="grid gap-3 sm:grid-cols-[1fr_130px_auto]">
                        <Input
                          aria-label={`Custom field ${index + 1} label`}
                          value={field.label}
                          onChange={(e) => updateCustomField(index, {
                            label: e.target.value,
                            id: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 28) || `field_${index + 1}`,
                          })}
                          placeholder="Field label"
                        />
                        <select
                          aria-label={`Custom field ${index + 1} type`}
                          className="h-10 border border-border bg-background px-2.5 text-xs"
                          value={field.type}
                          onChange={(e) => {
                            const nextType = e.target.value as WidgetCustomFieldType
                            updateCustomField(index, {
                              type: nextType,
                              options: nextType === 'select' ? (field.options?.length ? field.options : ['Option A', 'Option B']) : undefined,
                            })
                          }}
                        >
                          <option value="text">Text input</option>
                          <option value="select">Dropdown</option>
                          <option value="checkbox">Checkbox</option>
                        </select>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeCustomField(index)}
                          aria-label={`Remove field ${field.label}`}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      {field.type === 'select' ? (
                        <Input
                          aria-label={`Custom field ${index + 1} options`}
                          value={(field.options || []).join(', ')}
                          onChange={(e) => updateCustomField(index, {
                            options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 8),
                          })}
                          placeholder="Comma-separated options, e.g. Minor, Blocking, Urgent"
                          className="text-xs"
                        />
                      ) : field.type === 'text' ? (
                        <Input
                          aria-label={`Custom field ${index + 1} placeholder`}
                          value={field.placeholder || ''}
                          onChange={(e) => updateCustomField(index, { placeholder: e.target.value })}
                          placeholder="Optional placeholder text"
                          className="text-xs"
                        />
                      ) : null}
                      <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={Boolean(field.required)}
                          onChange={(e) => updateCustomField(index, { required: e.target.checked })}
                          className="h-3.5 w-3.5 border"
                        />
                        Required field
                      </label>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="border border-dashed border-border bg-surface-soft px-3.5 py-3 text-xs text-muted-foreground">
                  No custom fields yet. Click &quot;Add field&quot; or select a template above.
                </p>
              )}
            </div>

            <Separator />

            <details data-tour="widget-protection" className="group rounded-md border bg-surface-raised/45">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-foreground">Optional fields and protection</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Ratings, screenshots, email, and captcha.</p>
                </div>
                <span className="text-xs font-medium text-primary group-open:hidden">Show</span>
                <span className="hidden text-xs font-medium text-primary group-open:inline">Hide</span>
              </summary>
              <div className="space-y-5 border-t p-4">
                <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  ['enableRating', 'Rating stars'],
                  ['enableType', 'Feedback type picker'],
                  ['enableScreenshot', 'Screenshot capture'],
                  ['requireEmail', 'Require email'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex min-h-11 items-center gap-2 border-b border-foreground/10 px-1 text-sm transition-colors hover:bg-muted/20"
                >
                  <input
                    type="checkbox"
                    checked={!!config[key]}
                    onChange={(e) => updateConfig(key, e.target.checked)}
                    className="h-4 w-4 rounded border"
                  />
                  {label}
                </label>
              ))}
                </div>

                <div className="border-t pt-4">
                  <label className="flex min-h-11 items-start gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={!!config.requireCaptcha}
                      onChange={(e) => updateConfig('requireCaptcha', e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border"
                    />
                    <span>
                      <span className="flex items-center gap-2 font-medium text-foreground"><ShieldCheck className="h-4 w-4 text-muted-foreground" />Require human verification</span>
                      <span className="mt-1 block text-xs leading-5 text-muted-foreground">Keep this off until the form works. Enable it when a public form needs stronger abuse protection.</span>
                    </span>
                  </label>
                  {config.requireCaptcha && (
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="captcha-provider">Provider</Label>
                        <select
                          id="captcha-provider"
                          className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                          value={config.captchaProvider || 'turnstile'}
                          onChange={(e) => updateConfig('captchaProvider', e.target.value)}
                        >
                          <option value="turnstile">Cloudflare Turnstile</option>
                          <option value="hcaptcha">hCaptcha</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="captcha-site-key">Site key</Label>
                        <Input
                          id="captcha-site-key"
                          value={(config.captchaProvider || 'turnstile') === 'hcaptcha' ? config.hcaptchaSiteKey || '' : config.turnstileSiteKey || ''}
                          onChange={(e) => updateConfig((config.captchaProvider || 'turnstile') === 'hcaptcha' ? 'hcaptchaSiteKey' : 'turnstileSiteKey', e.target.value)}
                          placeholder="Public site key"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </details>
          </CardContent>
        </Card>

        <Card data-tour="widget-preview" className="xl:sticky xl:top-4">
          <CardHeader>
            <CardTitle className="text-lg">Live form preview</CardTitle>
            <CardDescription>
              Placement, color, copy, and optional fields update as you edit.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 p-6">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <Badge variant={hasUnsavedChanges ? 'default' : 'secondary'}>
                {hasUnsavedChanges ? 'Previewing unsaved changes' : 'Showing saved version'}
              </Badge>
              <Badge variant="outline">{draftModeLabel}</Badge>
            </div>

            <WidgetFormPreview config={config} showPoweredBy={!canRemoveBranding} />

            <div className="flex flex-wrap items-center justify-between gap-2 border border-border bg-surface-raised/50 px-3 py-2.5 text-xs">
              <div className="min-w-0">
                <p className="font-medium text-foreground">
                  {canRemoveBranding ? 'Custom branding enabled (Pro)' : 'Powered by feedbacks.dev badge active'}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {canRemoveBranding
                    ? 'The Powered by feedbacks.dev footer is automatically removed on your Pro plan.'
                    : 'Free plan shows "Powered by feedbacks.dev" at the bottom of your form.'}
                </p>
              </div>
              {!canRemoveBranding && (
                <Link href="/billing" className="shrink-0">
                  <Button variant="outline" size="sm" className="h-7 text-xs">
                    Upgrade to remove
                  </Button>
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {hasUnsavedChanges && (
        <div className="sticky bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 rounded-lg border border-amber-300/80 bg-amber-50 p-3 shadow-lg dark:bg-amber-950">
          {conflictingProject ? (
            <div className="mb-3 rounded-md border border-destructive/40 bg-destructive/10 p-3" role="alert">
              <p className="text-sm font-semibold text-foreground">Saved settings changed</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{saveError}</p>
            </div>
          ) : (
            <FormErrorSummary className="mb-3">{saveError}</FormErrorSummary>
          )}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-foreground">Publish remote changes</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Installed embeds keep using the last saved version until you save. Unsaved changes: {changedFieldsSummary}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={handleSave} disabled={saving || Boolean(conflictingProject)}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save changes
              </Button>
              <Button
                variant="outline"
                onClick={conflictingProject ? () => void reloadSavedSettings() : handleReset}
                disabled={saving}
              >
                {conflictingProject ? 'Reload saved settings' : 'Discard'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
