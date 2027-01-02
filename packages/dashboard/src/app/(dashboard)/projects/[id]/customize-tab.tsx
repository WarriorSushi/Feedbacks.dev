'use client'

import * as React from 'react'
import { useSearchParams } from 'next/navigation'
import {
  DEFAULT_FORM_TEMPLATE,
  FEEDBACKS_CONFIG_UPDATE_EVENT,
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
  isFloatingEmbedMode,
  type EmbedMode,
  type FormTemplateCategory,
  type FormTemplateDefinition,
  type WidgetButtonIcon,
  type WidgetButtonStyle,
  type WidgetCustomField,
  type WidgetHeaderArt,
  type WidgetStylePreset,
} from '@feedbacks/shared'
import Link from 'next/link'
import type { Project, WidgetConfig } from '@/lib/types'
import { publicEnv } from '@/lib/public-env'
import { Button } from '@/components/ui/button'
import { CustomSelect } from '@/components/ui/custom-select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  BookOpen,
  Check,
  KeyRound,
  Layers,
  Loader2,
  MessageSquareText,
  Moon,
  MousePointerClick,
  Palette,
  Pipette,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
} from 'lucide-react'
import { toast } from '@/hooks/use-toast'
import {
  isLightHex,
  type PreviewBackdrop,
  type PreviewViewState,
  type PreviewViewport,
} from './widget-form-preview'
import {
  HEX_COLOR_RE,
  QUICK_COLOR_SWATCHES,
  TRACKED_WIDGET_FIELDS,
  VisualDropdown,
  fieldValueEqual,
  renderHeaderArtGlyph,
  renderLauncherIconGlyph,
  triggerMarkupForSelector,
} from './customize-tab-dropdowns'
import { CustomizeTemplatesTab } from './customize-tab-templates'
import { CustomizePreviewPane } from './customize-tab-preview-pane'
import { CustomizePlacementSection } from './customize-tab-placement'
import { CustomizeCustomFieldsBody } from './customize-tab-custom-fields'
import { mutationVersionHeaders } from '@/lib/optimistic-concurrency'
import { FieldError, FormErrorSummary } from '@/components/ui/field-error'
import { readErrorMessage, readFieldErrors, type FieldErrors } from '@/lib/form-errors'
import {
  openContextSidebarPanel,
  publishConsoleFormSelection,
  subscribeApplyFormTemplate,
} from '@/lib/console-context-bridge'
import { UnsavedChangesGuard } from '@/components/unsaved-changes-guard'
import { InfoTip } from '@/components/ui/info-tip'
import { CopyButton } from '@/components/copy-button'

interface CustomizeTabProps {
  project: Project
  projectKey: string
  canRemoveBranding?: boolean
}

type DesignerTab = 'design' | 'templates' | 'fields' | 'placement'

interface CaptchaSecretProviderStatus {
  configured: boolean
  lastFour: string | null
}

interface CaptchaSecretState {
  turnstile: CaptchaSecretProviderStatus
  hcaptcha: CaptchaSecretProviderStatus
  managedHcaptchaAvailable: boolean
}

