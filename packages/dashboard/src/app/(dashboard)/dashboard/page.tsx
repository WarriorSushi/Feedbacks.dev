import { createServerSupabase } from '@/lib/supabase-server'
import { cookies } from 'next/headers'
import { getCurrentUserBillingSummary, getHistoryCutoff } from '@/lib/billing'
import { Button } from '@/components/ui/button'
import { DashboardRefresher } from '@/components/dashboard-refresher'
import { ConsoleQuickstartRail } from '@/components/console-quickstart-rail'
import { isFeedbackUnread } from '@/lib/feedback-read-state'
import { cn, formatRelativeTime, truncate, getStatusColor } from '@/lib/utils'
import { publicEnv } from '@/lib/public-env'
import type { Feedback } from '@/lib/types'
import { CURRENT_PROJECT_COOKIE, getSelectedProject } from '@/lib/project-selection'
import { loadDashboardStats } from '@/lib/dashboard-stats'
import Link from 'next/link'
import {
  Star,
  ArrowRight,
  ArrowUpRight,
  Plus,
  Inbox,
  Bot,
  Code2,
  Bug,
  Lightbulb,
  Smile,
  CircleHelp,
  MessageSquare,
  Globe,
  BookOpen,
  RotateCcw,
  Github,
} from 'lucide-react'

export const metadata = { title: 'Dashboard' }

const typeIcons = {
  bug: Bug,
  idea: Lightbulb,
  praise: Smile,
  question: CircleHelp,
  other: MessageSquare,
}

function TypeIcon({ type, className }: { type?: string | null; className?: string }) {
  const Icon = typeIcons[(type || 'other') as keyof typeof typeIcons] || MessageSquare
  return <Icon className={cn('h-4 w-4', className)} />
}

