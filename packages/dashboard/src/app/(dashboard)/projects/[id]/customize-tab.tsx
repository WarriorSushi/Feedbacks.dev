'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'next/navigation'
import {
  DEFAULT_FORM_TEMPLATE,
  FEEDBACKS_CONFIG_UPDATE_EVENT,
  FORM_TEMPLATE_CATEGORIES,
  FORM_TEMPLATES,
  WIDGET_BUTTON_ICON_OPTIONS,
  WIDGET_BUTTON_STYLES,
  WIDGET_HEADER_ART_OPTIONS,
  WIDGET_STYLE_PRESETS,
  buildRuntimeWidgetConfig,
  buildWidgetEditorConfig,
  getDefaultWidgetTarget,
  getFormTemplate,
  getWidgetModeLabel,
  type EmbedMode,
  type FormTemplateCategory,
  type FormTemplateDefinition,
  type WidgetButtonIcon,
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
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  BookOpen,
  Bug,
  Check,
  ChevronDown,
  Compass,
  Heart,
  HelpCircle,
  KeyRound,
  Layers,
  Lightbulb,
  Loader2,
  Megaphone,
  MessageSquareText,
  Monitor,
  Moon,
  MousePointerClick,
  Palette,
  PanelTop,
  Pipette,
  Plus,
  Rocket,
  RotateCcw,
  Send,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  Zap,
} from 'lucide-react'
import { toast } from '@/hooks/use-toast'
import {
  WidgetFormPreview,
  type PreviewBackdrop,
  type PreviewViewState,
  type PreviewViewport,
} from './widget-form-preview'
import { mutationVersionHeaders } from '@/lib/optimistic-concurrency'
import { FieldError, FormErrorSummary } from '@/components/ui/field-error'
import { readErrorMessage, readFieldErrors, type FieldErrors } from '@/lib/form-errors'
import { CopyButton } from '@/components/copy-button'
import {
  openContextSidebarPanel,
  publishConsoleFormSelection,
  subscribeApplyFormTemplate,
} from '@/lib/console-context-bridge'
import { UnsavedChangesGuard } from '@/components/unsaved-changes-guard'

interface CustomizeTabProps {
  project: Project
  projectKey: string
  canRemoveBranding?: boolean
}

type DesignerTab = 'design' | 'templates' | 'fields' | 'placement'

const QUICK_COLOR_SWATCHES = [
  '#18181B',
  '#346BCB',
  '#F386A1',
  '#03AA5C',
  '#4F46E5',
  '#8B6ECD',
  '#0F766E',
  '#EA580C',
  '#DC2626',
] as const

const TRACKED_WIDGET_FIELDS: Array<[keyof WidgetConfig, string]> = [
  ['embedMode', 'Embed mode'],
  ['target', 'Placement target'],
  ['primaryColor', 'Primary color'],
  ['buttonText', 'Button text'],
  ['buttonStyle', 'Button style'],
  ['buttonIcon', 'Launcher icon'],
  ['position', 'Launcher position'],
  ['formTitle', 'Form title'],
  ['formSubtitle', 'Form subtitle'],
  ['messageLabel', 'Message label'],
  ['messagePlaceholder', 'Message placeholder'],
  ['submitButtonText', 'Submit button'],
  ['successTitle', 'Success title'],
  ['successDescription', 'Success description'],
  ['enableRating', 'Rating stars'],
  ['enableType', 'Feedback type picker'],
  ['enableScreenshot', 'Screenshot capture'],
  ['requireEmail', 'Require email'],
  ['requireCaptcha', 'Human verification'],
  ['captchaProvider', 'Captcha provider'],
  ['turnstileSiteKey', 'Turnstile site key'],
  ['hcaptchaSiteKey', 'hCaptcha site key'],
  ['templateId', 'Form template'],
  ['stylePreset', 'Visual style preset'],
  ['headerArt', 'Header artwork'],
  ['headerArtUrl', 'Custom header image'],
  ['customFields', 'Custom fields'],
]

const HEX_COLOR_RE = /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i

interface CaptchaSecretProviderStatus {
  configured: boolean
  lastFour: string | null
}

interface CaptchaSecretState {
  turnstile: CaptchaSecretProviderStatus
  hcaptcha: CaptchaSecretProviderStatus
  managedHcaptchaAvailable: boolean
}

function renderLauncherIconGlyph(id: WidgetButtonIcon, className = 'h-4 w-4') {
  switch (id) {
    case 'none': return <span className="font-mono text-[10px] text-muted-foreground">&empty;</span>
    case 'bug': return <Bug className={className} />
    case 'spark': return <Sparkles className={className} />
    case 'megaphone': return <Megaphone className={className} />
    case 'heart': return <Heart className={className} />
    case 'help': return <HelpCircle className={className} />
    case 'bolt': return <Zap className={className} />
    case 'lightbulb': return <Lightbulb className={className} />
    default: return <MessageSquareText className={className} />
  }
}

function renderHeaderArtGlyph(id: WidgetHeaderArt, className = 'h-4 w-4') {
  switch (id) {
    case 'terminal': return <Terminal className={className} />
    case 'bug-radar': return <Bug className={`${className} text-[#F386A1]`} />
    case 'spark': return <Sparkles className={`${className} text-[#346BCB]`} />
    case 'roadmap': return <Layers className={`${className} text-[#09AEA1]`} />
    case 'megaphone': return <Megaphone className={`${className} text-[#8B6ECD]`} />
    case 'shield': return <Shield className={`${className} text-[#03AA5C]`} />
    case 'rocket': return <Rocket className={`${className} text-[#EA580C]`} />
    case 'heart': return <Heart className={`${className} text-[#E11D48]`} />
    case 'bolt': return <Zap className={`${className} text-[#D97706]`} />
    case 'layers': return <Layers className={`${className} text-[#346BCB]`} />
    case 'compass': return <Compass className={`${className} text-[#0F766E]`} />
    case 'custom': return <Palette className={`${className} text-muted-foreground`} />
    default: return <span className="font-mono text-[10px] text-muted-foreground">&empty;</span>
  }
}

interface VisualDropdownOption<T extends string> {
  id: T
  label: string
  description: string
  preview: React.ReactNode
}