export function CustomizeTab({
  project,
  projectKey,
  canRemoveBranding = false,
}: CustomizeTabProps) {
  const appOrigin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
  const previewProjectKey = projectKey

  const [activeTab, setActiveTab] = React.useState<DesignerTab>('placement')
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
      throw new Error(readErrorMessage(payload, 'The latest saved feedbacks form could not be loaded.'))
    }
    return payload as Project
  }, [project.id])

  React.useEffect(() => {
    let cancelled = false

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
  }, [project.id])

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
      const rawObj = JSON.parse(raw) as (WidgetConfig & { __draftVersion?: string; config?: WidgetConfig })
      if (rawObj.__draftVersion && project.updated_at && rawObj.__draftVersion !== project.updated_at) {
        window.sessionStorage.removeItem(storageKey)
        return
      }
      const candidate = rawObj.config && typeof rawObj.config === 'object' ? rawObj.config : rawObj
      const parsed = buildWidgetEditorConfig(previewProjectKey, candidate, { appOrigin })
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
  }, [appOrigin, fingerprintConfig, previewProjectKey, project.updated_at, savedConfig, storageKey])

  const savedFingerprint = React.useMemo(
    () => fingerprintConfig(savedConfig),
    [fingerprintConfig, savedConfig],
  )
  const draftFingerprint = React.useMemo(
    () => fingerprintConfig(config),
    [config, fingerprintConfig],
  )
  const savedCustomFieldIds = React.useMemo(
    () => new Set((savedConfig.customFields || []).map((field) => field.id)),
    [savedConfig.customFields],
  )
  const hasRawInvalidOrPendingDraft = React.useMemo(() => {
    const rawBg = config.backgroundColor?.trim() || ''
    const rawArtUrl = config.headerArtUrl?.trim() || ''
    return (
      captchaSecretDraft.trim().length > 0 ||
      Boolean(rawBg && !HEX_COLOR_RE.test(rawBg)) ||
      Boolean(config.headerArt === 'custom' && rawArtUrl && !/^https:\/\//i.test(rawArtUrl)) ||
      Boolean(config.customFields?.some((field) => !field.label.trim()))
    )
  }, [captchaSecretDraft, config.backgroundColor, config.customFields, config.headerArt, config.headerArtUrl])
  const hasUnsavedChanges = savedFingerprint !== draftFingerprint || hasRawInvalidOrPendingDraft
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
      window.sessionStorage.setItem(
        storageKey,
        JSON.stringify({ __draftVersion: projectVersion, config }),
      )
    } else {
      window.sessionStorage.removeItem(storageKey)
    }
  }, [config, draftHydrated, hasUnsavedChanges, projectVersion, storageKey])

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
      stylePreset: config.stylePreset || 'rounded',
      headerArt: config.headerArt || 'rocket',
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

  const activeCaptchaProvider = (config.captchaProvider || 'hcaptcha') === 'turnstile' ? 'turnstile' : 'hcaptcha'
  const activeCaptchaSiteKey = activeCaptchaProvider === 'hcaptcha'
    ? (config.hcaptchaSiteKey || '').trim()
    : (config.turnstileSiteKey || '').trim()
  const activeCaptchaSecret = captchaSecrets[activeCaptchaProvider]

  const saveCaptchaSecret = async (): Promise<boolean> => {
    const trimmed = captchaSecretDraft.trim()
    if (trimmed.length < 10) {
      setCaptchaSecretError('Enter a valid secret key (at least 10 characters).')
      return false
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
      return true
    } catch (error) {
      setCaptchaSecretError(error instanceof Error ? error.message : 'Failed to save captcha secret key.')
      return false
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

  const moveCustomField = (index: number, direction: -1 | 1) => {
    const existing = [...(config.customFields || [])]
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= existing.length) return
    const [moved] = existing.splice(index, 1)
    existing.splice(targetIndex, 0, moved)
    setCustomFieldKeys((prev) => {
      const nextKeys = [...prev]
      const [movedKey] = nextKeys.splice(index, 1)
      nextKeys.splice(targetIndex, 0, movedKey)
      return nextKeys
    })
    updateConfig('customFields', existing)
  }

  const selectEmbedMode = (mode: EmbedMode) => {
    setConfig((current) => {
      const currentMode = current.embedMode || 'modal'
      if (currentMode === mode) return current
      return {
        ...current,
        embedMode: mode,
        target: isFloatingEmbedMode(mode) ? undefined : getDefaultWidgetTarget(mode, previewProjectKey),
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
      toast({ title: 'Latest saved feedbacks form loaded' })
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'The latest saved feedbacks form could not be loaded.')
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
      setSaveError('Review the highlighted feedbacks form field.')
      window.requestAnimationFrame(() => document.getElementById('primary-color-hex')?.focus())
      return false
    }
    const bgHex = config.backgroundColor?.trim() || ''
    if (bgHex && !HEX_COLOR_RE.test(bgHex)) {
      setActiveTab('design')
      setSaveError('Surface background color must be a valid hex value such as #FAF9F5.')
      window.requestAnimationFrame(() => document.getElementById('surface-bg-hex')?.focus())
      return false
    }
    if (config.headerArt === 'custom') {
      const artUrl = config.headerArtUrl?.trim() || ''
      let validArtUrl = false
      if (artUrl) {
        try {
          validArtUrl = new URL(artUrl).protocol === 'https:'
        } catch {
          validArtUrl = false
        }
      }
      if (!validArtUrl) {
        setActiveTab('design')
        setSaveError('Custom header artwork requires a valid https:// image URL.')
        window.requestAnimationFrame(() => document.getElementById('header-art-url')?.focus())
        return false
      }
    }
    if (config.customFields?.some((field) => !field.label.trim())) {
      setActiveTab('fields')
      setSaveError('Every custom field needs a label before saving.')
      return false
    }
    let secretReady = activeCaptchaSecret.configured
    if (captchaSecretDraft.trim().length > 0) {
      const savedSecret = await saveCaptchaSecret()
      if (!savedSecret) {
        setActiveTab('placement')
        setSaveError('Save a valid CAPTCHA secret key before publishing.')
        window.requestAnimationFrame(() => document.getElementById('captcha-secret-key')?.focus())
        return false
      }
      secretReady = true
    }
    if (config.requireCaptcha) {
      const managedActive =
        activeCaptchaProvider === 'hcaptcha' &&
        !activeCaptchaSiteKey &&
        captchaSecrets.managedHcaptchaAvailable
      if (!managedActive && (!activeCaptchaSiteKey || !secretReady)) {
        setActiveTab('placement')
        const missingMsg = !activeCaptchaSiteKey
          ? 'Enter your CAPTCHA site key (or leave blank with hCaptcha for Managed protection).'
          : 'Save your encrypted CAPTCHA secret key so server-side verification can succeed.'
        setCaptchaSecretError(missingMsg)
        setSaveError(missingMsg)
        window.requestAnimationFrame(() =>
          document.getElementById(!activeCaptchaSiteKey ? 'captcha-site-key' : 'captcha-secret-key')?.focus(),
        )
        return false
      }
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
              title: 'Feedbacks form already saved',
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
          setSaveError('The saved feedbacks form changed while this draft was open. Reload the saved settings, review them, then make your changes again.')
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
        title: 'Feedbacks form published',
        description: nextSavedConfig.embedMode === 'trigger'
          ? `Trigger selector: ${nextSavedConfig.target}.`
          : 'Synced to installed embeds.',
      })
      return true
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Feedbacks form settings could not be saved. Check your connection and try again.')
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
  const isFloatingButton = isFloatingEmbedMode(embedMode)
  const isInlineForm = embedMode === 'inline'
  const inlineHostMarkup = `<div data-feedbacks-host="${previewProjectKey}"></div>`
  const triggerSelector = runtimePreviewConfig.target || getDefaultWidgetTarget('trigger', previewProjectKey) || '#feedback-button'
  const triggerMarkup = triggerMarkupForSelector(triggerSelector)
  const activeTemplate = getFormTemplate(config.templateId)

  const studioTabs: Array<{
    id: DesignerTab
    step: number
    label: string
    badge?: string
    icon: React.ComponentType<{ className?: string }>
  }> = [
    { id: 'placement', step: 1, label: 'Placement', icon: MousePointerClick },
    { id: 'design', step: 2, label: 'Design', icon: Palette },
    { id: 'templates', step: 3, label: 'Templates', badge: String(FORM_TEMPLATES.length), icon: Sparkles },
    { id: 'fields', step: 4, label: 'Copy & Fields', badge: config.customFields?.length ? `+${config.customFields.length}` : undefined, icon: SlidersHorizontal },
  ]
  const currentStudioStepIndex = Math.max(0, studioTabs.findIndex((t) => t.id === activeTab))
  const prevStudioTab = currentStudioStepIndex > 0 ? studioTabs[currentStudioStepIndex - 1] : null
  const nextStudioTab = currentStudioStepIndex < studioTabs.length - 1 ? studioTabs[currentStudioStepIndex + 1] : null

  const handleSaveAndContinueTab = async (nextTabId: DesignerTab) => {
    if (hasUnsavedChanges) {
      const ok = await handleSave()
      if (!ok) return
    }
    setActiveTab(nextTabId)
  }

  return (
    <div className={hasUnsavedChanges ? 'space-y-4 pb-24' : 'space-y-4'}>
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
          <InfoTip
            label="Explain Form Designer"
            title="Design once, sync remotely without redeploying"
            description="Every placement mode, 8 surface styles (including Ultra Minimal), custom fields, radius, font, and trigger shortcut syncs over the air to your installed 20 KB widget."
            useCase="Prefer prompting? Your AI agent (Codex App, Claude Desktop, Claude Code, Cursor, Antigravity) can inspect or redesign this form via the configure_feedback_form MCP tool."
            agentPrompt="Use configure_feedback_form on feedbacks-dev MCP to switch our feedback form to the ultra-minimal style with compact density and a Shift+F keyboard shortcut."
          />
          <Badge variant={hasUnsavedChanges ? 'default' : 'secondary'} className="h-5 px-1.5 font-mono text-[10px]">
            {hasUnsavedChanges ? 'Unsaved' : 'Live'}
          </Badge>
          {lastSavedAt && !hasUnsavedChanges ? (
            <span className="inline-flex items-center gap-1 border border-live/40 bg-live/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-live">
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
            {nextStudioTab ? (
              <Button
                size="sm"
                onClick={() => void handleSaveAndContinueTab(nextStudioTab.id)}
                disabled={saving || Boolean(conflictingProject)}
              >
                {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Save &amp; next: {nextStudioTab.label}
              </Button>
            ) : (
              <Button size="sm" onClick={() => void handleSave()} disabled={saving || Boolean(conflictingProject)}>
                {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Save &amp; publish
              </Button>
            )}
          </div>
        ) : null}
      </header>

      {saveError && !hasUnsavedChanges && <FormErrorSummary>{saveError}</FormErrorSummary>}

      {/* Studio 2-Column Split Workspace - Starts IMMEDIATELY Above the Fold */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_440px]">
        {/* LEFT COLUMN: Tabbed Controls Studio */}
        <Card data-tour="widget-settings" className="min-w-0 overflow-visible bg-surface-soft/80 dark:bg-surface-canvas">
          {/* Studio Tab Bar - Recessed tactile segmented track */}
          <div className="border-b border-border bg-surface-raised/95 px-3 py-2.5">
            <div
              role="tablist"
              aria-label="Form designer sections"
              className="segmented-track grid w-full grid-cols-2 gap-1 sm:flex sm:gap-0 sm:overflow-x-auto"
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
                    className="segmented-item h-8 w-full min-w-0 justify-center gap-1 px-2 text-[11.5px] sm:w-auto sm:flex-auto sm:shrink-0"
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${selected ? 'text-lapis' : 'text-muted-foreground'}`} />
                    <span className="hidden font-mono text-[10px] opacity-60 2xl:inline">{tab.step}.</span>
                    <span>{tab.label}</span>
                    {tab.badge ? (
                      <span className={`hidden rounded-[4px] px-1 py-px font-mono text-[9.5px] sm:inline ${selected ? 'bg-surface-inset text-foreground' : 'bg-card/80 text-muted-foreground'}`}>
                        {tab.badge}
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>

          <CardContent className="p-5 sm:p-6">
            {/* TAB 1: DESIGN & VISUAL STYLE */}
            {activeTab === 'design' && (
              <div className="space-y-4">
                {/* Active Template Quick Switcher Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-border bg-card px-3.5 py-2.5 shadow-[var(--shadow-card)]">
                  <div className="flex min-w-0 items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-lapis" />
                    <p className="truncate text-xs font-medium text-foreground">
                      {activeTemplate ? `Template: ${activeTemplate.name}` : 'Custom configuration'}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveTab('templates')}
                    className="h-7 shrink-0 gap-1.5 text-xs"
                  >
                    Browse 12 templates
                  </Button>
                </div>

                {/* Zone 1: Brand Accent + Launcher Basics */}
                <section data-tour="widget-appearance" className="overflow-hidden rounded-lg border border-border border-l-2 border-l-lapis bg-card shadow-[var(--shadow-card)]">
                  <header className="flex items-center gap-2.5 border-b border-border/75 bg-surface-raised/80 px-4 py-2.5">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-inset text-lapis">
                      <Palette className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-xs font-semibold text-foreground">Brand accent &amp; launcher</h2>
                      <p className="text-[11px] text-muted-foreground">Primary button color, label, and corner placement.</p>
                    </div>
                  </header>
                  <div className="grid gap-4 p-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="primary-color" className="text-xs">Brand accent color</Label>
                      <div className="flex gap-2">
                        <label
                          htmlFor="primary-color"
                          title="Click to open color picker"
                          className="relative inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-lapis/70 focus-within:ring-2 focus-within:ring-ring/40"
                        >
                          <span
                            aria-hidden="true"
                            className="h-5 w-5 border border-foreground/20 shadow-inner"
                            style={{ backgroundColor: /^#[0-9a-f]{6}$/i.test(config.primaryColor || '') ? config.primaryColor : '#346BCB' }}
                          />
                          <Pipette className="h-3.5 w-3.5 text-muted-foreground" />
                          <span>Pick</span>
                          <input
                            type="color"
                            id="primary-color"
                            aria-label="Pick brand accent color"
                            value={/^#[0-9a-f]{6}$/i.test(config.primaryColor || '') ? config.primaryColor : '#346BCB'}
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
                      <div className="grid max-w-[180px] grid-cols-6 gap-1.5 pt-1">
                        {QUICK_COLOR_SWATCHES.map((hex) => {
                          const selected = (config.primaryColor || '').toLowerCase() === hex.toLowerCase()
                          return (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => updateConfig('primaryColor', hex)}
                              aria-label={`Set primary color ${hex}`}
                              aria-pressed={selected}
                              className={`flex h-6 w-6 cursor-pointer items-center justify-center border transition-transform hover:scale-110 ${
                                selected ? 'border-foreground ring-2 ring-ring/50' : 'border-foreground/20'
                              }`}
                              style={{ backgroundColor: hex }}
                            >
                              {selected && (
                                <Check
                                  className={`h-3 w-3 drop-shadow ${
                                    hex.toUpperCase() === '#F386A1' || hex.toUpperCase() === '#FBBF24'
                                      ? 'text-[#171923]'
                                      : 'text-[#FAF9F5]'
                                  }`}
                                />
                              )}
                            </button>
                          )
                        })}
                      </div>
                      <FieldError id="primary-color-error">{fieldErrors.primaryColor}</FieldError>
                    </div>

                    {isFloatingButton ? (
                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="button-text" className="text-xs">Launcher label</Label>
                          <Input
                            id="button-text"
                            value={config.buttonText || ''}
                            onChange={(e) => updateConfig('buttonText', e.target.value)}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="position-select" className="text-xs">
                            {config.embedMode === 'sidebar-tab' ? 'Screen edge' : 'Corner position'}
                          </Label>
                          <CustomSelect
                            id="position-select"
                            ariaLabel="Widget position"
                            value={
                              config.embedMode === 'sidebar-tab'
                                ? ((config.position || 'bottom-right').includes('left') ? 'bottom-left' : 'bottom-right')
                                : (config.position || 'bottom-right')
                            }
                            onChange={(nextPosition) => updateConfig('position', nextPosition)}
                            triggerClassName="h-10"
                            options={
                              config.embedMode === 'sidebar-tab'
                                ? [
                                    { value: 'bottom-right', label: 'Right edge' },
                                    { value: 'bottom-left', label: 'Left edge' },
                                  ]
                                : [
                                    { value: 'bottom-right', label: 'Bottom right' },
                                    { value: 'bottom-left', label: 'Bottom left' },
                                    { value: 'top-right', label: 'Top right' },
                                    { value: 'top-left', label: 'Top left' },
                                  ]
                            }
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center border border-border bg-surface-raised/50 p-3.5 text-xs leading-5 text-muted-foreground">
                        {isInlineForm
                          ? 'Inline mode renders directly inside your host element, so launcher label and corner position are not needed.'
                          : 'Custom trigger mode uses your own app button. Switch to Placement to edit your trigger selector.'}
                      </div>
                    )}
                  </div>
                </section>

                {/* Zone 2: Visual Surface Style + One-Click Dark / Custom Form Background */}
                {(() => {
                  const activePreset = config.stylePreset || 'rounded'
                  const isNaturallyDarkPreset = activePreset === 'dark' || activePreset === 'terminal'
                  const customSurfaceHex =
                    config.backgroundColor && HEX_COLOR_RE.test(config.backgroundColor)
                      ? config.backgroundColor
                      : null
                  const effectiveSurfaceHex =
                    customSurfaceHex ||
                    (activePreset === 'dark'
                      ? '#262B38'
                      : activePreset === 'terminal'
                        ? '#1C2026'
                        : activePreset === 'editorial'
                          ? '#F4F3EC'
                          : '#FAF9F5')
                  const isFormDark = !isLightHex(effectiveSurfaceHex)
                  const SURFACE_SWATCHES = [
                    { hex: '#FAF9F5', label: 'Warm paper' },
                    { hex: '#F2F0E6', label: 'Soft ivory' },
                    { hex: '#1F2430', label: 'Slate dark' },
                    { hex: '#18181B', label: 'Charcoal' },
                    { hex: '#141926', label: 'Deep navy' },
                    { hex: '#162220', label: 'Dark pine' },
                  ] as const

                  return (
                    <section className="overflow-hidden rounded-lg border border-border border-l-2 border-l-teal bg-card shadow-[var(--shadow-card)]">
                      <header className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/75 bg-surface-raised/80 px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-inset text-teal">
                            <Layers className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <h2 className="text-xs font-semibold text-foreground">Form surface styles</h2>
                            <p className="text-[11px] text-muted-foreground">Every style supports Light, one-click Dark, or a custom background color.</p>
                          </div>
                        </div>
                      </header>

                      {/* One-Click Form Surface Polarity + Custom Color Bar */}
                      <div className="flex flex-col gap-3 border-b border-border/75 bg-surface-soft/75 px-4 py-3 dark:bg-surface-inset/55">
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-foreground">Form background</span>
                            <div className="segmented-track" role="group" aria-label="Form background mode">
                              <button
                                type="button"
                                aria-pressed={!isFormDark}
                                onClick={() =>
                                  updateConfig(
                                    'backgroundColor',
                                    isNaturallyDarkPreset ? '#FAF9F5' : undefined,
                                  )
                                }
                                className="segmented-item h-7 px-2.5 text-xs"
                              >
                                <Sun className="h-3.5 w-3.5" />
                                <span>Light</span>
                              </button>
                              <button
                                type="button"
                                aria-pressed={isFormDark}
                                onClick={() =>
                                  updateConfig(
                                    'backgroundColor',
                                    isNaturallyDarkPreset ? undefined : '#1F2430',
                                  )
                                }
                                className="segmented-item h-7 px-2.5 text-xs"
                              >
                                <Moon className="h-3.5 w-3.5" />
                                <span>Dark</span>
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {SURFACE_SWATCHES.map((swatch) => {
                              const selected = effectiveSurfaceHex.toLowerCase() === swatch.hex.toLowerCase()
                              return (
                                <button
                                  key={swatch.hex}
                                  type="button"
                                  title={`${swatch.label} (${swatch.hex})`}
                                  aria-label={`Set form background to ${swatch.label}`}
                                  aria-pressed={selected}
                                  onClick={() => updateConfig('backgroundColor', swatch.hex)}
                                  className={`h-5 w-5 cursor-pointer rounded-[5px] border transition-transform hover:scale-110 ${
                                    selected ? 'border-lapis ring-2 ring-ring/45' : 'border-foreground/25'
                                  }`}
                                  style={{ backgroundColor: swatch.hex }}
                                />
                              )
                            })}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <label
                            htmlFor="surface-bg-picker"
                            className="relative inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-surface-overlay px-2 text-xs font-medium text-foreground transition-colors hover:border-lapis/60 dark:bg-surface-inset"
                          >
                            <span
                              aria-hidden="true"
                              className="h-4 w-4 rounded-[3px] border border-foreground/20"
                              style={{ backgroundColor: effectiveSurfaceHex }}
                            />
                            <Pipette className="h-3 w-3 text-muted-foreground" />
                            <span>Pick</span>
                            <input
                              id="surface-bg-picker"
                              type="color"
                              aria-label="Pick custom form background color"
                              value={/^#[0-9a-f]{6}$/i.test(effectiveSurfaceHex) ? effectiveSurfaceHex : '#FAF9F5'}
                              onChange={(e) => updateConfig('backgroundColor', e.target.value)}
                              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                            />
                          </label>
                          <Input
                            id="surface-bg-hex"
                            placeholder="Custom hex (e.g. #1F2430)"
                            aria-label="Custom form background hex"
                            value={config.backgroundColor || ''}
                            onChange={(e) => updateConfig('backgroundColor', e.target.value || undefined)}
                            className="h-8 max-w-[190px] font-mono text-xs"
                          />
                          {config.backgroundColor ? (
                            <button
                              type="button"
                              onClick={() => updateConfig('backgroundColor', undefined)}
                              className="cursor-pointer font-mono text-[11px] font-medium text-lapis hover:underline"
                            >
                              Reset
                            </button>
                          ) : (
                            <span className="font-mono text-[10.5px] text-muted-foreground">
                              Preset default ({effectiveSurfaceHex})
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid gap-2.5 p-4 sm:grid-cols-2">
                        {WIDGET_STYLE_PRESETS.map((preset) => {
                          const active = activePreset === preset.id
                          const isPresetDark = preset.id === 'dark' || preset.id === 'terminal'
                          const thumbUsesCustomDark = isFormDark && !isPresetDark
                          const thumbIsDark = isPresetDark || thumbUsesCustomDark
                          const thumbRadius =
                            preset.id === 'glass'
                              ? '8px'
                              : preset.id === 'rounded'
                                ? '6px'
                                : preset.id === 'minimal'
                                  ? '3px'
                                  : preset.id === 'ultra-minimal' || preset.id === 'editorial'
                                    ? '1px'
                                    : '0px'
                          const thumbBg =
                            preset.id === 'dark'
                              ? '#262B38'
                              : preset.id === 'terminal'
                                ? '#1C2026'
                                : customSurfaceHex && isFormDark
                                  ? customSurfaceHex
                                  : customSurfaceHex && !isFormDark
                                    ? customSurfaceHex
                                    : preset.id === 'editorial'
                                      ? '#F4F3EC'
                                      : preset.id === 'glass'
                                        ? 'rgba(250,249,245,0.78)'
                                        : '#FAF9F5'
                          const thumbBorder =
                            preset.id === 'sharp'
                              ? thumbIsDark ? '1.5px solid rgba(250,249,245,0.45)' : '1.5px solid #1E1E1E'
                              : preset.id === 'terminal'
                                ? '1px solid rgba(56,189,248,0.45)'
                                : thumbIsDark
                                  ? '1px solid #4A5265'
                                  : preset.id === 'editorial'
                                    ? '1px solid #D6D3C7'
                                    : '1px solid #CBD5E1'
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                setConfig((prev) => ({
                                  ...prev,
                                  stylePreset: preset.id as WidgetStylePreset,
                                  ...(preset.id === 'dark' || preset.id === 'terminal'
                                    ? { backgroundColor: undefined }
                                    : {}),
                                }))
                                setSaveError('')
                              }}
                              className={`group flex cursor-pointer items-start justify-between gap-3 rounded-lg border p-3 text-left transition-[background-color,border-color,color,box-shadow,transform] active:scale-[0.99] ${
                                active
                                  ? 'border-lapis bg-lapis-soft/55 ring-1 ring-lapis/25'
                                  : 'border-border bg-surface-soft/75 hover:border-lapis/55 hover:bg-lapis-soft/20 dark:bg-surface-inset/75'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    aria-hidden="true"
                                    className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
                                      active ? 'border-lapis bg-lapis' : 'border-muted-foreground/45 bg-background group-hover:border-lapis/70'
                                    }`}
                                  >
                                    {active ? <span className="h-1.5 w-1.5 rounded-full bg-[#FAF9F5]" /> : null}
                                  </span>
                                  <p className="text-xs font-semibold text-foreground">{preset.label}</p>
                                  {preset.id === 'ultra-minimal' && (
                                    <span className="rounded-[4px] border border-lapis/35 bg-lapis-soft px-1 font-mono text-[9px] font-semibold uppercase text-lapis">
                                      Clean
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{preset.description}</p>
                              </div>
                              <span
                                aria-hidden="true"
                                className="mt-0.5 flex h-9 w-12 shrink-0 flex-col justify-between p-1.5"
                                style={{
                                  borderRadius: thumbRadius,
                                  backgroundColor: thumbBg,
                                  border: thumbBorder,
                                  boxShadow:
                                    preset.id === 'minimal' || preset.id === 'ultra-minimal'
                                      ? 'none'
                                      : preset.id === 'sharp'
                                        ? thumbIsDark ? '2px 2px 0 rgba(149,185,248,0.35)' : '2px 2px 0 #1E1E1E'
                                        : '0 2px 5px rgba(15,23,42,0.08)',
                                }}
                              >
                                <span
                                  className="h-1 w-6"
                                  style={{
                                    borderRadius: preset.id === 'rounded' ? '2px' : '0px',
                                    backgroundColor: thumbIsDark ? '#CBD5E1' : '#334155',
                                  }}
                                />
                                {preset.id !== 'ultra-minimal' && (
                                  <span
                                    className="h-1 w-full opacity-50"
                                    style={{
                                      borderRadius: preset.id === 'rounded' ? '2px' : '0px',
                                      backgroundColor: thumbIsDark ? '#64748B' : '#94A3B8',
                                    }}
                                  />
                                )}
                                <span
                                  className="ml-auto h-1.5 w-4"
                                  style={{
                                    borderRadius: preset.id === 'rounded' ? '2px' : '0px',
                                    backgroundColor: preset.id === 'terminal' ? '#38BDF8' : '#3B76E1',
                                  }}
                                />
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </section>
                  )
                })()}

                {/* Zone 2B: Heavy Geometry, Typography & Behavior Overrides */}
                <section className="overflow-hidden rounded-lg border border-border border-l-2 border-l-live bg-card shadow-[var(--shadow-card)]">
                  <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-surface-raised/80 px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-inset text-emerald-700 dark:text-live">
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-xs font-semibold text-foreground">Deep surface &amp; trigger tuning</h2>
                        <p className="text-[11px] text-muted-foreground">Exact corner radius, font stack, density, dialog width, and hotkeys.</p>
                      </div>
                    </div>
                    <CopyButton
                      value="Use configure_feedback_form on feedbacks-dev MCP to customize my feedback form's stylePreset, borderRadiusPx, fontStyle, density, customFields, and openOnKey."
                      label="Copy AI Form Prompt"
                      copiedLabel="Prompt copied"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 font-mono text-[10.5px] text-lapis"
                    />
                  </header>
                  <div className="grid gap-3.5 p-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="radius-slider" className="text-xs">
                          Corner radius{' '}
                          <span className="font-mono text-[11px] text-muted-foreground">
                            ({typeof config.borderRadiusPx === 'number' ? `${config.borderRadiusPx}px` : 'preset'})
                          </span>
                        </Label>
                        {typeof config.borderRadiusPx === 'number' ? (
                          <button
                            type="button"
                            onClick={() => updateConfig('borderRadiusPx', undefined)}
                            className="font-mono text-[10.5px] text-lapis hover:underline"
                          >
                            Use preset
                          </button>
                        ) : null}
                      </div>
                      <input
                        id="radius-slider"
                        type="range"
                        min={0}
                        max={28}
                        step={1}
                        value={typeof config.borderRadiusPx === 'number' ? config.borderRadiusPx : 12}
                        onChange={(e) => updateConfig('borderRadiusPx', Number(e.target.value))}
                        className="mt-2 h-2 w-full cursor-pointer accent-primary"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="font-style-select" className="text-xs">Typography family</Label>
                      <CustomSelect
                        id="font-style-select"
                        ariaLabel="Form typography family"
                        value={config.fontStyle || 'inherit'}
                        onChange={(val) => updateConfig('fontStyle', val as WidgetConfig['fontStyle'])}
                        triggerClassName="h-9 text-xs"
                        options={[
                          { value: 'inherit', label: 'Inherit host app font' },
                          { value: 'sans', label: 'Clean UI Sans' },
                          { value: 'mono', label: 'Developer Monospace' },
                          { value: 'serif', label: 'Editorial Serif' },
                        ]}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="density-select" className="text-xs">Spacing density</Label>
                      <CustomSelect
                        id="density-select"
                        ariaLabel="Form spacing density"
                        value={config.density || 'default'}
                        onChange={(val) => updateConfig('density', val as WidgetConfig['density'])}
                        triggerClassName="h-9 text-xs"
                        options={[
                          { value: 'compact', label: 'Compact (tight & minimal)' },
                          { value: 'default', label: 'Balanced (default)' },
                          { value: 'spacious', label: 'Spacious (airy padding)' },
                        ]}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="modal-width-select" className="text-xs">Dialog width</Label>
                      <CustomSelect
                        id="modal-width-select"
                        ariaLabel="Form dialog width"
                        value={String(config.modalWidth || 440)}
                        onChange={(val) => updateConfig('modalWidth', Number(val))}
                        triggerClassName="h-9 text-xs"
                        options={[
                          { value: '380', label: 'Compact (380 px)' },
                          { value: '440', label: 'Standard (440 px)' },
                          { value: '500', label: 'Wide (500 px)' },
                          { value: '560', label: 'Expanded (560 px)' },
                        ]}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="open-hotkey" className="text-xs">Keyboard shortcut (optional)</Label>
                      <Input
                        id="open-hotkey"
                        placeholder="e.g. shift+f"
                        value={config.openOnKey || ''}
                        onChange={(e) => updateConfig('openOnKey', e.target.value || undefined)}
                        className="h-9 font-mono text-xs"
                      />
                    </div>
                  </div>
                </section>

                {/* Zone 3: Launcher Style, Icon & Header Artwork */}
                <section className="overflow-hidden rounded-lg border border-border border-l-2 border-l-purple bg-card shadow-[var(--shadow-card)]">
                  <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-surface-raised/80 px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-inset text-purple">
                        <Sparkles className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-xs font-semibold text-foreground">Launcher &amp; header artwork</h2>
                        <p className="text-[11px] text-muted-foreground">Shape, icon, and optional brand emblem inside the header.</p>
                      </div>
                    </div>
                    {isFloatingButton && (
                      <button
                        type="button"
                        onClick={() => setPreviewViewState(previewViewState === 'launcher' ? 'form' : 'launcher')}
                        className="font-mono text-[11px] font-medium text-lapis hover:underline"
                      >
                        {previewViewState === 'launcher' ? 'Show open form' : 'Preview launcher'}
                      </button>
                    )}
                  </header>
                  <div className="space-y-4 p-4">
                    {isFloatingButton && (
                      <div className="grid gap-3 2xl:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="launcher-style-picker" className="text-xs">Launcher button style</Label>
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
                                          ? `${config.primaryColor || '#2563EB'}33`
                                          : config.primaryColor || '#2563EB',
                                    borderColor:
                                      styleOpt.id === 'sharp'
                                        ? '#1E1E1E'
                                        : config.primaryColor || '#2563EB',
                                  }}
                                />
                              ),
                            }))}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="launcher-icon-picker" className="text-xs">Launcher icon</Label>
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
                    )}
                    {isFloatingButton && config.buttonStyle === 'icon' && (
                      <p className="text-[11px] text-muted-foreground">
                        {config.buttonIcon === 'none'
                          ? 'Compact icon mode uses the Chat Bubble fallback so the circular button stays visible.'
                          : 'Compact icon mode displays only this icon inside the circular floating button (with your label as hover tooltip and ARIA name).'}
                      </p>
                    )}
                    <div className="space-y-1.5">
                      <Label htmlFor="header-art-picker" className="text-xs">
                        Header artwork <span className="font-normal text-muted-foreground">· Optional</span>
                      </Label>
                      <VisualDropdown
                        id="header-art-picker"
                        label="Header artwork"
                        value={(config.headerArt || 'rocket') as WidgetHeaderArt}
                        onChange={(next) => updateConfig('headerArt', next)}
                        columns={2}
                        options={WIDGET_HEADER_ART_OPTIONS.map((art) => ({
                          id: art.id,
                          label: art.label,
                          description: art.description,
                          preview: renderHeaderArtGlyph(art.id, 'h-4 w-4'),
                        }))}
                      />
                    </div>
                    {config.headerArt === 'custom' && (
                      <div className="space-y-1.5">
                        <Label htmlFor="header-art-url" className="text-xs">Custom header image URL (HTTPS)</Label>
                        <Input
                          id="header-art-url"
                          placeholder="https://example.com/logo-mark.png"
                          value={config.headerArtUrl || ''}
                          onChange={(e) => updateConfig('headerArtUrl', e.target.value)}
                        />
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* TAB 2: CURATED FORM TEMPLATES (Right Beside Live Preview!) */}
            {activeTab === 'templates' && (
              <CustomizeTemplatesTab
                config={config}
                templateCategory={templateCategory}
                setTemplateCategory={setTemplateCategory}
                onApplyTemplate={applyFormTemplate}
              />
            )}

            {/* TAB 3: COPY, OPTIONAL FIELDS & CUSTOM FIELDS BUILDER - 4 Color-Coded Visual Zones */}
            {activeTab === 'fields' && (() => {
              const builtInToggles = [
                ['enableType', 'Type picker', 'Bug, Idea, Praise, Question'],
                ['enableRating', 'Rating stars (1–5)', 'Quick satisfaction pulse'],
                ['enableScreenshot', 'Screenshot capture', 'Viewport capture or upload'],
                ['requireEmail', 'Require email', 'Make email mandatory'],
              ] as const
              const enabledCount = builtInToggles.filter(([key]) => Boolean(config[key])).length

              return (
                <div className="space-y-4">
                  {/* ZONE 1: Header & Prompt Copy (Lapis Blue) */}
                  <section
                    data-tour="widget-content"
                    className="overflow-hidden rounded-lg border border-border border-l-2 border-l-lapis bg-card shadow-[var(--shadow-card)]"
                  >
                    <header className="flex items-center gap-2.5 border-b border-border/75 bg-surface-raised/80 px-4 py-2.5">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-inset text-lapis">
                        <MessageSquareText className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-xs font-semibold text-foreground">Header &amp; prompt copy</h2>
                        <p className="text-[11px] text-muted-foreground">What users read before typing their message.</p>
                      </div>
                    </header>
                    <div className="grid gap-3.5 p-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="form-title" className="text-xs text-muted-foreground">Form title</Label>
                        <Input
                          id="form-title"
                          value={config.formTitle || ''}
                          onChange={(e) => updateConfig('formTitle', e.target.value)}
                          className="bg-card dark:bg-surface-inset"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="form-subtitle" className="text-xs text-muted-foreground">Form subtitle</Label>
                        <Input
                          id="form-subtitle"
                          value={config.formSubtitle || ''}
                          onChange={(e) => updateConfig('formSubtitle', e.target.value)}
                          placeholder="Help us improve by sharing your thoughts"
                          className="bg-card dark:bg-surface-inset"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="message-label" className="text-xs text-muted-foreground">Message label</Label>
                        <Input
                          id="message-label"
                          value={config.messageLabel || ''}
                          onChange={(e) => updateConfig('messageLabel', e.target.value)}
                          placeholder="Your feedback"
                          className="bg-card dark:bg-surface-inset"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="submit-button-text" className="text-xs text-muted-foreground">Submit button text</Label>
                        <Input
                          id="submit-button-text"
                          value={config.submitButtonText || ''}
                          onChange={(e) => updateConfig('submitButtonText', e.target.value)}
                          placeholder="Send Feedback"
                          className="bg-card dark:bg-surface-inset"
                        />
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="msg-placeholder" className="text-xs text-muted-foreground">Message placeholder</Label>
                        <Input
                          id="msg-placeholder"
                          value={config.messagePlaceholder || ''}
                          onChange={(e) => updateConfig('messagePlaceholder', e.target.value)}
                          className="bg-card dark:bg-surface-inset"
                        />
                      </div>
                    </div>
                  </section>

                  {/* ZONE 2: Post-Submit Confirmation (Live Green) */}
                  <section className="overflow-hidden rounded-lg border border-border border-l-2 border-l-live bg-card shadow-[var(--shadow-card)]">
                    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-surface-raised/80 px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-inset text-emerald-700 dark:text-live">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <h2 className="text-xs font-semibold text-foreground">Post-submit confirmation</h2>
                          <p className="text-[11px] text-muted-foreground">Shown right after a visitor sends feedback.</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewViewState(previewViewState === 'success' ? 'form' : 'success')}
                        className="font-mono text-[11px] font-medium text-emerald-700 hover:underline dark:text-live"
                      >
                        {previewViewState === 'success' ? 'Back to form' : 'Preview success'}
                      </button>
                    </header>
                    <div className="grid gap-3.5 p-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="success-title" className="text-xs text-muted-foreground">Success heading</Label>
                        <Input
                          id="success-title"
                          value={config.successTitle || ''}
                          onChange={(e) => updateConfig('successTitle', e.target.value)}
                          placeholder="Thank you!"
                          className="bg-card dark:bg-surface-inset"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="success-desc" className="text-xs text-muted-foreground">Success message</Label>
                        <Input
                          id="success-desc"
                          value={config.successDescription || ''}
                          onChange={(e) => updateConfig('successDescription', e.target.value)}
                          placeholder="Your feedback has been sent successfully."
                          className="bg-card dark:bg-surface-inset"
                        />
                      </div>
                    </div>
                  </section>

                  {/* ZONE 3: Built-in Fields (Teal) - Interactive ON/OFF Toggle Cards */}
                  <section className="overflow-hidden rounded-lg border border-border border-l-2 border-l-teal bg-card shadow-[var(--shadow-card)]">
                    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-surface-raised/80 px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-inset text-teal">
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <h2 className="text-xs font-semibold text-foreground">Built-in fields</h2>
                          <p className="text-[11px] text-muted-foreground">Keep required fields minimal so more users reply.</p>
                        </div>
                      </div>
                      <span className="rounded-md bg-surface-inset px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                        {enabledCount}/4 enabled
                      </span>
                    </header>
                    <div className="grid gap-2.5 p-4 sm:grid-cols-2">
                      {builtInToggles.map(([key, label, hint]) => {
                        const checked = Boolean(config[key])
                        return (
                          <label
                            key={key}
                            className={`flex cursor-pointer items-center justify-between gap-3 border p-3 transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1 focus-within:ring-offset-background ${
                              checked
                                ? 'border-lapis/55 bg-lapis-soft/35'
                                : 'border-border/80 bg-surface-soft/65 hover:border-border hover:bg-surface-raised/70 dark:bg-surface-inset/60'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => updateConfig(key, e.target.checked)}
                              className="sr-only"
                            />
                            <span className="min-w-0">
                              <span className="block text-xs font-semibold text-foreground">{label}</span>
                              <span className="block text-[11px] text-muted-foreground">{hint}</span>
                            </span>
                            <span
                              aria-hidden="true"
                              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
                                checked ? 'border-primary bg-primary' : 'border-border bg-surface-raised'
                              }`}
                            >
                              <span
                                className={`h-3.5 w-3.5 rounded-full bg-[#FAF9F5] shadow-sm transition-transform duration-150 ease-out ${
                                  checked ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </span>
                          </label>
                        )
                      })}
                    </div>
                  </section>

                  {/* ZONE 4: Custom Fields Builder (Purple, Progressive Disclosure) */}
                  <details
                    open={(config.customFields?.length || 0) > 0}
                    className="group overflow-hidden rounded-lg border border-border border-l-2 border-l-purple bg-card shadow-[var(--shadow-card)]"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 bg-surface-raised/80 px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-inset text-purple">
                          <Layers className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <span className="block text-xs font-semibold text-foreground">
                            Custom fields · {config.customFields?.length || 0}/3
                          </span>
                          <span className="block text-[11px] text-muted-foreground">Optional structured dropdown, text, or checkbox inputs.</span>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] font-medium text-lapis">
                        <span className="group-open:hidden">Configure</span>
                        <span className="hidden group-open:inline">Hide</span>
                      </span>
                    </summary>
                    <CustomizeCustomFieldsBody
                      customFields={config.customFields || []}
                      customFieldKeys={customFieldKeys}
                      savedFieldIds={savedCustomFieldIds}
                      onAddField={addCustomField}
                      onUpdateField={updateCustomField}
                      onMoveField={moveCustomField}
                      onRemoveField={removeCustomField}
                    />
                  </details>
                </div>
              )
            })()}

            {/* TAB 1: PLACEMENT & ANTI-SPAM PROTECTION */}
            {activeTab === 'placement' && (
              <div className="space-y-4">
                <CustomizePlacementSection
                  embedMode={embedMode}
                  config={config}
                  previewBackdrop={previewBackdrop}
                  isFloatingButton={isFloatingButton}
                  isInlineForm={isInlineForm}
                  inlineHostMarkup={inlineHostMarkup}
                  triggerSelector={triggerSelector}
                  triggerMarkup={triggerMarkup}
                  onSelectMode={selectEmbedMode}
                  onUpdateConfig={updateConfig}
                  onContinueToDesign={() => setActiveTab('design')}
                />

                {/* Anti-Spam / Human Verification & Origin Security (progressive disclosure) */}
                <details
                  open={Boolean(config.requireCaptcha)}
                  data-tour="widget-protection"
                  className="group overflow-hidden rounded-lg border border-border bg-card shadow-[var(--shadow-card)]"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 bg-surface-raised/80 px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised">
                    <span className="flex items-center gap-2.5">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-inset text-amber-600 dark:text-amber-400">
                        <ShieldCheck className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-xs font-semibold">
                        Advanced anti-spam &amp; origin security{' '}
                        <span className="font-normal text-muted-foreground">· Optional</span>
                      </span>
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
                            <CustomSelect
                              id="captcha-provider"
                              ariaLabel="Provider"
                              size="lg"
                              value={activeCaptchaProvider}
                              onChange={(next) => {
                                updateConfig('captchaProvider', next)
                                setCaptchaSecretDraft('')
                                setCaptchaSecretError('')
                              }}
                              options={[
                                { value: 'hcaptcha', label: 'hCaptcha (Managed available)' },
                                { value: 'turnstile', label: 'Cloudflare Turnstile (BYO)' },
                              ]}
                            />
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

            {/* Guided Step Navigation Bar */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
              {prevStudioTab ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={saving}
                  onClick={() => setActiveTab(prevStudioTab.id)}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  &larr; Back to {prevStudioTab.label}
                </Button>
              ) : (
                <span className="font-mono text-[11px] text-muted-foreground">
                  Step {currentStudioStepIndex + 1} of {studioTabs.length}
                </span>
              )}

              {nextStudioTab ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={saving || Boolean(conflictingProject)}
                  onClick={() => void handleSaveAndContinueTab(nextStudioTab.id)}
                  className="text-xs"
                >
                  {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  {hasUnsavedChanges ? `Save & next: ${nextStudioTab.label}` : `Next: ${nextStudioTab.label}`} &rarr;
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled={saving || !hasUnsavedChanges || Boolean(conflictingProject)}
                  onClick={() => void handleSave()}
                  className="text-xs"
                >
                  {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  {hasUnsavedChanges ? 'Save & publish' : 'All steps published'}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* RIGHT COLUMN: Sticky Interactive Preview Studio (Clears 44px Topbar with xl:top-14) */}
        <CustomizePreviewPane
          config={config}
          canRemoveBranding={canRemoveBranding}
          previewViewState={previewViewState}
          setPreviewViewState={setPreviewViewState}
          previewBackdrop={previewBackdrop}
          setPreviewBackdrop={setPreviewBackdrop}
          previewViewport={previewViewport}
          setPreviewViewport={setPreviewViewport}
        />
      </div>

      {/* Unsaved Draft Action Bar */}
      {hasUnsavedChanges && (
        <div className="sticky bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 border border-lapis/50 bg-card p-3.5 shadow-[var(--shadow-float)]">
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
              <p className="text-sm font-semibold text-foreground">
                {nextStudioTab
                  ? `Step ${currentStudioStepIndex + 1} of ${studioTabs.length} · Save step changes`
                  : 'Publish remote changes'}
              </p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                Changed: {changedFieldsSummary}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {nextStudioTab ? (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleSave}
                    disabled={saving || Boolean(conflictingProject)}
                  >
                    Save
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => void handleSaveAndContinueTab(nextStudioTab.id)}
                    disabled={saving || Boolean(conflictingProject)}
                  >
                    {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                    Save &amp; next: {nextStudioTab.label} &rarr;
                  </Button>
                </>
              ) : (
                <Button size="sm" onClick={handleSave} disabled={saving || Boolean(conflictingProject)}>
                  {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  Save &amp; publish
                </Button>
              )}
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
