'use client'

import * as React from 'react'
import { useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import { getProjectPublishableKey } from '@/lib/project-api-keys'
import type { BillingSummary, Project } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { parseAllowedOrigins } from '@/lib/origin-allowlist'
import Link from 'next/link'
import { Loader2, Trash2 } from 'lucide-react'
import { CopyButton } from '@/components/copy-button'
import { toast } from '@/hooks/use-toast'
import { Suspense } from 'react'
import { InstallTab } from './install-tab'
import { SetupProgress } from './project-flow-nav'
import { ProjectHome } from './project-home'
import { PageHeader } from '@/components/ui/workspace-shell'
import { UnsavedChangesGuard } from '@/components/unsaved-changes-guard'
import { mutationVersionHeaders } from '@/lib/optimistic-concurrency'
import { FieldError, FormErrorSummary } from '@/components/ui/field-error'
import { readErrorMessage, readFieldErrors, type FieldErrors } from '@/lib/form-errors'

import { TsSpinner } from '@/components/ui/ts-loader'

function SectionLoading() {
  return (
    <div className="flex items-center gap-3 border border-border bg-card p-6 text-sm text-muted-foreground">
      <TsSpinner className="h-4 w-4" />
      <span>Loading workspace...</span>
    </div>
  )
}

const CustomizeTab = dynamic(
  () => import('./customize-tab').then((module) => module.CustomizeTab),
  { ssr: false, loading: SectionLoading },
)
const IntegrationsTab = dynamic(
  () => import('./integrations-tab').then((module) => module.IntegrationsTab),
  { ssr: false, loading: SectionLoading },
)
const BoardSettingsTab = dynamic(
  () => import('./board-settings').then((module) => module.BoardSettingsTab),
  { ssr: false, loading: SectionLoading },
)
const ApiDocs = dynamic(
  () => import('./api-docs').then((module) => module.ApiDocs),
  { ssr: false, loading: SectionLoading },
)
const ProductUpdatesTab = dynamic(
  () => import('@/components/product-updates/ProductUpdatesTab').then((module) => module.ProductUpdatesTab),
  { ssr: false, loading: SectionLoading },
)

interface ProjectTabsProps {
  project: Project
  billingSummary: BillingSummary | null
  initialTab?: TabId
  updatesView?: 'overview' | 'composer' | 'settings'
  updateId?: string
}

export type ProjectTab = 'home' | 'install' | 'customize' | 'integrations' | 'board' | 'updates' | 'api' | 'settings'
type TabId = ProjectTab

const tabs: TabId[] = ['home', 'install', 'customize', 'integrations', 'board', 'updates', 'api', 'settings']

export function ProjectTabs({ project, billingSummary, initialTab, updatesView, updateId }: ProjectTabsProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
          Loading project workspace...
        </div>
      }
    >
      <ProjectTabsInner project={project} billingSummary={billingSummary} initialTab={initialTab} updatesView={updatesView} updateId={updateId} />
    </Suspense>
  )
}