function VisualDropdown<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  columns = 1,
}: {
  id: string
  label: string
  value: T
  options: VisualDropdownOption<T>[]
  onChange: (next: T) => void
  columns?: 1 | 2
}) {
  const [open, setOpen] = React.useState(false)
  const [menuStyle, setMenuStyle] = React.useState<React.CSSProperties | null>(null)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const menuRef = React.useRef<HTMLDivElement>(null)
  const selected = options.find((opt) => opt.id === value) ?? options[0]

  const updatePosition = React.useCallback(() => {
    const btn = triggerRef.current
    if (!btn) return
    const rect = btn.getBoundingClientRect()
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      setOpen(false)
      return
    }
    const spaceBelow = window.innerHeight - rect.bottom - 12
    const spaceAbove = rect.top - 12
    const openUp = spaceBelow < 240 && spaceAbove > spaceBelow
    const maxHeight = Math.max(140, Math.min(288, openUp ? spaceAbove : spaceBelow))
    const desiredWidth = columns === 2 ? Math.max(rect.width, Math.min(440, window.innerWidth - 24)) : rect.width
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - desiredWidth - 12))

    setMenuStyle({
      position: 'fixed',
      left,
      width: desiredWidth,
      maxHeight,
      zIndex: 80,
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    })
  }, [columns])

  React.useEffect(() => {
    if (!open) return
    updatePosition()
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (!triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, updatePosition])

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-11 w-full cursor-pointer items-center justify-between gap-2.5 border border-border bg-background px-3 text-left transition-colors hover:border-lapis/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-border/70 bg-surface-raised">
            {selected.preview}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold text-foreground">{selected.label}</span>
            <span className="block truncate text-[10.5px] text-muted-foreground">{selected.description}</span>
          </span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && menuStyle && typeof document !== 'undefined'
        ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={label}
            style={menuStyle}
            className={`overflow-y-auto border border-border bg-popover p-1.5 shadow-[var(--shadow-float)] ${
              columns === 2 ? 'grid gap-1 sm:grid-cols-2' : 'space-y-1'
            }`}
          >
            {options.map((opt) => {
              const active = opt.id === value
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(opt.id)
                    setOpen(false)
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 border px-2.5 py-2 text-left transition-colors ${
                    active
                      ? 'border-lapis bg-lapis-soft/70 text-foreground'
                      : 'border-transparent bg-transparent hover:border-border hover:bg-surface-raised'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-border/70 bg-background">
                      {opt.preview}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-foreground">{opt.label}</span>
                      <span className="line-clamp-1 text-[10.5px] text-muted-foreground">{opt.description}</span>
                    </span>
                  </span>
                  {active ? <Check className="h-3.5 w-3.5 shrink-0 text-lapis" /> : null}
                </button>
              )
            })}
          </div>,
          document.body,
        )
        : null}
    </div>
  )
}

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

function fieldValueEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if ((a == null || a === '') && (b == null || b === '')) return true
  return JSON.stringify(a) === JSON.stringify(b)
}

