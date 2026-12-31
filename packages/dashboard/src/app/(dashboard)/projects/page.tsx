import { createServerSupabase, getRequestUser } from '@/lib/supabase-server'
import { getCurrentUserBillingSummary } from '@/lib/billing'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatDate } from '@/lib/utils'
import type { Project } from '@/lib/types'
import Link from 'next/link'
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronRight, Code2, FolderOpen, Inbox, LockKeyhole, Plus, Settings, Trash2 } from 'lucide-react'
import { cookies } from 'next/headers'
import { CURRENT_PROJECT_COOKIE, getSelectedProject } from '@/lib/project-selection'
import { PageHeader } from '@/components/ui/workspace-shell'

export const metadata = { title: 'Projects' }

type ProjectHealth = {
  project_id: string
  feedback_count: number
  unread_count: number
  latest_feedback_at: string | null
  embed_last_seen_at: string | null
  failed_delivery_count: number
  board_enabled: boolean
  board_visibility: string | null
  board_listed: boolean
  updates_enabled: boolean
}

function nextProjectAction(project: Project, health?: ProjectHealth) {
  if (project.plan_frozen_at) {
    return { label: 'Restore with Pro', href: '/billing', tone: 'attention' as const }
  }
  if (!health?.embed_last_seen_at) {
    return { label: 'Install', href: `/projects/${project.id}/install`, tone: 'primary' as const }
  }
  if (!health.feedback_count) {
    return { label: 'Verify', href: `/projects/${project.id}/verify`, tone: 'primary' as const }
  }
  if (health.failed_delivery_count > 0) {
    return { label: 'Fix delivery', href: `/projects/${encodeURIComponent(project.id)}/integrations`, tone: 'danger' as const }
  }
  return {
    label: health.unread_count > 0 ? `Review ${health.unread_count} unread` : 'Open inbox',
    href: `/feedback?projectId=${project.id}`,
    tone: health.unread_count > 0 ? 'attention' as const : 'default' as const,
  }
}

