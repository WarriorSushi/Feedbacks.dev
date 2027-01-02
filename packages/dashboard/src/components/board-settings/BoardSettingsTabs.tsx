'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Loader2,
  PanelsTopLeft,
  Rocket,
} from 'lucide-react'
import type { BoardReport, Project } from '@/lib/types'
import {
  DEFAULT_BOARD_COVER_PRESET,
  type BoardAnnouncement,
  type BoardBranding,
} from '@/lib/public-board'
import { Button } from '@/components/ui/button'
import { CopyButton } from '@/components/copy-button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { InfoTip } from '@/components/ui/info-tip'
import { UnsavedChangesGuard } from '@/components/unsaved-changes-guard'
import { FormErrorSummary } from '@/components/ui/field-error'
import { toast } from '@/hooks/use-toast'
import { getMarketingOrigin } from '@/lib/domain-routing'
import { readErrorMessage, readFieldErrors, type FieldErrors } from '@/lib/form-errors'
import { BoardVisualCanvas, type VisualBoardSection } from './BoardVisualCanvas'
import { BoardVisualInspector, type BoardInspectorSettings } from './BoardVisualInspector'
import { BoardManageView } from './BoardManageView'

interface BoardStats {
  followerCount: number
  watchCount: number
  openReportCount: number
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function createDefaultSettings(project: Project): BoardInspectorSettings {
  return {
    enabled: false,
    slug: slugify(project.name),
    display_name: project.name,
    title: `${project.name} Feedbacks`,
    description: 'Share an idea, vote, and see what the team says.',
    show_types: ['idea', 'bug'],
    allow_submissions: true,
    require_email_to_vote: false,
    custom_css: '',
    branding: {
      visibility: 'public',
      directoryOptIn: true,
      accentColor: '#346BCB',
      logoEmoji: '◦',
      coverType: 'preset',
      coverPreset: DEFAULT_BOARD_COVER_PRESET,
      cardDensity: 'compact',
      showChangelogTab: true,
      heroEyebrow: 'Public roadmap',
      heroTitle: `Help shape ${project.name}`,
      heroDescription: 'Vote on requests, suggest ideas, and see what ships next.',
      tagline: 'Your ideas help us build better.',
      categories: [],
      emptyStateTitle: 'No requests yet',
      emptyStateDescription: 'Be the first to share an idea or bug.',
    },
    announcements: [],
  }
}

function createAnnouncement(): BoardAnnouncement {
  return {
    id: typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `announcement-${Math.random().toString(36).slice(2, 9)}`,
    title: '',
    body: '',
    publishedAt: new Date().toISOString().slice(0, 10),
    href: '',
  }
}

interface BoardSettingsTabsProps {
  project: Project
}

export function BoardSettingsTabs({ project }: BoardSettingsTabsProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const panelParam = searchParams.get('panel')
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState('')
  const [reloadKey, setReloadKey] = React.useState(0)
  const [saving, setSaving] = React.useState(false)
  const [viewMode, setViewMode] = React.useState<'designer' | 'manage'>(() =>
    panelParam === 'manage' ? 'manage' : 'designer',
  )
  const [activeSection, setActiveSection] = React.useState<VisualBoardSection>(() => {
    if (panelParam === 'blocks' || panelParam === 'hero' || panelParam === 'cover' || panelParam === 'access') {
      return panelParam
    }
    return 'blocks'
  })

  const selectSection = React.useCallback((next: VisualBoardSection) => {
    setViewMode('designer')
    setActiveSection(next)
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      params.set('panel', next)
      window.history.replaceState(null, '', `${pathname}?${params.toString()}`)
      window.dispatchEvent(new CustomEvent('feedbacks:board-panel-change', { detail: { panel: next } }))
    }
  }, [pathname])