function SignalSchematicGraphic() {
  return (
    <div
      aria-hidden="true"
      className="relative hidden h-full min-h-[196px] overflow-hidden border-l border-border bg-grid-pattern p-5 xl:flex xl:flex-col xl:justify-between"
    >
      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
        <span>PIPELINE // V2.2</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-live" />
          LIVE
        </span>
      </div>

      <div className="my-3 grid grid-cols-2 gap-3 font-mono text-[10px]">
        <div className="border border-border bg-background/95 p-2.5">
          <p className="text-[9px] uppercase text-muted-foreground">CAPTURE</p>
          <p className="mt-1 text-xs font-bold text-foreground">FLIGHT-REC</p>
          <p className="mt-1 text-[10px] text-muted-foreground">&lt;20KB · MRR</p>
        </div>
        <div className="border border-border bg-background/95 p-2.5">
          <p className="text-[9px] uppercase text-muted-foreground">CLUSTER</p>
          <p className="mt-1 text-xs font-bold text-foreground">SIGNALS</p>
          <p className="mt-1 text-[10px] text-rose">RANK BY $/MO</p>
        </div>
        <div className="col-span-2 flex items-center justify-between border border-border bg-background/95 px-2.5 py-2">
          <div>
            <p className="text-[9px] uppercase text-muted-foreground">TRANSPORT</p>
            <p className="text-[11px] font-bold text-foreground">REMOTE MCP /api/mcp</p>
          </div>
          <span className="border border-border bg-flamingo/25 px-1.5 py-0.5 text-[10px] font-bold text-foreground">
            21 TOOLS
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.06em] text-muted-foreground">
        <span>WIDGET -&gt; SIGNAL -&gt; DIFF</span>
        <span>CLOSED LOOP</span>
      </div>
    </div>
  )
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; scope?: string }>
}) {
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const [billingSummary, cookieStore, requestedParams, { data: ownedProjects }] = await Promise.all([
    getCurrentUserBillingSummary(),
    cookies(),
    searchParams,
    supabase
      .from('projects')
      .select('id, name, settings')
      .eq('owner_user_id', user!.id)
      .order('created_at', { ascending: false }),
  ])
  const historyCutoff = billingSummary ? getHistoryCutoff(billingSummary) : null
  const selectedProject = getSelectedProject(
    ownedProjects || [],
    requestedParams.project || cookieStore.get(CURRENT_PROJECT_COOKIE)?.value,
  )
  const { data: embedInstallation } = selectedProject
    ? await supabase
        .from('project_embed_installations')
        .select('last_seen_at')
        .eq('project_id', selectedProject.id)
        .maybeSingle()
    : { data: null }
  const showingAllProjects = requestedParams.scope === 'all'
  const scopedProjectId = showingAllProjects ? undefined : selectedProject?.id
  const feedbackHref = showingAllProjects
    ? '/feedback?projectId=all'
    : scopedProjectId
      ? `/feedback?projectId=${scopedProjectId}`
      : '/feedback'

  const sevenDaysAgo = new Date()
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6)
  const sevenDaysAgoStr = sevenDaysAgo.toISOString().split('T')[0] + 'T00:00:00'

  let totalQuery = historyCutoff
    ? supabase.from('feedback').select('*', { count: 'exact', head: true }).eq('is_archived', false).gte('created_at', historyCutoff)
    : supabase.from('feedback').select('*', { count: 'exact', head: true }).eq('is_archived', false)
  let unreadQuery = historyCutoff
    ? supabase.from('feedback').select('*', { count: 'exact', head: true }).is('read_at', null).eq('is_archived', false).gte('created_at', historyCutoff)
    : supabase.from('feedback').select('*', { count: 'exact', head: true }).is('read_at', null).eq('is_archived', false)
  let ratingQuery = historyCutoff
    ? supabase.from('feedback').select('rating').not('rating', 'is', null).eq('is_archived', false).gte('created_at', historyCutoff)
    : supabase.from('feedback').select('rating').not('rating', 'is', null).eq('is_archived', false)
  let recentQuery = historyCutoff
    ? supabase.from('feedback').select('*, projects(id, name)').eq('is_archived', false).gte('created_at', historyCutoff).order('created_at', { ascending: false }).limit(8)
    : supabase.from('feedback').select('*, projects(id, name)').eq('is_archived', false).order('created_at', { ascending: false }).limit(8)
  let typeQuery = historyCutoff
    ? supabase.from('feedback').select('type').eq('is_archived', false).gte('created_at', historyCutoff)
    : supabase.from('feedback').select('type').eq('is_archived', false)
  let sparkQuery = supabase
    .from('feedback')
    .select('created_at')
    .gte('created_at', historyCutoff && historyCutoff > sevenDaysAgoStr ? historyCutoff : sevenDaysAgoStr)
    .eq('is_archived', false)

  if (scopedProjectId) {
    totalQuery = totalQuery.eq('project_id', scopedProjectId)
    unreadQuery = unreadQuery.eq('project_id', scopedProjectId)
    ratingQuery = ratingQuery.eq('project_id', scopedProjectId)
    recentQuery = recentQuery.eq('project_id', scopedProjectId)
    typeQuery = typeQuery.eq('project_id', scopedProjectId)
    sparkQuery = sparkQuery.eq('project_id', scopedProjectId)
  }

  const days7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - i))
    return d.toISOString().split('T')[0]
  })

  const [aggregateStats, { data: recentFeedback }] = await Promise.all([
    loadDashboardStats({
      userId: user!.id,
      projectId: scopedProjectId,
      historyCutoff,
      trendStart: sevenDaysAgoStr,
    }),
    recentQuery,
  ])

  let total = aggregateStats?.total || 0
  let unread = aggregateStats?.unread || 0
  let avgRating = aggregateStats?.averageRating ?? null
  let ratingCount = aggregateStats?.ratingCount || 0
  const typeCounts = { bug: 0, idea: 0, praise: 0, question: 0, other: 0 }
  let sparkCounts = days7.map((day) => aggregateStats?.dailyCounts[day] || 0)

  if (aggregateStats) {
    Object.entries(aggregateStats.typeCounts).forEach(([type, count]) => {
      if (type in typeCounts) typeCounts[type as keyof typeof typeCounts] = count
      else typeCounts.other += count
    })
  } else {
    const [
      { count: totalCount },
      { count: unreadCount },
      { data: ratingData },
      { data: typeDist },
      { data: sparkData },
    ] = await Promise.all([totalQuery, unreadQuery, ratingQuery, typeQuery, sparkQuery])
    total = totalCount || 0
    unread = unreadCount || 0
    ratingCount = ratingData?.length || 0
    avgRating = ratingCount
      ? ratingData!.reduce((sum, feedback) => sum + (feedback.rating || 0), 0) / ratingCount
      : null
    typeDist?.forEach((feedback) => {
      const type = feedback.type as string
      if (type in typeCounts) typeCounts[type as keyof typeof typeCounts]++
      else typeCounts.other++
    })
    sparkCounts = days7.map(
      (day) => sparkData?.filter((feedback) => feedback.created_at.startsWith(day)).length || 0,
    )
  }

  const sparkMax = Math.max(...sparkCounts, 1)
  const projects = ownedProjects?.length || 0
  const primaryProject = selectedProject
  const displayName =
    user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || 'there'

  const feedbackLink = (params?: Record<string, string>) => {
    const query = new URLSearchParams()
    if (showingAllProjects) query.set('projectId', 'all')
    else if (scopedProjectId) query.set('projectId', scopedProjectId)
    Object.entries(params || {}).forEach(([key, value]) => query.set(key, value))
    const suffix = query.toString()
    return suffix ? `/feedback?${suffix}` : '/feedback'
  }

  const typeBreakdown = Object.entries(typeCounts)
    .filter(([, count]) => count > 0)
    .sort(([, a], [, b]) => b - a)
    .map(([type, count]) => ({
      type,
      count,
      pct: Math.round((count / (total || 1)) * 100),
    }))

  const statCards = [
    {
      id: 'total',
      label: 'Feedback',
      value: total,
      urgent: false,
      sub: `${sparkCounts[sparkCounts.length - 1]} today`,
      href: feedbackHref,
    },
    {
      id: 'unread',
      label: 'Unread',
      value: unread,
      urgent: unread > 0,
      sub: unread > 0 ? 'needs review' : 'all caught up',
      href: feedbackLink({ read: 'unread' }),
    },
    {
      id: 'rating',
      label: 'Avg rating',
      value: avgRating ? avgRating.toFixed(1) : 'N/A',
      urgent: false,
      sub: ratingCount ? `${ratingCount} rated` : 'no ratings yet',
      href: feedbackHref,
    },
  ]

  if (projects === 0) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="border border-border bg-card">
          <div className="grid lg:grid-cols-[minmax(0,1fr)_280px]">
            <div className="p-7 sm:p-10">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                FIRST-RUN SETUP
              </p>
              <h1 className="text-title-2xl mt-3 font-display text-foreground">
                Welcome, {displayName}
              </h1>
              <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">
                Create one project, drop the &lt;20KB Flight-Recorder snippet into your app, and connect Claude Code or Cursor over Remote MCP.
              </p>
              <Button asChild size="lg" className="mt-6 gap-2">
                <Link href="/projects/new">
                  Create your first project
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
            <ol className="divide-y divide-border border-t border-border bg-surface-soft/60 lg:border-l lg:border-t-0">
              {[
                ['01', 'Name project', 'Creates publishable + private keys'],
                ['02', 'Install widget', 'Captures errors, failed APIs & MRR'],
                ['03', 'Connect MCP', '21 tools for agents & chatbots'],
              ].map(([step, label, desc], index) => (
                <li key={step} className="flex items-start gap-3 px-5 py-4">
                  <span className={cn(
                    'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border font-mono text-[10px] font-medium',
                    index === 0 ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground',
                  )}>
                    {step}
                  </span>
                  <div>
                    <p className={cn('text-sm font-medium', index === 0 ? 'text-foreground' : 'text-muted-foreground')}>{label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    )
  }

  const projectApiHref = primaryProject ? `/projects/${encodeURIComponent(primaryProject.id)}/api` : '/projects/new'
  const projectInstallHref = primaryProject ? `/projects/${encodeURIComponent(primaryProject.id)}/install` : '/projects/new'
  const projectReleasesHref = primaryProject ? `/projects/${encodeURIComponent(primaryProject.id)}/release-notes` : '/projects/new'
  const projectBoardHref = primaryProject ? `/projects/${encodeURIComponent(primaryProject.id)}/board` : '/projects/new'

  const workflows = [
    {
      title: 'Remote MCP & Playground',
      description: 'Create least-privilege keys for Claude Code, Cursor, or support bots and execute all 21 tools live in the browser.',
      href: projectApiHref,
    },
    {
      title: 'Flight-Recorder widget',
      description: 'Install one <20KB script to capture console errors, failed XHR/fetch routes, breadcrumbs, and Feedbacks.identify() MRR.',
      href: projectInstallHref,
    },
    {
      title: 'MRR-ranked AI signals',
      description: 'Cluster duplicate bug reports and feature requests by paying revenue and copy 1-click Agent Fix Specs.',
      href: '/signals',
    },
    {
      title: 'Closed-loop changelog',
      description: 'Link GitHub or Linear issues so closing a ticket auto-ships linked signals, drafts release notes, and notifies voters.',
      href: projectReleasesHref,
    },
  ]

  return (
    <div className="grid items-start gap-0 lg:grid-cols-[minmax(0,1fr)_310px]">
      {/* Left Main Console Column */}
      <div className="min-w-0 space-y-6 lg:pr-6">
        {/* TypeSafe-Style Editorial Hero Banner */}
        <section className="overflow-hidden border border-border bg-surface-raised/55">
          <div className="grid xl:grid-cols-[minmax(0,1.25fr)_minmax(240px,0.75fr)]">
            <div className="flex flex-col justify-between p-6 sm:p-8">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                    CONSOLE // {showingAllProjects ? 'ALL PROJECTS' : (selectedProject?.name || 'WORKSPACE').toUpperCase()}
                  </p>
                  {selectedProject && (
                    <div
                      className="dashboard-scope-toggle inline-flex items-center border border-border bg-background p-0.5 text-[11px]"
                      aria-label="Dashboard project scope"
                    >
                      <Link
                        href="/dashboard"
                        data-testid="dashboard-current-project-scope"
                        aria-current={!showingAllProjects ? 'page' : undefined}
                        className={cn(
                          'px-2 py-1 font-medium transition-colors',
                          !showingAllProjects ? 'bg-lapis-soft text-lapis' : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {selectedProject.name}
                      </Link>
                      <Link
                        href="/dashboard?scope=all"
                        data-testid="dashboard-all-projects-scope"
                        aria-current={showingAllProjects ? 'page' : undefined}
                        className={cn(
                          'px-2 py-1 font-medium transition-colors',
                          showingAllProjects ? 'bg-lapis-soft text-lapis' : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        All projects
                      </Link>
                    </div>
                  )}
                </div>

                <h1 className="text-title-2xl mt-4 font-display text-foreground">
                  Ship from live signals
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
                  {unread > 0
                    ? `${unread} unread ${unread === 1 ? 'report needs' : 'reports need'} triage. Review in Inbox or pull the top MRR fix spec over Remote MCP.`
                    : total > 0
                      ? `Welcome back, ${displayName}. Your inbox is clear and recent telemetry is synced.`
                      : `Welcome back, ${displayName}. Connect your widget snippet and send one test to activate the loop.`}
                </p>
              </div>

              <div data-tour="dashboard-actions" className="mt-6 flex flex-wrap items-center gap-2.5">
                <Button asChild size="default" className="gap-2">
                  <Link href={unread > 0 ? feedbackHref : projectApiHref}>
                    {unread > 0 ? `Open Inbox (${unread})` : 'MCP Playground'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
                <Button asChild size="default" variant="outline" className="gap-1.5">
                  <Link href="/signals">View Signals</Link>
                </Button>
                <Button asChild size="default" variant="ghost" className="gap-1.5">
                  <Link href="/projects/new">
                    <Plus className="h-3.5 w-3.5" />
                    New project
                  </Link>
                </Button>
              </div>
            </div>

            <SignalSchematicGraphic />
          </div>
        </section>

        {/* Zero-Feedback First-Run Callout */}
        {total === 0 && primaryProject ? (
          <div
            data-tour="dashboard-capabilities"
            className="flex flex-col gap-4 border border-lapis/30 bg-lapis-soft/45 p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 gap-3">
              <Code2 className="mt-0.5 h-5 w-5 shrink-0 text-lapis" />
              <div>
                <h2 className="text-sm font-medium text-foreground">
                  {embedInstallation
                    ? `Send the first test for ${primaryProject.name}`
                    : `Install Flight-Recorder in ${primaryProject.name}`}
                </h2>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  {embedInstallation
                    ? 'The embed has connected. Send one recognizable test and confirm it lands in your inbox.'
                    : 'Paste the publishable snippet into your app shell, then load the page once to verify.'}
                </p>
              </div>
            </div>
            <Button asChild className="shrink-0">
              <Link href={embedInstallation ? `/projects/${primaryProject.id}/verify` : projectInstallHref}>
                {embedInstallation ? 'Send test' : 'Install embed'}
                <ArrowRight className="ml-2 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        ) : (
          <DashboardRefresher />
        )}

        {/* 3-Cell Hairline Metric Strip */}
        <div className="grid border border-border bg-card sm:grid-cols-3">
          {statCards.map((stat) => (
            <Link
              key={stat.id}
              href={stat.href}
              className={cn(
                'block border-b border-border p-4 transition-colors last:border-b-0 hover:bg-lapis-soft/50 sm:border-b-0 sm:border-r sm:last:border-r-0',
                stat.urgent && 'bg-flamingo/15',
              )}
            >
              <p className="text-xs text-muted-foreground">{stat.label}</p>
              <p className="mt-1.5 text-2xl font-medium tracking-[-0.03em] text-foreground tabular-nums">
                {stat.value}
              </p>
              <p className="mt-1 font-mono text-[11px] text-muted-foreground">{stat.sub}</p>
            </Link>
          ))}
        </div>

        {/* TypeSafe-Style "feedbacks.dev in action" 2x2 Workflow Grid */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-title-lg font-display text-foreground">feedbacks.dev in action</h2>
            <Link href={projectBoardHref} className="inline-flex items-center gap-1 text-xs font-medium text-lapis hover:underline">
              Public board
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {workflows.map((wf) => (
              <Link
                key={wf.title}
                href={wf.href}
                className="group flex flex-col justify-between border border-transparent bg-surface-soft/60 p-4 transition-colors hover:border-border hover:bg-surface-raised"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-medium text-foreground group-hover:text-lapis">
                      {wf.title}
                    </h3>
                    <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:text-lapis group-hover:opacity-100" />
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                    {wf.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Recent Activity Feed */}
        <section className="border border-border bg-card">
          <header className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-medium text-foreground">Recent feedback</h2>
            <Link
              href={feedbackHref}
              className="inline-flex items-center gap-1 text-xs font-medium text-lapis hover:underline"
            >
              Open Inbox
              <ArrowRight className="h-3 w-3" />
            </Link>
          </header>

          {!recentFeedback || recentFeedback.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Inbox className="h-8 w-8 text-muted-foreground/35" />
              <p className="mt-3 text-sm font-medium text-foreground">No feedback yet</p>
              <p className="mt-1 max-w-[260px] text-xs leading-relaxed text-muted-foreground">
                Your first verified widget test or MCP submission will appear here.
              </p>
              {primaryProject && (
                <Button asChild variant="outline" size="sm" className="mt-4 gap-1.5">
                  <Link href={projectInstallHref}>
                    Continue setup
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-border">
              {(recentFeedback as Feedback[]).map((fb) => (
                <Link
                  key={fb.id}
                  href={`/feedback/${fb.id}`}
                  className={cn(
                    'group flex gap-3 px-4 py-3 transition-colors hover:bg-surface-soft/75',
                    isFeedbackUnread(fb) && 'bg-lapis-soft/35',
                  )}
                >
                  <TypeIcon type={fb.type} className="mt-0.5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        'text-[13px] leading-snug text-foreground/80 transition-colors group-hover:text-foreground',
                        isFeedbackUnread(fb) && 'font-medium text-foreground',
                      )}
                    >
                      {truncate(fb.message, 120)}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span className={cn('capitalize', getStatusColor(fb.status))}>
                        {fb.status.replace('_', ' ')}
                      </span>
                      {fb.projects && (
                        <>
                          <span className="opacity-40">·</span>
                          <span>{fb.projects.name}</span>
                        </>
                      )}
                      {fb.agent_name && (
                        <>
                          <span className="opacity-40">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Bot className="h-3 w-3" />
                            {fb.agent_name}
                          </span>
                        </>
                      )}
                      <span className="opacity-40">·</span>
                      <span className="font-mono text-[10.5px]">{formatRelativeTime(fb.created_at)}</span>
                    </div>
                  </div>
                  {fb.rating && (
                    <div className="flex shrink-0 items-center gap-0.5 self-start pt-0.5">
                      {Array.from({ length: 5 }, (_, i) => (
                        <Star
                          key={i}
                          className={cn(
                            'h-2.5 w-2.5',
                            i < fb.rating!
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-muted-foreground/20',
                          )}
                        />
                      ))}
                    </div>
                  )}
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Minimal 7-Day Trend Bar Chart */}
        {total > 0 && (
          <section className="border border-border bg-card p-4">
            <header className="flex items-center justify-between pb-3">
              <div>
                <h2 className="text-sm font-medium text-foreground">7-day volume</h2>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Daily submissions across scope</p>
              </div>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">{total} total</span>
            </header>
            <div className="flex items-end gap-2" style={{ height: 84 }}>
              {days7.map((day, i) => {
                const count = sparkCounts[i] || 0
                const heightPct = Math.max((count / sparkMax) * 100, 6)
                const isToday = i === days7.length - 1
                return (
                  <div key={day} className="group flex h-full flex-1 flex-col items-center gap-1">
                    <span
                      className={cn(
                        'font-mono text-[10px] tabular-nums',
                        count > 0 ? 'text-muted-foreground' : 'select-none text-transparent',
                      )}
                    >
                      {count || '0'}
                    </span>
                    <div className="relative min-h-1 w-full flex-1 overflow-hidden bg-surface-inset" aria-hidden="true">
                      <div
                        className={cn(
                          'absolute inset-0 origin-bottom transition-transform duration-300',
                          isToday ? 'bg-foreground' : 'bg-foreground/30 group-hover:bg-lapis',
                        )}
                        style={{ transform: `scaleY(${heightPct / 100})` }}
                      />
                    </div>
                    <span className={cn('font-mono text-[10px] uppercase', isToday ? 'font-bold text-foreground' : 'text-muted-foreground')}>
                      {new Date(day + 'T12:00:00').toLocaleDateString('en', { weekday: 'short' })}
                    </span>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {/* TypeSafe-Style 4-Column Bottom Resource Bar */}
        <section className="grid grid-cols-2 divide-x divide-y divide-border border border-border bg-card sm:grid-cols-4 sm:divide-y-0">
          <Link href="/docs" className="flex items-center gap-2 px-3.5 py-3 text-xs text-muted-foreground transition-colors hover:bg-lapis-soft hover:text-lapis">
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">MCP Docs</span>
          </Link>
          <Link href="/boards" className="flex items-center gap-2 px-3.5 py-3 text-xs text-muted-foreground transition-colors hover:bg-lapis-soft hover:text-lapis">
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Public Boards</span>
          </Link>
          <Link href="/dashboard?tour=1" className="flex items-center gap-2 px-3.5 py-3 text-xs text-muted-foreground transition-colors hover:bg-lapis-soft hover:text-lapis">
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Replay Tour</span>
          </Link>
          <a
            href="https://github.com/WarriorSushi/Feedbacks.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-3.5 py-3 text-xs text-muted-foreground transition-colors hover:bg-lapis-soft hover:text-lapis"
          >
            <Github className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">GitHub Repo</span>
          </a>
        </section>
      </div>

      {/* Right Quickstart Rail (exact console.typesafe.ai pattern) */}
      <div className="mt-6 lg:mt-0">
        <ConsoleQuickstartRail
          projectId={primaryProject?.id}
          projectName={primaryProject?.name}
          appOrigin={publicEnv.NEXT_PUBLIC_APP_ORIGIN}
          totalFeedback={total}
          typeBreakdown={typeBreakdown}
          feedbackHref={feedbackHref}
        />
      </div>
    </div>
  )
}