export default async function ProjectsPage() {
  const [cookieStore, supabase, user] = await Promise.all([
    cookies(),
    createServerSupabase(),
    getRequestUser(),
  ])
  const [billingSummary, { data: projects }] = await Promise.all([
    getCurrentUserBillingSummary(),
    supabase
      .from('projects')
      .select('id, name, domain, created_at, plan_frozen_at')
      .eq('owner_user_id', user!.id)
      .order('created_at', { ascending: false }),
  ])
  const projectList = (projects as Project[] | null) || []
  const projectIds = projectList.map((project) => project.id)
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

  const healthMap = new Map<string, ProjectHealth>()
  for (const project of projectList) {
    healthMap.set(project.id, {
      project_id: project.id,
      feedback_count: 0,
      unread_count: 0,
      latest_feedback_at: null,
      embed_last_seen_at: null,
      failed_delivery_count: 0,
      board_enabled: false,
      board_visibility: null,
      board_listed: false,
      updates_enabled: false,
    })
  }

  if (projectIds.length > 0) {
    const [
      { data: feedbackRows },
      { data: embedRows },
      { data: boardRows },
      { data: updateRows },
      { data: failedDeliveryRows },
    ] = await Promise.all([
      supabase
        .from('feedback')
        .select('project_id, read_at, created_at')
        .in('project_id', projectIds)
        .eq('is_archived', false),
      supabase
        .from('project_embed_installations')
        .select('project_id, last_seen_at')
        .in('project_id', projectIds),
      supabase
        .from('public_board_settings')
        .select('project_id, enabled, directory_opt_in, branding')
        .in('project_id', projectIds),
      supabase
        .from('product_update_settings')
        .select('project_id, enabled')
        .in('project_id', projectIds),
      supabase
        .from('webhook_deliveries')
        .select('project_id')
        .in('project_id', projectIds)
        .eq('status', 'failed')
        .gte('created_at', sevenDaysAgo),
    ])

    for (const row of (feedbackRows || []) as Array<{ project_id: string; read_at: string | null; created_at: string }>) {
      const entry = healthMap.get(row.project_id)
      if (!entry) continue
      entry.feedback_count += 1
      if (!row.read_at) entry.unread_count += 1
      if (!entry.latest_feedback_at || row.created_at > entry.latest_feedback_at) {
        entry.latest_feedback_at = row.created_at
      }
    }

    for (const row of (embedRows || []) as Array<{ project_id: string; last_seen_at: string | null }>) {
      const entry = healthMap.get(row.project_id)
      if (entry && row.last_seen_at) entry.embed_last_seen_at = row.last_seen_at
    }

    for (const row of (boardRows || []) as Array<{ project_id: string; enabled: boolean; directory_opt_in: boolean; branding: { visibility?: string } | null }>) {
      const entry = healthMap.get(row.project_id)
      if (!entry) continue
      entry.board_enabled = Boolean(row.enabled)
      const visibility = row.branding && typeof row.branding === 'object' ? row.branding.visibility || null : null
      entry.board_visibility = visibility
      entry.board_listed = Boolean(row.directory_opt_in) && visibility !== 'unlisted' && visibility !== 'private'
    }

    for (const row of (updateRows || []) as Array<{ project_id: string; enabled: boolean }>) {
      const entry = healthMap.get(row.project_id)
      if (entry) entry.updates_enabled = Boolean(row.enabled)
    }

    for (const row of (failedDeliveryRows || []) as Array<{ project_id: string }>) {
      const entry = healthMap.get(row.project_id)
      if (entry) entry.failed_delivery_count += 1
    }
  }

  const currentProjectId = getSelectedProject(projectList, cookieStore.get(CURRENT_PROJECT_COOKIE)?.value)?.id

  return (
    <div data-tour="project-surface" className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Projects"
        description={billingSummary
          ? `${billingSummary.entitlements.label} plan · ${billingSummary.usage.projectCount}${billingSummary.entitlements.projectLimit ? ` of ${billingSummary.entitlements.projectLimit} projects used` : ' projects'}`
          : 'Manage each product connection.'}
        action={
          <Button asChild>
            <Link href="/projects/new" data-tour="new-project"><Plus className="mr-2 h-4 w-4" />New project</Link>
          </Button>
        }
      />

      {billingSummary?.entitlements.projectLimit &&
        billingSummary.usage.projectCount >= billingSummary.entitlements.projectLimit && (
          <Card className="border-primary/30 bg-primary/[0.04]">
            <CardContent className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium">Free plan project limit reached</p>
                <p className="text-sm text-muted-foreground">
                  Upgrade to Pro to create more projects without deleting existing ones.
                </p>
              </div>
              <Link href="/billing">
                <Button variant="outline">Open Billing</Button>
              </Link>
            </CardContent>
          </Card>
        )}

      {!projects || projects.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <FolderOpen className="h-10 w-10 text-muted-foreground/40 mb-4" />
            <p className="text-sm font-medium">No projects yet</p>
            <p className="mt-1 text-xs text-muted-foreground max-w-[240px]">
              Create one project, install the shared embed once, then send one test feedback item.
            </p>
            <div className="mt-5 grid w-full max-w-md gap-2 text-left sm:grid-cols-3">
              {['Create project', 'Install and test', 'Manage remotely'].map((step, index) => (
                <div key={step} className="rounded-lg border bg-muted/20 px-3 py-2 text-xs">
                  <span className="mr-1 font-semibold text-primary">{index + 1}.</span>
                  {step}
                </div>
              ))}
            </div>
            <Link href="/projects/new" className="mt-4">
              <Button>
                <Plus className="mr-2 h-4 w-4" /> Create your first project
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-card shadow-[var(--shadow-card)]">
          {(projects as Project[]).map((project) => {
            const health = healthMap.get(project.id)
            const next = nextProjectAction(project, health)
            return (
            <div
              key={project.id}
              className="grid gap-3 border-b px-4 py-4 transition-colors last:border-b-0 hover:bg-accent/40 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
            >
              <Link
                href={next.href}
                className="group flex min-w-0 items-center gap-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <div className="min-w-0">
                  <div className="flex min-w-0 items-center gap-2">
                    <FolderOpen className="h-4 w-4 shrink-0 text-lapis" />
                    <h2 className="truncate text-base font-semibold transition-colors group-hover:text-lapis">{project.name}</h2>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/45 transition-transform group-hover:translate-x-0.5 group-hover:text-lapis" />
                    {project.id === currentProjectId && <Badge variant="outline">Current</Badge>}
                    {project.plan_frozen_at && <Badge variant="secondary"><LockKeyhole className="mr-1 h-3 w-3" />Frozen</Badge>}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>{project.domain || 'No domain set'}</span>
                    <span className="hidden h-1 w-1 rounded-full bg-border sm:inline-block" />
                    <span>Created {formatDate(project.created_at)}</span>
                    <span className="hidden h-1 w-1 rounded-full bg-border sm:inline-block" />
                    <span className="inline-flex items-center gap-1">
                      {health?.embed_last_seen_at
                        ? <><CheckCircle2 className="h-3 w-3 text-emerald-700 dark:text-live" /> Embed seen {formatDate(health.embed_last_seen_at)}</>
                        : <><Code2 className="h-3 w-3" /> Embed not detected</>}
                    </span>
                    {health?.board_enabled && (
                      <span>{health.board_listed ? 'Board listed' : 'Board unlisted'}</span>
                    )}
                    {health?.updates_enabled && <span>Updates active</span>}
                    {project.plan_frozen_at && <span>Data preserved, public collection paused</span>}
                  </div>
                </div>
              </Link>

              <div className="flex flex-wrap items-center gap-2 md:justify-end">
                <Badge variant="secondary">
                  <Inbox className="mr-1 h-3 w-3" />
                  {health?.feedback_count || 0} feedback
                </Badge>
                <Button
                  variant={next.tone === 'danger' ? 'destructive' : 'outline'}
                  size="sm"
                  asChild
                >
                  <Link href={next.href}>
                    {next.tone === 'danger' && <AlertTriangle className="mr-1.5 h-3.5 w-3.5" />}
                    {next.label}
                    <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/projects/${project.id}/settings`}>
                    <Settings className="mr-1.5 h-3.5 w-3.5" />
                    Settings
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  asChild
                >
                  <Link href={`/projects/${project.id}/settings#delete-project`}>
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Delete
                  </Link>
                </Button>
              </div>
            </div>
          )})}
        </div>
      )}
    </div>
  )
}