  const selectViewMode = React.useCallback((nextMode: 'designer' | 'manage') => {
    setViewMode(nextMode)
    const nextPanel = nextMode === 'manage' ? 'manage' : activeSection
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      params.set('panel', nextPanel)
      window.history.replaceState(null, '', `${pathname}?${params.toString()}`)
      window.dispatchEvent(new CustomEvent('feedbacks:board-panel-change', { detail: { panel: nextPanel } }))
    }
  }, [activeSection, pathname])

  React.useEffect(() => {
    if (panelParam === 'manage') {
      setViewMode('manage')
      return
    }
    if (panelParam === 'hero' || panelParam === 'cover' || panelParam === 'blocks' || panelParam === 'access') {
      setViewMode('designer')
      setActiveSection(panelParam)
    }
  }, [panelParam])

  React.useEffect(() => {
    const onPanelSelect = (event: Event) => {
      const panel = (event as CustomEvent<{ panel?: string }>).detail?.panel
      if (panel === 'manage') {
        setViewMode('manage')
        return
      }
      if (panel === 'blocks' || panel === 'hero' || panel === 'cover' || panel === 'access') {
        setViewMode('designer')
        setActiveSection(panel)
      }
    }
    window.addEventListener('feedbacks:board-panel-select', onPanelSelect)
    return () => window.removeEventListener('feedbacks:board-panel-select', onPanelSelect)
  }, [])
  const [settings, setSettings] = React.useState<BoardInspectorSettings>(createDefaultSettings(project))
  const [savedSettings, setSavedSettings] = React.useState<BoardInspectorSettings>(createDefaultSettings(project))
  const [justPublished, setJustPublished] = React.useState(false)
  const [reports, setReports] = React.useState<BoardReport[]>([])
  const [stats, setStats] = React.useState<BoardStats>({ followerCount: 0, watchCount: 0, openReportCount: 0 })
  const [reportBusyId, setReportBusyId] = React.useState<string | null>(null)
  const [saveError, setSaveError] = React.useState('')
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({})
  const slugManuallyEdited = React.useRef(false)

  React.useEffect(() => {
    async function load() {
      setLoading(true)
      setLoadError('')
      try {
        const response = await fetch(`/api/projects/${project.id}/board`, { cache: 'no-store' })
        const data = await response.json().catch(() => null)

        if (!response.ok) {
          setLoadError(readErrorMessage(data, 'Board settings could not be loaded. Check your connection and try again.'))
          return
        }

        if (data?.board) {
          const defaults = createDefaultSettings(project)
          const loaded: BoardInspectorSettings = {
            id: data.board.id,
            enabled: data.board.enabled,
            slug: data.board.slug,
            display_name: data.board.display_name || '',
            title: data.board.title || '',
            description: data.board.description || '',
            show_types: data.board.show_types || ['idea', 'bug'],
            allow_submissions: data.board.allow_submissions,
            require_email_to_vote: data.board.require_email_to_vote,
            custom_css: data.board.custom_css || '',
            branding: {
              ...defaults.branding,
              ...data.board.profile,
            },
            announcements: data.board.announcements || [],
          }
          setSettings(loaded)
          setSavedSettings(loaded)
          setReports(data.reports || [])
          setStats(data.stats || { followerCount: 0, watchCount: 0, openReportCount: 0 })

          if (data.board.slug) {
            slugManuallyEdited.current = true
          }
        }
      } catch {
        setLoadError('Board settings could not be loaded. Check your connection and try again.')
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [project, reloadKey])

  const boardOrigin = typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname)
    ? window.location.origin
    : getMarketingOrigin()
  const boardUrl = `${boardOrigin}/p/${settings.slug}`
  const isLegacyPrivate = settings.branding.visibility === 'private'
  const isListed = (settings.branding.visibility || 'public') === 'public' && settings.branding.directoryOptIn !== false
  const canOpenBoard = settings.enabled && !isLegacyPrivate

  const updateSettings = (patch: Partial<BoardInspectorSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }))
    setFieldErrors((current) => {
      const next = { ...current }
      Object.keys(patch).forEach((key) => { delete next[key] })
      return next
    })
  }

  const updateBranding = (patch: Partial<BoardBranding>) => {
    setSettings((prev) => ({
      ...prev,
      branding: { ...prev.branding, ...patch },
    }))
  }

  const persistSettings = async (
    nextSettings: BoardInspectorSettings,
    successTitle = 'Public board updated',
  ): Promise<boolean> => {
    setSaving(true)
    setSaveError('')
    setFieldErrors({})

    try {
      const response = await fetch(`/api/projects/${project.id}/board`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: nextSettings.id,
          enabled: nextSettings.enabled,
          slug: nextSettings.slug,
          display_name: nextSettings.display_name,
          title: nextSettings.title,
          description: nextSettings.description,
          show_types: nextSettings.show_types,
          allow_submissions: nextSettings.allow_submissions,
          require_email_to_vote: nextSettings.require_email_to_vote,
          custom_css: nextSettings.custom_css,
          branding: {
            ...nextSettings.branding,
            displayName: nextSettings.display_name,
          },
          announcements: nextSettings.announcements,
        }),
      })
      const payload = await response.json().catch(() => null)

      if (!response.ok) {
        const nextFieldErrors = readFieldErrors(payload)
        setFieldErrors(nextFieldErrors)
        setSaveError(readErrorMessage(payload, 'Board settings could not be saved. Check your connection and try again.'))
        if (nextFieldErrors.slug || nextFieldErrors.display_name || nextFieldErrors.websiteUrl || nextFieldErrors.accentColor) {
          setActiveSection('hero')
        } else if (nextFieldErrors.custom_css) {
          setActiveSection('access')
        }
        return false
      }

      if (payload?.board) {
        const defaults = createDefaultSettings(project)
        const updated: BoardInspectorSettings = {
          id: payload.board.id,
          enabled: payload.board.enabled,
          slug: payload.board.slug,
          display_name: payload.board.display_name || '',
          title: payload.board.title || '',
          description: payload.board.description || '',
          show_types: payload.board.show_types || ['idea', 'bug'],
          allow_submissions: payload.board.allow_submissions,
          require_email_to_vote: payload.board.require_email_to_vote,
          custom_css: payload.board.custom_css || '',
          branding: {
            ...defaults.branding,
            ...payload.board.profile,
          },
          announcements: payload.board.announcements || [],
        }
        setSettings(updated)
        setSavedSettings(updated)
        setReports(payload.reports || [])
        setStats(payload.stats || { followerCount: 0, watchCount: 0, openReportCount: 0 })
      }

      toast({ title: successTitle })
      return true
    } catch {
      setSaveError('Board settings could not be saved. Check your connection and try again.')
      return false
    } finally {
      setSaving(false)
    }
  }

  const handleSave = async (): Promise<boolean> => persistSettings(settings)

  const BOARD_STEP_ORDER: ReadonlyArray<{ id: VisualBoardSection; label: string }> = [
    { id: 'blocks', label: 'Blocks' },
    { id: 'hero', label: 'Hero' },
    { id: 'cover', label: 'Cover' },
    { id: 'access', label: 'Access' },
  ]
  const currentBoardStepIndex = Math.max(0, BOARD_STEP_ORDER.findIndex((s) => s.id === activeSection))
  const nextBoardStep = currentBoardStepIndex < BOARD_STEP_ORDER.length - 1
    ? BOARD_STEP_ORDER[currentBoardStepIndex + 1]
    : null

  const handleSaveAndContinue = async (nextSection: VisualBoardSection) => {
    if (isDirty) {
      const saved = await persistSettings(settings, 'Step saved')
      if (!saved) return
    }
    selectSection(nextSection)
  }

  const handleFinalPublish = async () => {
    if (!canOpenBoard) {
      await handleEnableAndSave()
    } else {
      await handleSave()
    }
  }

  const handleEnableAndSave = async () => {
    const nextSettings = {
      ...settings,
      enabled: true,
      branding: {
        ...settings.branding,
        visibility: isListed ? ('public' as const) : ('unlisted' as const),
      },
    }
    setSettings(nextSettings)
    await persistSettings(nextSettings, 'Public board published')
    setJustPublished(true)
  }

  const isDirty = React.useMemo(
    () => JSON.stringify(settings) !== JSON.stringify(savedSettings),
    [savedSettings, settings],
  )

  const handleSaveRef = React.useRef(handleSave)
  handleSaveRef.current = handleSave

  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        if (!isDirty || saving) return
        event.preventDefault()
        void handleSaveRef.current()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isDirty, saving])

  const updateAnnouncement = (index: number, patch: Partial<BoardAnnouncement>) => {
    const nextAnnouncements = [...settings.announcements]
    nextAnnouncements[index] = { ...nextAnnouncements[index], ...patch }
    setSettings((prev) => ({ ...prev, announcements: nextAnnouncements }))
  }

  const addAnnouncement = () => {
    setSettings((prev) => ({
      ...prev,
      announcements: [...prev.announcements, createAnnouncement()],
    }))
    selectSection('blocks')
  }

  const removeAnnouncement = (index: number) => {
    setSettings((prev) => ({
      ...prev,
      announcements: prev.announcements.filter((_, currentIndex) => currentIndex !== index),
    }))
  }

  const updateReportStatus = async (reportId: string, status: BoardReport['status']) => {
    setReportBusyId(reportId)

    const response = await fetch(`/api/projects/${project.id}/board/reports/${reportId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    const payload = await response.json().catch(() => null)

    if (!response.ok || !payload?.report) {
      toast({
        title: 'Failed to update report',
        description: payload?.error || 'Please try again.',
        variant: 'destructive',
      })
      setReportBusyId(null)
      return
    }

    setReports((prev) => prev.map((report) => (
      report.id === reportId
        ? payload.report as BoardReport
        : report
    )))
    setStats((prev) => {
      const current = reports.find((report) => report.id === reportId)
      const closesOpen = current?.status === 'open' && status !== 'open'
      const reopens = current?.status !== 'open' && status === 'open'
      return {
        ...prev,
        openReportCount: closesOpen
          ? Math.max(0, prev.openReportCount - 1)
          : reopens
            ? prev.openReportCount + 1
            : prev.openReportCount,
      }
    })
    toast({ title: 'Report updated' })
    setReportBusyId(null)
  }

  if (loading) {
    return (
      <div className="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)] 2xl:grid-cols-[430px_minmax(0,1fr)]">
        <Skeleton className="h-[560px] w-full" />
        <Skeleton className="h-[560px] w-full" />
      </div>
    )
  }

  if (loadError) {
    return (
      <Card>
        <CardHeader>
          <p className="text-lg font-semibold text-foreground">Board studio is unavailable</p>
          <p role="alert" className="mt-2 text-sm text-destructive">{loadError}</p>
        </CardHeader>
        <CardContent><Button onClick={() => setReloadKey((value) => value + 1)}>Try again</Button></CardContent>
      </Card>
    )
  }

  return (
    <div className={isDirty || saveError ? 'space-y-4 pb-20' : 'space-y-4'}>
      <UnsavedChangesGuard
        isDirty={isDirty}
        saving={saving}
        onSave={handleSave}
        onDiscard={() => {
          setSettings(savedSettings)
          setSaveError('')
          setFieldErrors({})
        }}
      />

      {/* Compact 1-Row Floating Visual Page Builder Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 shadow-[var(--shadow-card)]">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            {viewMode === 'manage' ? 'Manage Public Board' : 'Board Designer'}
          </h1>
          <InfoTip
            label="Explain Board Designer"
            title="Design & manage your public feedbacks page"
            description="Use Board Designer to style Blocks, Hero, Cover, and Access with a live preview on the right. Switch to Manage to review upvotes, change post statuses, reply publicly, and publish Inbox feedbacks."
            useCase="Toggle Desktop/Mobile and Light/Dark previews in real time, or let your AI agent style the board via configure_public_board."
            agentPrompt="Use configure_public_board on feedbacks-dev MCP to enable our public board, set cover_preset to art-venice-canal (or art-school-of-athens), and set card_density to compact."
          />
          <div role="tablist" aria-label="Board workspace mode" className="segmented-track ml-1">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'designer'}
              onClick={() => selectViewMode('designer')}
              className="segmented-item h-7 px-2.5 text-[11px]"
            >
              Board Designer
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'manage'}
              onClick={() => selectViewMode('manage')}
              className="segmented-item h-7 px-2.5 text-[11px]"
            >
              Manage
            </button>
          </div>
          <Badge variant={canOpenBoard ? 'secondary' : 'outline'} className="h-5 px-1.5 font-mono text-[10px]">
            {canOpenBoard ? 'Published' : 'Draft'}
          </Badge>
          {isDirty ? (
            <Badge
              variant="outline"
              className="h-5 border-amber-500/45 bg-amber-500/12 px-1.5 font-mono text-[10px] text-amber-800 dark:text-amber-300"
            >
              Unsaved
            </Badge>
          ) : null}
          <Badge variant="outline" className="h-5 px-1.5 font-mono text-[10px]">
            {isListed ? 'Listed' : 'Unlisted'}
          </Badge>
          <span className="hidden h-3.5 w-px bg-border sm:inline-block" aria-hidden="true" />
          <span className="hidden font-mono text-[11px] tabular-nums text-muted-foreground md:inline">
            {stats.followerCount} {stats.followerCount === 1 ? 'follower' : 'followers'} · {stats.watchCount} {stats.watchCount === 1 ? 'watch' : 'watches'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isDirty && canOpenBoard ? (
            <Button size="sm" onClick={() => void handleSave()} disabled={saving} className="h-8 text-xs">
              {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Save changes
            </Button>
          ) : null}
          <Button variant="ghost" size="sm" asChild className="h-8 text-xs">
            <a href="/boards" target="_blank" rel="noopener noreferrer">
              <PanelsTopLeft className="mr-1.5 h-3.5 w-3.5" />
              Directory
            </a>
          </Button>
          <CopyButton value={boardUrl} label="Copy link" copiedLabel="Copied" variant="outline" size="sm" className="h-8 text-xs" disabled={!settings.slug} />
          {canOpenBoard ? (
            <Button variant="outline" size="sm" asChild className="h-8 text-xs">
              <a href={boardUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                Open live
              </a>
            </Button>
          ) : viewMode === 'designer' && nextBoardStep ? (
            <Button size="sm" onClick={() => void handleSaveAndContinue(nextBoardStep.id)} disabled={saving} className="h-8 text-xs">
              {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              {isDirty ? `Save & next: ${nextBoardStep.label}` : `Next: ${nextBoardStep.label}`}
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button size="sm" onClick={() => void handleEnableAndSave()} disabled={saving} className="h-8 text-xs">
              {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Rocket className="mr-1.5 h-3.5 w-3.5" />}
              Publish page
            </Button>
          )}
        </div>
      </header>

      {justPublished && canOpenBoard ? (
        <div role="status" className="flex flex-col gap-3 border border-live/45 bg-live/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-live" />
            <div>
              <p className="text-xs font-semibold text-foreground">Your public board is live!</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Share the link or mark items public from your Inbox so customers can upvote.
              </p>
            </div>
          </div>
          <Button asChild size="sm" className="h-8 text-xs">
            <Link href={`/feedback?projectId=${encodeURIComponent(project.id)}`}>
              Go to Inbox
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      ) : null}

      {viewMode === 'manage' ? (
        <BoardManageView
          projectId={project.id}
          boardUrl={boardUrl}
          canOpenBoard={canOpenBoard}
          followerCount={stats.followerCount}
          watchCount={stats.watchCount}
          reports={reports}
          reportBusyId={reportBusyId}
          openReportCount={stats.openReportCount}
          onReportStatusUpdate={updateReportStatus}
          onSwitchToDesigner={() => selectViewMode('designer')}
        />
      ) : (
      /* 2-Column Live Visual Page Builder: Inspector Left + Live Preview Canvas Right */
      <div className="grid items-start gap-5 lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)] 2xl:grid-cols-[430px_minmax(0,1fr)]">
        <BoardVisualInspector
          projectId={project.id}
          activeSection={activeSection}
          onSelectSection={selectSection}
          settings={settings}
          onSettingsChange={updateSettings}
          onBrandingChange={updateBranding}
          onAnnouncementUpdate={updateAnnouncement}
          onAnnouncementAdd={addAnnouncement}
          onAnnouncementRemove={removeAnnouncement}
          slugManuallyEdited={slugManuallyEdited}
          reports={reports}
          reportBusyId={reportBusyId}
          openReportCount={stats.openReportCount}
          onReportStatusUpdate={updateReportStatus}
          fieldErrors={fieldErrors}
          isDirty={isDirty}
          saving={saving}
          canOpenBoard={canOpenBoard}
          onSaveAndContinue={(nextSection) => void handleSaveAndContinue(nextSection)}
          onPublishFinal={() => void handleFinalPublish()}
          onAccessSaved={() => setReloadKey((value) => value + 1)}
        />

        <BoardVisualCanvas
          settings={settings}
          boardUrl={boardUrl}
          activeSection={activeSection}
          onSelectSection={selectSection}
          onQuickAddCover={() => {
            updateBranding({
              coverType: 'preset',
              coverPreset: settings.branding.coverPreset || DEFAULT_BOARD_COVER_PRESET,
            })
            selectSection('cover')
          }}
          onQuickAddAnnouncement={addAnnouncement}
          onRepositionCover={(posY) => updateBranding({ coverPositionY: posY })}
          onMoveHeadline={(x, y) => updateBranding({ coverTextX: x, coverTextY: y })}
        />
      </div>
      )}

      {(isDirty || saveError) ? (
        <div className="sticky bottom-4 z-30 border border-lapis/50 bg-card p-3 shadow-[var(--shadow-float)]">
          <FormErrorSummary className="mb-3">{saveError}</FormErrorSummary>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="px-1 font-mono text-[11px] text-muted-foreground">
              {isDirty
                ? `Step ${currentBoardStepIndex + 1} of ${BOARD_STEP_ORDER.length} · Unsaved changes (Cmd+S to save)`
                : 'Review the error above and try again'}
            </span>
            <div className="flex items-center gap-2">
              {isDirty ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={saving}
                  onClick={() => {
                    setSettings(savedSettings)
                    setSaveError('')
                    setFieldErrors({})
                  }}
                >
                  Discard
                </Button>
              ) : null}
              {nextBoardStep ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleSave()}
                    disabled={saving || !isDirty}
                  >
                    Save draft
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => void handleSaveAndContinue(nextBoardStep.id)}
                    disabled={saving || !isDirty}
                  >
                    {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                    Save &amp; next: {nextBoardStep.label}
                    <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </Button>
                </>
              ) : (
                <Button size="sm" onClick={() => void handleFinalPublish()} disabled={saving || (canOpenBoard && !isDirty)}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save &amp; publish
                </Button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