export function CustomizeTab({
  project,
  projectKey,
  canRemoveBranding = false,
}: CustomizeTabProps) {
  const appOrigin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
  const previewProjectKey = projectKey

  const [activeTab, setActiveTab] = React.useState<DesignerTab>('design')
  const [templateCategory, setTemplateCategory] = React.useState<'All' | FormTemplateCategory>('All')
  const [previewBackdrop, setPreviewBackdrop] = React.useState<PreviewBackdrop>('light')
  const [previewViewport, setPreviewViewport] = React.useState<PreviewViewport>('desktop')
  const [previewViewState, setPreviewViewState] = React.useState<PreviewViewState>('form')

  const [saving, setSaving] = React.useState(false)
  const [saveError, setSaveError] = React.useState('')
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({})
  const [draftRestored, setDraftRestored] = React.useState(false)
  const [draftHydrated, setDraftHydrated] = React.useState(false)
  const [conflictingProject, setConflictingProject] = React.useState<Project | null>(null)
  const [lastSavedAt, setLastSavedAt] = React.useState<number | null>(null)
  const [captchaSecrets, setCaptchaSecrets] = React.useState<CaptchaSecretState>({
    turnstile: { configured: false, lastFour: null },
    hcaptcha: { configured: false, lastFour: null },
    managedHcaptchaAvailable: false,
  })
  const [captchaSecretDraft, setCaptchaSecretDraft] = React.useState('')
  const [captchaSecretBusy, setCaptchaSecretBusy] = React.useState(false)
  const [captchaSecretError, setCaptchaSecretError] = React.useState('')
  const storageKey = React.useMemo(() => `feedbacks-widget-draft:${project.id}`, [project.id])
  const serverSavedConfig = React.useMemo(
    () => buildWidgetEditorConfig(previewProjectKey, project.settings?.widget_config || {}, { appOrigin }),
    [appOrigin, previewProjectKey, project.settings?.widget_config],
  )
  const [savedConfig, setSavedConfig] = React.useState<WidgetConfig>(serverSavedConfig)
  const [config, setConfig] = React.useState<WidgetConfig>(serverSavedConfig)
  const [projectVersion, setProjectVersion] = React.useState(project.updated_at)

  // Stable UI row keys so editing custom field labels NEVER unmounts inputs or drops focus
  const customFieldKeyCounter = React.useRef(0)
  const [customFieldKeys, setCustomFieldKeys] = React.useState<string[]>(() =>
    (serverSavedConfig.customFields || []).map(() => `cf-row-${++customFieldKeyCounter.current}`),
  )

  React.useEffect(() => {
    const count = config.customFields?.length || 0
    setCustomFieldKeys((prev) => {
      if (prev.length === count) return prev
      if (prev.length < count) {
        return [...prev, ...Array.from({ length: count - prev.length }, () => `cf-row-${++customFieldKeyCounter.current}`)]
      }
      return prev.slice(0, count)
    })
  }, [config.customFields?.length])

  const notifyInstalledWidget = React.useCallback((nextConfig: WidgetConfig) => {
    window.dispatchEvent(new CustomEvent(FEEDBACKS_CONFIG_UPDATE_EVENT, {
      detail: { projectKey: previewProjectKey, config: nextConfig },
    }))
  }, [previewProjectKey])

  React.useEffect(() => {
    setSavedConfig(serverSavedConfig)
  }, [serverSavedConfig])

  const searchParams = useSearchParams()

  React.useEffect(() => {
    const tab = searchParams.get('tab')
    if (tab === 'design' || tab === 'templates' || tab === 'fields' || tab === 'placement') {
      setActiveTab(tab)
    }
  }, [searchParams])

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

    void fetch(`/api/projects/${project.id}/captcha-secret`, { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null
        return (await res.json()) as CaptchaSecretState
      })
      .then((payload) => {
        if (cancelled || !payload) return
        setCaptchaSecrets({
          turnstile: payload.turnstile ?? { configured: false, lastFour: null },
          hcaptcha: payload.hcaptcha ?? { configured: false, lastFour: null },
          managedHcaptchaAvailable: Boolean(payload.managedHcaptchaAvailable),
        })
      })
      .catch(() => undefined)

    return () => {
      cancelled = true
    }
  }, [editorConfigFromProject, loadLatestProject, project.id])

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
        .filter(([key]) => !fieldValueEqual(savedConfig[key], config[key]))
        .map(([, label]) => label),
    [config, savedConfig],
  )
  const changedFieldsSummary = changedFields.length === 0
    ? 'Draft updated'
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
    if (!lastSavedAt) return
    const timer = window.setTimeout(() => setLastSavedAt(null), 6000)
    return () => window.clearTimeout(timer)
  }, [lastSavedAt])

  const updateConfig = (key: keyof WidgetConfig, value: unknown) => {
    setConfig((prev) => ({ ...prev, [key]: value }))
    setFieldErrors((current) => ({ ...current, [key]: '' }))
    setSaveError('')
  }

  const applyFormTemplate = React.useCallback((template: FormTemplateDefinition) => {
    setConfig((prev) => ({
      ...prev,
      ...template.config,
      // Explicitly reset customFields & headerArtUrl so switching to a simpler template never leaks stale fields
      customFields: template.config.customFields ? template.config.customFields.map((f) => ({ ...f })) : undefined,
      headerArtUrl: undefined,
      embedMode: prev.embedMode || 'modal',
      target: prev.target,
      position: prev.position || 'bottom-right',
    }))
    setPreviewViewState('form')
    setSaveError('')
    toast({
      title: `Previewing "${template.name}"`,
      duration: 1600,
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
      const template = templateId === DEFAULT_FORM_TEMPLATE.id
        ? DEFAULT_FORM_TEMPLATE
        : FORM_TEMPLATES.find((item) => item.id === templateId)
      if (template) applyFormTemplate(template)
    })
  }, [applyFormTemplate])

  const activeCaptchaProvider = (config.captchaProvider || 'turnstile') === 'hcaptcha' ? 'hcaptcha' : 'turnstile'
  const activeCaptchaSiteKey = activeCaptchaProvider === 'hcaptcha'
    ? (config.hcaptchaSiteKey || '').trim()
    : (config.turnstileSiteKey || '').trim()
  const activeCaptchaSecret = captchaSecrets[activeCaptchaProvider]

  const saveCaptchaSecret = async () => {
    const trimmed = captchaSecretDraft.trim()
    if (trimmed.length < 10) {
      setCaptchaSecretError('Enter a valid secret key (at least 10 characters).')
      return
    }
    setCaptchaSecretBusy(true)
    setCaptchaSecretError('')
    try {
      const res = await fetch(`/api/projects/${project.id}/captcha-secret`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: activeCaptchaProvider, secret: trimmed }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(readErrorMessage(data, 'Failed to save captcha secret key.'))
      }
      setCaptchaSecrets((prev) => ({
        ...prev,
        [activeCaptchaProvider]: { configured: true, lastFour: data?.lastFour ?? null },
      }))
      setCaptchaSecretDraft('')
      toast({
        title: 'CAPTCHA secret saved',
        description: `Encrypted ${activeCaptchaProvider === 'hcaptcha' ? 'hCaptcha' : 'Turnstile'} secret stored securely for server-side verification.`,
      })
    } catch (error) {
      setCaptchaSecretError(error instanceof Error ? error.message : 'Failed to save captcha secret key.')
    } finally {
      setCaptchaSecretBusy(false)
    }
  }

  const removeCaptchaSecret = async () => {
    setCaptchaSecretBusy(true)
    setCaptchaSecretError('')
    try {
      const res = await fetch(`/api/projects/${project.id}/captcha-secret`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: activeCaptchaProvider }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(readErrorMessage(data, 'Failed to remove captcha secret key.'))
      }
      setCaptchaSecrets((prev) => ({
        ...prev,
        [activeCaptchaProvider]: { configured: false, lastFour: null },
      }))
      toast({ title: 'CAPTCHA secret removed' })
    } catch (error) {
      setCaptchaSecretError(error instanceof Error ? error.message : 'Failed to remove captcha secret key.')
    } finally {
      setCaptchaSecretBusy(false)
    }
  }

  const addCustomField = () => {
    const existing = config.customFields || []
    if (existing.length >= 3) return
    const usedIds = new Set(existing.map((f) => f.id))
    let suffix = existing.length + 1
    while (usedIds.has(`field_${suffix}`)) suffix += 1
    const next: WidgetCustomField = {
      id: `field_${suffix}`,
      label: 'Feature area',
      type: 'text',
      placeholder: 'e.g. Checkout, Dashboard',
      required: false,
    }
    setCustomFieldKeys((prev) => [...prev, `cf-row-${++customFieldKeyCounter.current}`])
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
    setCustomFieldKeys((prev) => prev.filter((_, idx) => idx !== index))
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

  const handleSave = async (): Promise<boolean> => {
    setSaveError('')
    setFieldErrors({})
    const primaryColor = config.primaryColor?.trim() || ''
    if (!HEX_COLOR_RE.test(primaryColor)) {
      setActiveTab('design')
      setFieldErrors({ primaryColor: 'Enter a hex color such as #6366f1.' })
      setSaveError('Review the highlighted feedback form field.')
      window.requestAnimationFrame(() => document.getElementById('primary-color-hex')?.focus())
      return false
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
            return true
          }

          if (attempt === 0 && latestFingerprint === savedFingerprint) {
            expectedVersion = latestProject.updated_at
            setProjectVersion(latestProject.updated_at)
            setSavedConfig(latestConfig)
            continue
          }

          setConflictingProject(latestProject)
          setSaveError('The saved feedback form changed while this draft was open. Reload the saved settings, review them, then make your changes again.')
          return false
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
      setLastSavedAt(Date.now())

      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(storageKey)
        notifyInstalledWidget(nextSavedConfig)
      }
      setDraftRestored(false)
      toast({
        title: 'Feedback form published',
        description: nextSavedConfig.embedMode === 'trigger'
          ? `Trigger selector: ${nextSavedConfig.target}.`
          : 'Synced to installed embeds.',
      })
      return true
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Feedback form settings could not be saved. Check your connection and try again.')
      return false
    } finally {
      setSaving(false)
    }
  }

  const handleSaveRef = React.useRef(handleSave)
  handleSaveRef.current = handleSave

  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        if (!hasUnsavedChanges || saving || Boolean(conflictingProject)) return
        event.preventDefault()
        void handleSaveRef.current()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [conflictingProject, hasUnsavedChanges, saving])

  const embedMode = config.embedMode || 'modal'
  const isFloatingButton = embedMode === 'modal'
  const isInlineForm = embedMode === 'inline'
  const inlineHostMarkup = `<div data-feedbacks-host="${previewProjectKey}"></div>`
  const triggerSelector = runtimePreviewConfig.target || getDefaultWidgetTarget('trigger', previewProjectKey) || '#feedback-button'
  const triggerMarkup = triggerMarkupForSelector(triggerSelector)
  const activeTemplate = getFormTemplate(config.templateId)

  const studioTabs: Array<{
    id: DesignerTab
    label: string
    badge?: string
    icon: React.ComponentType<{ className?: string }>
  }> = [
    { id: 'design', label: 'Design', icon: Palette },
    { id: 'templates', label: 'Templates', badge: String(FORM_TEMPLATES.length), icon: Sparkles },
    { id: 'fields', label: 'Copy & Fields', badge: config.customFields?.length ? `+${config.customFields.length}` : undefined, icon: SlidersHorizontal },
    { id: 'placement', label: 'Placement & Security', icon: ShieldCheck },
  ]

  return (
    <div className="space-y-4">
      <UnsavedChangesGuard
        isDirty={hasUnsavedChanges}
        saving={saving}
        onSave={handleSave}
        onDiscard={handleReset}
      />

      {/* Compact 1-Row Studio Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">Form Designer</h1>
          <Badge variant={hasUnsavedChanges ? 'default' : 'secondary'} className="h-5 px-1.5 font-mono text-[10px]">
            {hasUnsavedChanges ? 'Unsaved' : 'Live'}
          </Badge>
          {lastSavedAt && !hasUnsavedChanges ? (
            <span className="inline-flex items-center gap-1 border border-live/40 bg-live/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-live">
              <Check className="h-3 w-3" />
              Published just now
            </span>
          ) : null}
          <span className="hidden h-3.5 w-px bg-border sm:inline-block" aria-hidden="true" />
          <span className="truncate font-mono text-[11px] text-muted-foreground">
            {draftModeLabel}
            {savedModeLabel !== draftModeLabel ? ` (live: ${savedModeLabel})` : ''}
            {activeTemplate ? ` · ${activeTemplate.name}` : ''}
          </span>
          {draftRestored && hasUnsavedChanges ? (
            <span className="sr-only">Local draft restored</span>
          ) : null}
        </div>
        {hasUnsavedChanges ? (
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={conflictingProject ? () => void reloadSavedSettings() : handleReset}
              disabled={saving}
            >
              {conflictingProject ? 'Reload saved' : 'Discard'}
            </Button>
            <Button size="sm" onClick={() => void handleSave()} disabled={saving || Boolean(conflictingProject)}>
              {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Save &amp; publish
            </Button>
          </div>
        ) : null}
      </header>

      {saveError && !hasUnsavedChanges && <FormErrorSummary>{saveError}</FormErrorSummary>}

      {/* Studio 2-Column Split Workspace - Starts IMMEDIATELY Above the Fold */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_440px]">
        {/* LEFT COLUMN: Tabbed Controls Studio */}
        <Card data-tour="widget-settings" className="min-w-0 overflow-visible">
          {/* Studio Tab Bar */}
          <div
            role="tablist"
            aria-label="Form designer sections"
            className="flex flex-wrap items-center gap-1 border-b border-border bg-surface-raised/60 px-3 pt-2.5"
          >
            {studioTabs.map((tab) => {
              const Icon = tab.icon
              const selected = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition-colors ${
                    selected
                      ? 'border-lapis text-foreground'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${selected ? 'text-lapis' : 'text-muted-foreground'}`} />
                  <span>{tab.label}</span>
                  {tab.badge ? (
                    <span className="border border-border bg-background px-1 font-mono text-[10px] text-muted-foreground">
                      {tab.badge}
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>

          <CardContent className="p-5 sm:p-6">
            {/* TAB 1: DESIGN & VISUAL STYLE */}
            {activeTab === 'design' && (
              <div className="space-y-6">
                {/* Active Template Quick Switcher Strip (Compact, Non-Intrusive) */}
                <div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-surface-raised/50 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground">
                      {activeTemplate ? `Starting template: ${activeTemplate.name}` : 'Custom form configuration'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Want a fast starting point? Browse 12 curated templates side-by-side with the live preview.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveTab('templates')}
                    className="h-8 shrink-0 gap-1.5 text-xs"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-flamingo" />
                    Browse templates
                  </Button>
                </div>

                {/* Brand Color + Quick Swatches */}
                <div data-tour="widget-appearance" className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="primary-color">Brand accent color</Label>
                      <div className="flex gap-2">
                        <label
                          htmlFor="primary-color"
                          title="Click to open color picker"
                          className="relative inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-lapis/70 focus-within:ring-2 focus-within:ring-ring/40"
                        >
                          <span
                            aria-hidden="true"
                            className="h-5 w-5 border border-foreground/20 shadow-inner"
                            style={{ backgroundColor: /^#[0-9a-f]{6}$/i.test(config.primaryColor || '') ? config.primaryColor : '#6366f1' }}
                          />
                          <Pipette className="h-3.5 w-3.5 text-muted-foreground" />
                          <span>Pick</span>
                          <input
                            type="color"
                            id="primary-color"
                            aria-label="Pick brand accent color"
                            value={/^#[0-9a-f]{6}$/i.test(config.primaryColor || '') ? config.primaryColor : '#6366f1'}
                            onChange={(e) => updateConfig('primaryColor', e.target.value)}
                            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                          />
                        </label>
                        <Input
                          id="primary-color-hex"
                          value={config.primaryColor || ''}
                          onChange={(e) => updateConfig('primaryColor', e.target.value)}
                          aria-label="Primary color hex value"
                          aria-invalid={Boolean(fieldErrors.primaryColor)}
                          aria-describedby={fieldErrors.primaryColor ? 'primary-color-error' : undefined}
                          className="font-mono text-xs"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {QUICK_COLOR_SWATCHES.map((hex) => {
                          const selected = (config.primaryColor || '').toLowerCase() === hex.toLowerCase()
                          return (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => updateConfig('primaryColor', hex)}
                              aria-label={`Set primary color ${hex}`}
                              aria-pressed={selected}
                              className={`flex h-5 w-5 items-center justify-center border transition-transform hover:scale-110 ${
                                selected ? 'border-foreground ring-2 ring-ring/50' : 'border-foreground/20'
                              }`}
                              style={{ backgroundColor: hex }}
                            >
                              {selected && <Check className="h-3 w-3 text-white drop-shadow" />}
                            </button>
                          )
                        })}
                      </div>
                      <FieldError id="primary-color-error">{fieldErrors.primaryColor}</FieldError>
                    </div>

                    {isFloatingButton ? (
                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="button-text">Launcher label</Label>
                          <Input
                            id="button-text"
                            value={config.buttonText || ''}
                            onChange={(e) => updateConfig('buttonText', e.target.value)}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="position-select">Corner position</Label>
                          <select
                            id="position-select"
                            aria-label="Widget position"
                            className="h-10 w-full border border-border bg-background px-3 text-sm"
                            value={config.position || 'bottom-right'}
                            onChange={(e) => updateConfig('position', e.target.value)}
                          >
                            <option value="bottom-right">Bottom right</option>
                            <option value="bottom-left">Bottom left</option>
                            <option value="top-right">Top right</option>
                            <option value="top-left">Top left</option>
                          </select>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center border border-border bg-surface-raised/50 p-3.5 text-xs leading-5 text-muted-foreground">
                        {isInlineForm
                          ? 'Inline mode renders directly inside your host element, so launcher label and corner position are not needed.'
                          : 'Custom trigger mode uses your own app button. Switch to Placement & Security to edit your trigger selector.'}
                      </div>
                    )}
                  </div>
                </div>

                <Separator />

                {/* Visual Surface Preset Cards */}
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Form surface style</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Controls card corners, border contrast, and light/dark form surface.
                    </p>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {WIDGET_STYLE_PRESETS.map((preset) => {
                      const active = (config.stylePreset || 'rounded') === preset.id
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => updateConfig('stylePreset', preset.id as WidgetStylePreset)}
                          className={`group flex cursor-pointer items-start justify-between gap-3 border p-3 text-left transition-all active:scale-[0.99] ${
                            active
                              ? 'border-lapis bg-lapis-soft/65 ring-1 ring-lapis/25'
                              : 'border-border bg-background hover:border-lapis/55 hover:bg-lapis-soft/25'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                aria-hidden="true"
                                className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
                                  active ? 'border-lapis bg-lapis' : 'border-muted-foreground/45 bg-background group-hover:border-lapis/70'
                                }`}
                              >
                                {active ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
                              </span>
                              <p className="text-xs font-semibold text-foreground">{preset.label}</p>
                            </div>
                            <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{preset.description}</p>
                          </div>
                          <span
                            aria-hidden="true"
                            className="mt-0.5 h-6 w-8 shrink-0 border"
                            style={{
                              borderRadius: preset.id === 'rounded' ? '6px' : preset.id === 'minimal' ? '3px' : '0px',
                              backgroundColor: preset.id === 'dark' ? '#1E1E1E' : '#FFFFFF',
                              borderColor: preset.id === 'sharp' ? '#1E1E1E' : '#D4D4D8',
                            }}
                          />
                        </button>
                      )
                    })}
                  </div>
                </div>

                {isFloatingButton && (
                  <>
                    <Separator />
                    {/* Compact Visual Dropdowns for Button Style & Icon */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-foreground">Launcher style &amp; icon</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            Pick how the floating button looks and which icon appears inside it.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPreviewViewState(previewViewState === 'launcher' ? 'form' : 'launcher')}
                          className="font-mono text-[11px] text-lapis hover:underline"
                        >
                          {previewViewState === 'launcher' ? 'Show open form' : 'Preview launcher'}
                        </button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="launcher-style-picker">Launcher button style</Label>
                          <VisualDropdown
                            id="launcher-style-picker"
                            label="Launcher button style"
                            value={(config.buttonStyle || 'pill') as WidgetButtonStyle}
                            onChange={(next) => updateConfig('buttonStyle', next)}
                            options={WIDGET_BUTTON_STYLES.map((styleOpt) => ({
                              id: styleOpt.id,
                              label: styleOpt.label,
                              description: styleOpt.description,
                              preview: (
                                <span
                                  aria-hidden="true"
                                  className="h-3.5 border"
                                  style={{
                                    width: styleOpt.id === 'icon' ? '14px' : '20px',
                                    borderRadius:
                                      styleOpt.id === 'pill' || styleOpt.id === 'icon'
                                        ? '9999px'
                                        : styleOpt.id === 'sharp'
                                          ? '0px'
                                          : styleOpt.id === 'edge-tab'
                                            ? '4px 0 0 4px'
                                            : '4px',
                                    backgroundColor:
                                      styleOpt.id === 'outline'
                                        ? 'transparent'
                                        : styleOpt.id === 'soft'
                                          ? `${config.primaryColor || '#6366f1'}33`
                                          : config.primaryColor || '#6366f1',
                                    borderColor:
                                      styleOpt.id === 'sharp'
                                        ? '#1E1E1E'
                                        : config.primaryColor || '#6366f1',
                                  }}
                                />
                              ),
                            }))}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="launcher-icon-picker">Launcher icon</Label>
                          <VisualDropdown
                            id="launcher-icon-picker"
                            label="Launcher icon"
                            value={(config.buttonIcon || 'chat') as WidgetButtonIcon}
                            onChange={(next) => updateConfig('buttonIcon', next)}
                            columns={2}
                            options={WIDGET_BUTTON_ICON_OPTIONS.map((iconOpt) => ({
                              id: iconOpt.id,
                              label: iconOpt.label,
                              description: iconOpt.description,
                              preview: renderLauncherIconGlyph(iconOpt.id, 'h-4 w-4 text-foreground'),
                            }))}
                          />
                        </div>
                      </div>
                      {config.buttonStyle === 'icon' && (
                        <p className="text-[11px] text-muted-foreground">
                          {config.buttonIcon === 'none'
                            ? 'Compact icon mode uses the Chat Bubble fallback so the circular button stays visible.'
                            : 'Compact icon mode displays only this icon inside the circular floating button (with your label as hover tooltip and ARIA name).'}
                        </p>
                      )}
                    </div>
                  </>
                )}

                <Separator />

                {/* Header Artwork Visual Dropdown */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <Label htmlFor="header-art-picker" className="text-sm font-semibold text-foreground">
                        Header artwork <span className="font-normal text-muted-foreground">· Optional</span>
                      </Label>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Add an emblem or your own HTTPS brand mark beside the form title.
                      </p>
                    </div>
                  </div>
                  <VisualDropdown
                    id="header-art-picker"
                    label="Header artwork"
                    value={(config.headerArt || 'none') as WidgetHeaderArt}
                    onChange={(next) => updateConfig('headerArt', next)}
                    columns={2}
                    options={WIDGET_HEADER_ART_OPTIONS.map((art) => ({
                      id: art.id,
                      label: art.label,
                      description: art.description,
                      preview: renderHeaderArtGlyph(art.id, 'h-4 w-4'),
                    }))}
                  />
                  {config.headerArt === 'custom' && (
                    <div className="space-y-1.5 pt-1">
                      <Label htmlFor="header-art-url">Custom header image URL (HTTPS)</Label>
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
            )}

            {/* TAB 2: CURATED FORM TEMPLATES (Right Beside Live Preview!) */}
            {activeTab === 'templates' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Curated form templates</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Instant local preview (zero server calls). Click Save &amp; publish when ready.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => applyFormTemplate(DEFAULT_FORM_TEMPLATE)}
                    className="h-8 shrink-0 gap-1.5 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Use default
                  </Button>
                </div>

                {/* Highlighted Default Template Card */}
                {(() => {
                  const isDefaultSelected = !config.templateId || config.templateId === DEFAULT_FORM_TEMPLATE.id
                  return (
                    <button
                      type="button"
                      onClick={() => applyFormTemplate(DEFAULT_FORM_TEMPLATE)}
                      aria-pressed={isDefaultSelected}
                      className={`group flex w-full cursor-pointer flex-col justify-between border p-3.5 text-left transition-all active:scale-[0.99] sm:flex-row sm:items-center sm:gap-4 ${
                        isDefaultSelected
                          ? 'border-lapis bg-lapis-soft/65 ring-1 ring-lapis/25'
                          : 'border-dashed border-border bg-surface-raised/40 hover:border-lapis/55 hover:bg-lapis-soft/25'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-foreground">
                            {DEFAULT_FORM_TEMPLATE.badge}
                          </span>
                          <span className="text-xs font-semibold text-foreground">{DEFAULT_FORM_TEMPLATE.name}</span>
                        </div>
                        <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{DEFAULT_FORM_TEMPLATE.tagline}</p>
                      </div>
                      <div className="mt-2.5 flex shrink-0 items-center gap-2 sm:mt-0">
                        <span
                          className="h-3 w-3 shrink-0 border border-foreground/20"
                          style={{ backgroundColor: DEFAULT_FORM_TEMPLATE.config.primaryColor }}
                        />
                        <span className="font-mono text-[10px] uppercase text-muted-foreground">
                          {DEFAULT_FORM_TEMPLATE.config.buttonStyle}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            isDefaultSelected ? 'border-lapis bg-lapis text-white' : 'border-muted-foreground/45 bg-background group-hover:border-lapis/70'
                          }`}
                        >
                          {isDefaultSelected ? <Check className="h-2.5 w-2.5" /> : null}
                        </span>
                      </div>
                    </button>
                  )
                })()}

                <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter form templates">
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

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {FORM_TEMPLATES.filter((t) => templateCategory === 'All' || t.category === templateCategory).map((template) => {
                    const isSelected = config.templateId === template.id
                    return (
                      <button
                        key={template.id}
                        type="button"
                        onClick={() => applyFormTemplate(template)}
                        aria-pressed={isSelected}
                        className={`group flex cursor-pointer flex-col justify-between border p-3.5 text-left transition-all active:scale-[0.99] ${
                          isSelected
                            ? 'border-lapis bg-lapis-soft/65 ring-1 ring-lapis/25'
                            : 'border-border bg-background hover:border-lapis/55 hover:bg-lapis-soft/25'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
                              {template.badge}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span
                                className="h-2.5 w-2.5 shrink-0 border border-foreground/20"
                                style={{ backgroundColor: template.config.primaryColor }}
                              />
                              <span
                                aria-hidden="true"
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                  isSelected ? 'border-lapis bg-lapis text-white' : 'border-muted-foreground/45 bg-background group-hover:border-lapis/70'
                                }`}
                              >
                                {isSelected ? <Check className="h-2.5 w-2.5" /> : null}
                              </span>
                            </div>
                          </div>
                          <p className="mt-1.5 text-xs font-semibold text-foreground">{template.name}</p>
                          <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{template.tagline}</p>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between gap-2 font-mono text-[10px]">
                          <span className="truncate text-lapis">{template.bestFor}</span>
                          <span className="shrink-0 whitespace-nowrap border border-border/70 px-1.5 py-0.5 uppercase text-muted-foreground">
                            {template.config.buttonStyle}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: COPY, OPTIONAL FIELDS & CUSTOM FIELDS BUILDER */}
            {activeTab === 'fields' && (
              <div className="space-y-6">
                <div data-tour="widget-content" className="space-y-4">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Form copy</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Customize every heading, label, placeholder, and post-submit confirmation.
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="form-title">Form title</Label>
                      <Input
                        id="form-title"
                        value={config.formTitle || ''}
                        onChange={(e) => updateConfig('formTitle', e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="form-subtitle">Form subtitle</Label>
                      <Input
                        id="form-subtitle"
                        value={config.formSubtitle || ''}
                        onChange={(e) => updateConfig('formSubtitle', e.target.value)}
                        placeholder="Help us improve by sharing your thoughts"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="message-label">Message label</Label>
                      <Input
                        id="message-label"
                        value={config.messageLabel || ''}
                        onChange={(e) => updateConfig('messageLabel', e.target.value)}
                        placeholder="Your feedback"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="submit-button-text">Submit button text</Label>
                      <Input
                        id="submit-button-text"
                        value={config.submitButtonText || ''}
                        onChange={(e) => updateConfig('submitButtonText', e.target.value)}
                        placeholder="Send Feedback"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="msg-placeholder">Message placeholder</Label>
                      <Input
                        id="msg-placeholder"
                        value={config.messagePlaceholder || ''}
                        onChange={(e) => updateConfig('messagePlaceholder', e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="success-title">Success heading</Label>
                      <Input
                        id="success-title"
                        value={config.successTitle || ''}
                        onChange={(e) => updateConfig('successTitle', e.target.value)}
                        placeholder="Thank you!"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="success-desc">Success message</Label>
                      <Input
                        id="success-desc"
                        value={config.successDescription || ''}
                        onChange={(e) => updateConfig('successDescription', e.target.value)}
                        placeholder="Your feedback has been sent successfully."
                      />
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Standard Optional Fields */}
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Optional fields and protection</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Keep required fields minimal so users actually submit.
                    </p>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(
                      [
                        ['enableType', 'Feedback type picker', 'Bug, Idea, Praise, Question'],
                        ['enableRating', 'Rating stars (1–5)', 'Quick satisfaction pulse'],
                        ['enableScreenshot', 'Screenshot capture', 'Viewport capture or image upload'],
                        ['requireEmail', 'Require email', 'Make contact email mandatory'],
                      ] as const
                    ).map(([key, label, hint]) => (
                      <label
                        key={key}
                        className="flex cursor-pointer items-start gap-2.5 border border-border bg-surface-raised/40 p-3 text-sm transition-colors hover:bg-surface-raised"
                      >
                        <input
                          type="checkbox"
                          checked={!!config[key]}
                          onChange={(e) => updateConfig(key, e.target.checked)}
                          className="mt-0.5 h-4 w-4 border"
                        />
                        <span className="min-w-0">
                          <span className="block text-xs font-medium text-foreground">{label}</span>
                          <span className="block text-[11px] text-muted-foreground">{hint}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <Separator />

                {/* Custom Fields Builder (Stable Keys - Zero Focus Loss, progressive disclosure) */}
                <details
                  open={(config.customFields?.length || 0) > 0}
                  className="group overflow-hidden border border-border bg-surface-raised/35"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-foreground">
                    <span>
                      Custom fields · {config.customFields?.length || 0}/3{' '}
                      <span className="font-normal text-muted-foreground">· Optional</span>
                    </span>
                    <span className="font-mono text-[11px] font-normal text-lapis">
                      <span className="group-open:hidden">Configure</span>
                      <span className="hidden group-open:inline">Hide</span>
                    </span>
                  </summary>
                  <div className="space-y-3 border-t border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">
                      Add up to 3 structured fields. Responses appear in Inbox, Signals, and MCP Fix Packets.
                    </p>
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
                        <div
                          key={customFieldKeys[index] || `cf-fallback-${index}`}
                          className="space-y-3 border border-border bg-surface-raised/50 p-3.5"
                        >
                          <div className="grid gap-3 sm:grid-cols-[1fr_130px_auto]">
                            <Input
                              aria-label={`Custom field ${index + 1} label`}
                              value={field.label}
                              onChange={(e) => {
                                const label = e.target.value
                                const nextId = label
                                  .toLowerCase()
                                  .replace(/[^a-z0-9]+/g, '_')
                                  .replace(/^_|_$/g, '')
                                  .slice(0, 28) || `field_${index + 1}`
                                updateCustomField(index, { label, id: nextId })
                              }}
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
                              defaultValue={(field.options || []).join(', ')}
                              key={`${customFieldKeys[index] || field.id}-opts`}
                              onBlur={(e) => {
                                const parsed = e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean)
                                  .slice(0, 8)
                                updateCustomField(index, {
                                  options: parsed.length > 0 ? parsed : ['Option A', 'Option B'],
                                })
                              }}
                              onChange={(e) => {
                                const raw = e.target.value
                                // Only push parsed options live when the user isn't mid-comma/space typing.
                                if (!/[,\s]$/.test(raw)) {
                                  const parsed = raw
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean)
                                    .slice(0, 8)
                                  if (parsed.length > 0) updateCustomField(index, { options: parsed })
                                }
                              }}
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
                      No custom fields yet. Click &quot;Add field&quot; or pick a template from the Templates tab.
                    </p>
                  )}
                  </div>
                </details>
              </div>
            )}

            {/* TAB 4: PLACEMENT & ANTI-SPAM PROTECTION */}
            {activeTab === 'placement' && (
              <div className="space-y-6">
                <div data-tour="widget-placement" className="space-y-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Placement mode</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Choose how users open the feedback form. Saving applies remotely without replacing your script.
                    </p>
                  </div>
                  <div className="grid gap-3 md:grid-cols-3">
                    {[
                      {
                        mode: 'modal',
                        title: 'Floating button',
                        body: 'Adds a floating feedback launcher to your site.',
                        Icon: Send,
                      },
                      {
                        mode: 'trigger',
                        title: 'Custom trigger',
                        body: 'Connect feedback to your own button.',
                        Icon: MousePointerClick,
                      },
                      {
                        mode: 'inline',
                        title: 'Inline form',
                        body: 'Embeds the full form directly inside a page section.',
                        Icon: PanelTop,
                      },
                    ].map(({ mode, title, body, Icon }) => {
                      const active = embedMode === mode
                      return (
                        <button
                          key={mode}
                          type="button"
                          aria-pressed={active}
                          onClick={() => selectEmbedMode(mode as EmbedMode)}
                          className={`group cursor-pointer border p-4 text-left transition-all active:scale-[0.99] ${
                            active
                              ? 'border-lapis bg-lapis-soft/65 ring-1 ring-lapis/25'
                              : 'border-border bg-background hover:border-lapis/55 hover:bg-lapis-soft/25'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <Icon className="h-4 w-4 text-lapis" />
                            <span
                              aria-hidden="true"
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                active ? 'border-lapis bg-lapis' : 'border-muted-foreground/45 bg-background group-hover:border-lapis/70'
                              }`}
                            >
                              {active ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
                            </span>
                          </div>
                          <p className="mt-2.5 text-xs font-semibold text-foreground">{title}</p>
                          <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{body}</p>
                        </button>
                      )
                    })}
                  </div>

                  <div className="border border-border bg-surface-raised/50 p-4">
                    {isFloatingButton ? (
                      <div>
                        <p className="text-xs font-semibold text-foreground">No code change needed</p>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          Save this setting and every installed embed switches to the floating launcher remotely. Keep your existing host and script right where they are.
                        </p>
                      </div>
                    ) : isInlineForm ? (
                      <div>
                        <p className="text-xs font-semibold text-foreground">The existing host becomes the inline form</p>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          Save to switch remotely without replacing the script. Move only this host element wherever you want the inline form to appear:
                        </p>
                        <div className="mt-3 flex items-center gap-2 border border-border bg-surface-code p-2 text-surface-code-foreground">
                          <code className="min-w-0 flex-1 overflow-x-auto px-1 text-xs">{inlineHostMarkup}</code>
                          <CopyButton value={inlineHostMarkup} label="Copy host" copiedLabel="Copied" variant="secondary" size="sm" />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-foreground">Attach to your own trigger button</p>
                          <p className="mt-1 text-xs leading-5 text-muted-foreground">
                            Keep the shared host and script installed, and add an element matching this CSS selector wherever you want users to open the form. (No floating button is rendered in custom-trigger mode.)
                          </p>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="trigger-selector">Trigger selector</Label>
                          <Input
                            id="trigger-selector"
                            value={config.target || triggerSelector}
                            onChange={(event) => updateConfig('target', event.target.value)}
                            placeholder="#feedback-button"
                            maxLength={120}
                            className="font-mono text-xs"
                          />
                        </div>
                        <div className="flex items-center gap-2 border border-border bg-surface-code p-2 text-surface-code-foreground">
                          <code className="min-w-0 flex-1 overflow-x-auto px-1 text-xs">{triggerMarkup}</code>
                          <CopyButton value={triggerMarkup} label="Copy button" copiedLabel="Copied" variant="secondary" size="sm" />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <Separator />

                {/* Anti-Spam / Human Verification & Origin Security (progressive disclosure) */}
                <details
                  open={Boolean(config.requireCaptcha)}
                  data-tour="widget-protection"
                  className="group overflow-hidden border border-border bg-surface-raised/35"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-foreground">
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-lapis" />
                      Advanced anti-spam &amp; origin security{' '}
                      <span className="font-normal text-muted-foreground">· Optional</span>
                    </span>
                    <span className="font-mono text-[11px] font-normal text-muted-foreground">
                      {config.requireCaptcha ? 'Captcha on' : 'Rate limit active'}
                    </span>
                  </summary>
                  <div className="space-y-4 border-t border-border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3 border border-border bg-background p-4">
                      <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 text-sm">
                        <input
                          type="checkbox"
                          checked={!!config.requireCaptcha}
                          onChange={(e) => {
                            const enabled = e.target.checked
                            setConfig((prev) => ({
                              ...prev,
                              requireCaptcha: enabled,
                              ...(enabled && !prev.captchaProvider ? { captchaProvider: 'hcaptcha' } : {}),
                            }))
                            setSaveError('')
                          }}
                          className="mt-1 h-4 w-4 border"
                        />
                        <span>
                          <span className="flex items-center gap-2 text-xs font-semibold text-foreground">
                            Require human verification (Captcha)
                          </span>
                          <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                            Keep this off until your first test succeeds (and keep off on projects receiving direct native iOS/Android submissions).
                          </span>
                        </span>
                      </label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openContextSidebarPanel('captcha-guide')}
                        className="h-8 shrink-0 gap-1.5 text-xs"
                      >
                        <BookOpen className="h-3.5 w-3.5 text-lapis" />
                        How to get a site key?
                      </Button>
                    </div>
                    {config.requireCaptcha && (
                      <div className="space-y-4 border border-border bg-background p-4">
                        {/* Status Pill */}
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {activeCaptchaProvider === 'hcaptcha' && !activeCaptchaSiteKey && captchaSecrets.managedHcaptchaAvailable ? (
                            <span className="inline-flex items-center gap-1.5 border border-live/40 bg-live/15 px-2.5 py-1 font-medium text-foreground">
                              <Check className="h-3.5 w-3.5 text-live" />
                              Managed hCaptcha active (no keys needed)
                            </span>
                          ) : activeCaptchaSiteKey && activeCaptchaSecret.configured ? (
                            <span className="inline-flex items-center gap-1.5 border border-live/40 bg-live/15 px-2.5 py-1 font-medium text-foreground">
                              <KeyRound className="h-3.5 w-3.5 text-live" />
                              BYO {activeCaptchaProvider === 'hcaptcha' ? 'hCaptcha' : 'Turnstile'} active · Secret saved ••••{activeCaptchaSecret.lastFour || '****'}
                            </span>
                          ) : activeCaptchaSiteKey ? (
                            <span className="inline-flex items-center gap-1.5 border border-amber-500/50 bg-amber-500/10 px-2.5 py-1 font-medium text-amber-800 dark:text-amber-300">
                              <KeyRound className="h-3.5 w-3.5" />
                              Site key set: add your secret key below so server verification succeeds
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 border border-border bg-surface-raised px-2.5 py-1 text-muted-foreground">
                              Choose Managed hCaptcha or paste your own site key + encrypted secret key
                            </span>
                          )}
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label htmlFor="captcha-provider">Provider</Label>
                            <select
                              id="captcha-provider"
                              className="h-10 w-full border border-border bg-background px-3 text-sm"
                              value={activeCaptchaProvider}
                              onChange={(e) => {
                                updateConfig('captchaProvider', e.target.value)
                                setCaptchaSecretDraft('')
                                setCaptchaSecretError('')
                              }}
                            >
                              <option value="hcaptcha">hCaptcha (Managed available)</option>
                              <option value="turnstile">Cloudflare Turnstile (BYO)</option>
                            </select>
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="captcha-site-key">
                              Site key {activeCaptchaProvider === 'hcaptcha' && captchaSecrets.managedHcaptchaAvailable ? '(optional for Managed)' : ''}
                            </Label>
                            <Input
                              id="captcha-site-key"
                              value={activeCaptchaProvider === 'hcaptcha' ? config.hcaptchaSiteKey || '' : config.turnstileSiteKey || ''}
                              onChange={(e) => updateConfig(activeCaptchaProvider === 'hcaptcha' ? 'hcaptchaSiteKey' : 'turnstileSiteKey', e.target.value)}
                              placeholder={activeCaptchaProvider === 'hcaptcha' ? 'Leave blank for Managed hCaptcha' : 'Public site key (0x4AAA...)'}
                              className="font-mono text-xs"
                            />
                          </div>
                        </div>

                        {/* Encrypted Secret Key Input */}
                        <div className="space-y-2 border-t border-border pt-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Label htmlFor="captcha-secret-key" className="text-xs font-semibold">
                              Secret key (encrypted at rest · AES-256-GCM)
                            </Label>
                            {activeCaptchaSecret.configured && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={captchaSecretBusy}
                                onClick={() => void removeCaptchaSecret()}
                                className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                              >
                                Remove secret
                              </Button>
                            )}
                          </div>
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <Input
                              id="captcha-secret-key"
                              type="password"
                              autoComplete="new-password"
                              value={captchaSecretDraft}
                              onChange={(e) => {
                                setCaptchaSecretDraft(e.target.value)
                                setCaptchaSecretError('')
                              }}
                              placeholder={activeCaptchaSecret.configured ? `Saved ••••${activeCaptchaSecret.lastFour || '****'} (paste to rotate)` : 'Paste private secret key from provider dashboard'}
                              className="font-mono text-xs"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={captchaSecretBusy || !captchaSecretDraft.trim()}
                              onClick={() => void saveCaptchaSecret()}
                              className="h-10 shrink-0 gap-1.5"
                            >
                              {captchaSecretBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                              Save secret
                            </Button>
                          </div>
                          {captchaSecretError && (
                            <p className="text-xs text-destructive" role="alert">{captchaSecretError}</p>
                          )}
                          <p className="text-[11px] leading-4 text-muted-foreground">
                            Saved independently via encrypted API storage and never sent to browsers or returned in plaintext.
                          </p>
                        </div>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 border border-border bg-background px-3.5 py-2.5 text-xs text-muted-foreground">
                      <span>Restrict widget submissions to specific domains with an origin allowlist.</span>
                      <Link
                        href={`/projects/${encodeURIComponent(project.id)}/settings#origin-restriction`}
                        className="shrink-0 font-medium text-lapis hover:underline"
                      >
                        Origin allowlist
                      </Link>
                    </div>
                  </div>
                </details>
              </div>
            )}
          </CardContent>
        </Card>

        {/* RIGHT COLUMN: Sticky Interactive Preview Studio (Clears 44px Topbar with xl:top-14) */}
        <Card data-tour="widget-preview" className="xl:sticky xl:top-14">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-raised/60 px-4 py-2.5">
            <div className="flex items-center gap-1" role="group" aria-label="Preview state">
              {([
                ['form', 'Form'],
                ['launcher', 'Launcher'],
                ['success', 'Success'],
              ] as const).map(([state, label]) => (
                <button
                  key={state}
                  type="button"
                  aria-pressed={previewViewState === state}
                  onClick={() => setPreviewViewState(state)}
                  className={`px-2 py-1 font-mono text-[10.5px] font-medium transition-colors ${
                    previewViewState === state
                      ? 'border border-border bg-card text-foreground'
                      : 'border border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPreviewBackdrop((b) => (b === 'light' ? 'dark' : 'light'))}
                title={`Switch preview backdrop to ${previewBackdrop === 'light' ? 'dark' : 'light'} site`}
                aria-label="Toggle host site backdrop theme"
                className="inline-flex h-7 w-7 items-center justify-center border border-border bg-card text-muted-foreground hover:text-foreground"
              >
                {previewBackdrop === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport((v) => (v === 'desktop' ? 'mobile' : 'desktop'))}
                title={`Switch preview to ${previewViewport === 'desktop' ? 'mobile' : 'desktop'} width`}
                aria-label="Toggle desktop or mobile preview width"
                className="inline-flex h-7 w-7 items-center justify-center border border-border bg-card text-muted-foreground hover:text-foreground"
              >
                {previewViewport === 'desktop' ? <Smartphone className="h-3.5 w-3.5" /> : <Monitor className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <CardContent className="space-y-4 p-4 sm:p-5">
            <WidgetFormPreview
              config={config}
              showPoweredBy={!canRemoveBranding}
              viewState={previewViewState}
              onViewStateChange={setPreviewViewState}
              backdrop={previewBackdrop}
              viewport={previewViewport}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 border border-border bg-surface-raised/50 px-3 py-2.5 text-xs">
              <div className="min-w-0">
                <p className="font-medium text-foreground">
                  {canRemoveBranding ? 'Custom branding enabled (Pro)' : 'Powered by feedbacks.dev badge active'}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {canRemoveBranding
                    ? 'The Powered by footer is hidden automatically on your Pro plan.'
                    : 'Free plan shows "Powered by feedbacks.dev" at the bottom of your form.'}
                </p>
              </div>
              {!canRemoveBranding && (
                <Link href="/billing" className="shrink-0">
                  <Button variant="outline" size="sm" className="h-7 text-xs">
                    Upgrade
                  </Button>
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Unsaved Draft Action Bar */}
      {hasUnsavedChanges && (
        <div className="sticky bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 border border-lapis/50 bg-card p-3.5 shadow-[var(--shadow-float)]">
          {conflictingProject ? (
            <div className="mb-3 border border-destructive/40 bg-destructive/10 p-3" role="alert">
              <p className="text-sm font-semibold text-foreground">Saved settings changed</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{saveError}</p>
            </div>
          ) : (
            <FormErrorSummary className="mb-3">{saveError}</FormErrorSummary>
          )}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">Publish remote changes</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                Changed: {changedFieldsSummary}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button size="sm" onClick={handleSave} disabled={saving || Boolean(conflictingProject)}>
                {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Save &amp; publish
              </Button>
              <Button
                size="sm"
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