function ProjectTabsInner({ project, billingSummary, initialTab, updatesView, updateId }: ProjectTabsProps) {
  const searchParams = useSearchParams()
  const [isInteractive, setIsInteractive] = React.useState(false)
  const [apiKey, setApiKey] = React.useState<string | null>(null)
  const [rotatingApiKey, setRotatingApiKey] = React.useState(false)
  const publishableKey = React.useMemo(() => getProjectPublishableKey(project.id), [project.id])
  const tabParam = searchParams.get('tab') as TabId | null
  const activeTab = initialTab || (tabs.includes(tabParam as TabId) ? tabParam! : 'home')
  const apiKeyLastFour = React.useMemo(
    () => apiKey?.slice(-4) || project.api_key_last_four || null,
    [apiKey, project.api_key_last_four],
  )

  React.useEffect(() => {
    setIsInteractive(true)
  }, [])

  const handleRotateApiKey = async () => {
    setRotatingApiKey(true)
    try {
      const response = await fetch(`/api/projects/${project.id}/rotate-key`, {
        method: 'POST',
      })
      const payload = await response.json().catch(() => ({ error: 'Failed to rotate API key' }))
      if (!response.ok || !payload.api_key) {
        throw new Error(payload.error || 'Failed to rotate API key')
      }

      setApiKey(payload.api_key)
      toast({
        title: 'New API key generated',
        description: 'This key is visible once. Copy it into your app or agent config now.',
      })
    } catch (error) {
      toast({
        title: 'Failed to rotate API key',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      })
    } finally {
      setRotatingApiKey(false)
    }
  }

  return (
    <div className="space-y-6" data-project-tabs-ready={isInteractive ? 'true' : 'false'}>
      {project.plan_frozen_at && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-amber-500/45 bg-amber-500/10 px-4 py-3 text-xs">
          <p className="text-foreground">
            <strong>Project frozen:</strong>{' '}
            <span className="text-muted-foreground">
              Your workspace currently exceeds the Free plan project limit. Public widget collection and What&apos;s New popups are paused until you upgrade to Pro or delete an excess project.
            </span>
          </p>
          <a
            href="/billing?intent=pro"
            className="inline-flex h-8 shrink-0 items-center border border-primary bg-primary px-3 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Upgrade to Pro ($19/mo)
          </a>
        </div>
      )}
      {activeTab === 'install' && <SetupProgress projectId={project.id} activeStep="install" />}

      {activeTab === 'home' && <ProjectHome project={project} />}

      {activeTab === 'install' && (
        <InstallTab
          project={project}
          projectKey={publishableKey}
        />
      )}
      {activeTab === 'customize' && (
        <CustomizeTab
          project={project}
          projectKey={publishableKey}
          canRemoveBranding={Boolean(billingSummary?.entitlements.customBranding)}
        />
      )}
      {activeTab === 'integrations' && <IntegrationsTab project={project} initialBillingSummary={billingSummary} />}
      {activeTab === 'board' && <BoardSettingsTab project={project} />}
      {activeTab === 'updates' && <ProductUpdatesTab projectId={project.id} projectKey={publishableKey} view={updatesView} updateId={updateId} />}
      {activeTab === 'api' && (
        <ApiDocs
          project={project}
          projectKey={apiKey}
          apiKeyLastFour={apiKeyLastFour}
          rotatingApiKey={rotatingApiKey}
          onRotateApiKey={handleRotateApiKey}
        />
      )}
      {activeTab === 'settings' && <SettingsTab project={project} />}
    </div>
  )
}

function SettingsTab({ project }: { project: Project }) {
  const publishableKey = React.useMemo(() => getProjectPublishableKey(project.id), [project.id])
  const [name, setName] = React.useState(project.name)
  const [domain, setDomain] = React.useState(project.domain || '')
  const [restrictOrigins, setRestrictOrigins] = React.useState(
    Boolean(project.settings?.widget_origin_restriction?.enabled),
  )
  const [allowedOriginsText, setAllowedOriginsText] = React.useState(
    (project.settings?.widget_origin_restriction?.origins || []).join('\n'),
  )
  const [savedSnapshot, setSavedSnapshot] = React.useState(() =>
    JSON.stringify({
      name: project.name,
      domain: project.domain || '',
      restrictOrigins: Boolean(project.settings?.widget_origin_restriction?.enabled),
      allowedOriginsText: (project.settings?.widget_origin_restriction?.origins || []).join('\n'),
    }),
  )
  const isDirty = React.useMemo(
    () =>
      JSON.stringify({ name, domain, restrictOrigins, allowedOriginsText }) !== savedSnapshot,
    [allowedOriginsText, domain, name, restrictOrigins, savedSnapshot],
  )
  const [saving, setSaving] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const [confirmDelete, setConfirmDelete] = React.useState(false)
  const [deleteInput, setDeleteInput] = React.useState('')
  const [projectVersion, setProjectVersion] = React.useState(project.updated_at)
  const [saveError, setSaveError] = React.useState('')
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({})
  const [deleteError, setDeleteError] = React.useState('')

  const handleSave = async (): Promise<boolean> => {
    setSaving(true)
    setSaveError('')
    setFieldErrors({})
    const origins = parseAllowedOrigins(allowedOriginsText)

    if (restrictOrigins && origins.length === 0) {
      setSaving(false)
      setFieldErrors({ origins: 'Add at least one full URL, such as https://example.com.' })
      setSaveError('Review the highlighted allowed sites before saving.')
      return false
    }

    try {
      const response = await fetch(`/api/projects/${project.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...mutationVersionHeaders(projectVersion),
        },
        body: JSON.stringify({
          name: name.trim(),
          domain: domain.trim() || null,
          settings: {
            widget_origin_restriction: {
              enabled: restrictOrigins,
              origins,
            },
          },
        }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) {
        setFieldErrors(readFieldErrors(payload))
        setSaveError(readErrorMessage(payload, 'Project settings could not be saved. Check your connection and try again.'))
        return false
      }
      const savedName = payload.name || name.trim()
      const savedDomain = typeof payload.domain === 'string' ? payload.domain : ''
      setName(savedName)
      setDomain(savedDomain)
      setProjectVersion(payload.updated_at)
      setSavedSnapshot(
        JSON.stringify({
          name: savedName,
          domain: savedDomain,
          restrictOrigins,
          allowedOriginsText,
        }),
      )
      window.dispatchEvent(new CustomEvent('feedbacks:project-updated', {
        detail: { projectId: project.id, name: payload.name || name.trim() },
      }))
      toast({ title: 'Project settings saved' })
      return true
    } catch {
      setSaveError('Project settings could not be saved. Check your connection and try again.')
      return false
    } finally {
      setSaving(false)
    }
  }

  const handleDiscard = () => {
    const parsed = JSON.parse(savedSnapshot) as {
      name: string
      domain: string
      restrictOrigins: boolean
      allowedOriginsText: string
    }
    setName(parsed.name)
    setDomain(parsed.domain)
    setRestrictOrigins(parsed.restrictOrigins)
    setAllowedOriginsText(parsed.allowedOriginsText)
    setFieldErrors({})
    setSaveError('')
  }

  const handleDelete = async () => {
    setDeleting(true)
    setDeleteError('')
    try {
      const response = await fetch(`/api/projects/${project.id}`, { method: 'DELETE' })
      const payload = await response.json().catch(() => null)
      if (!response.ok) {
        setDeleteError(readErrorMessage(payload, 'The project could not be deleted. Check your connection and try again.'))
        return
      }
      window.dispatchEvent(
        new CustomEvent('feedbacks:project-deleted', { detail: { projectId: project.id } }),
      )
      window.location.replace('/projects')
    } catch {
      setDeleteError('The project could not be deleted. Check your connection and try again.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <UnsavedChangesGuard
        isDirty={isDirty}
        saving={saving}
        onSave={handleSave}
        onDiscard={handleDiscard}
      />
      <PageHeader eyebrow={name.trim() || project.name} title="Project settings" description="Manage identity, publishable keys, allowed origins, and project lifecycle." />
      <div className="overflow-hidden border border-border bg-card shadow-[var(--shadow-card)]">
        <section className="grid gap-5 border-l-[3px] border-l-lapis p-5 sm:p-6 md:grid-cols-[180px_minmax(0,1fr)]">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Identity</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">How this project appears in the console and notifications.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="project-name" className="text-xs">Project name</Label>
              <Input id="project-name" value={name} onChange={(e) => { setName(e.target.value); setFieldErrors((current) => ({ ...current, name: '' })) }} aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? 'project-settings-name-error' : undefined} maxLength={80} />
              <FieldError id="project-settings-name-error">{fieldErrors.name}</FieldError>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="project-domain" className="text-xs">Domain</Label>
              <Input
                id="project-domain"
                value={domain}
                onChange={(e) => { setDomain(e.target.value); setFieldErrors((current) => ({ ...current, domain: '' })) }}
                placeholder="myapp.com"
                aria-invalid={Boolean(fieldErrors.domain)}
                aria-describedby={fieldErrors.domain ? 'project-settings-domain-error' : undefined}
              />
              <FieldError id="project-settings-domain-error">{fieldErrors.domain}</FieldError>
            </div>
          </div>
        </section>

        <section className="grid gap-5 border-l-[3px] border-t border-l-teal border-t-border p-5 sm:p-6 md:grid-cols-[180px_minmax(0,1fr)]">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Publishable key</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Safe in browser HTML and mobile apps. Cannot read your inbox.</p>
          </div>
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 break-all border border-border bg-surface-soft px-3 py-2 font-mono text-xs text-foreground">
                {publishableKey}
              </code>
              <CopyButton value={publishableKey} label="Copy key" copiedLabel="Copied" variant="outline" size="sm" />
            </div>
            <p className="text-xs text-muted-foreground">
              Manage private <code className="font-mono text-[11px]">fb_live_</code> keys for AI agents and REST in{' '}
              <Link href={`/projects/${encodeURIComponent(project.id)}/api`} className="font-medium text-lapis hover:underline">
                API &amp; AI
              </Link>.
            </p>
          </div>
        </section>

        <section id="origin-restriction" className="scroll-mt-16 grid gap-5 border-l-[3px] border-t border-l-amber-500 border-t-border p-5 sm:p-6 md:grid-cols-[180px_minmax(0,1fr)]">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Origin security</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Optional allowlist to block submissions from other domains.</p>
          </div>
          <div className="space-y-3">
            <label htmlFor="restrict-widget-origins" className="flex cursor-pointer items-start gap-2.5">
              <input
                id="restrict-widget-origins"
                type="checkbox"
                className="mt-0.5 h-4 w-4 border-border accent-primary"
                checked={restrictOrigins}
                onChange={(event) => setRestrictOrigins(event.target.checked)}
              />
              <span>
                <span className="block text-xs font-semibold text-foreground">Restrict widget submissions to my sites</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">Keep off while installing; turn on after verifying.</span>
              </span>
            </label>
            <Textarea
              value={allowedOriginsText}
              onChange={(event) => { setAllowedOriginsText(event.target.value); setFieldErrors((current) => ({ ...current, origins: '' })) }}
              placeholder={`https://example.com\nhttps://app.example.com`}
              rows={3}
              disabled={!restrictOrigins}
              aria-label="Allowed widget origins"
              aria-invalid={Boolean(fieldErrors.origins)}
              aria-describedby={fieldErrors.origins ? 'project-origins-error' : undefined}
              className="font-mono text-xs"
            />
            <FieldError id="project-origins-error">{fieldErrors.origins}</FieldError>
            <p className="text-[11px] text-muted-foreground">
              One origin per line, scheme + domain only (no paths).
            </p>
          </div>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-2 border-t border-t-border bg-surface-raised/60 px-5 py-3.5 sm:px-6">
          <div className="min-w-0">
            <FormErrorSummary>{saveError}</FormErrorSummary>
            {!saveError && (
              <span className="font-mono text-[11px] text-muted-foreground">
                {isDirty ? 'Unsaved changes' : 'All settings saved'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isDirty ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={handleDiscard}
              >
                Discard
              </Button>
            ) : null}
            <Button size="sm" onClick={handleSave} disabled={saving || !isDirty}>
              {saving && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
              Save changes
            </Button>
          </div>
        </section>
      </div>

      <Card id="delete-project" className="scroll-mt-6 border-destructive/50">
        <CardHeader>
          <CardTitle className="text-lg text-destructive">Delete project</CardTitle>
          <CardDescription>
            Permanently delete this project and all its feedback.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!confirmDelete ? (
            <Button
              variant="destructive"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="mr-2 h-4 w-4" /> Delete Project
            </Button>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-destructive">
                This cannot be undone. Type <strong>{project.name}</strong> to confirm.
              </p>
              <Input
                value={deleteInput}
                onChange={(e) => setDeleteInput(e.target.value)}
                placeholder={project.name}
                aria-label="Type project name to confirm deletion"
              />
              <div className="flex gap-2">
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={deleting || deleteInput !== project.name}
                >
                  {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Confirm Delete
                </Button>
                <Button variant="outline" onClick={() => { setConfirmDelete(false); setDeleteInput('') }}>
                  Cancel
                </Button>
              </div>
              <FormErrorSummary>{deleteError}</FormErrorSummary>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
