import { createServerSupabase, getOwnedProjects, getRequestUser } from '@/lib/supabase-server'
import { cookies } from 'next/headers'
import { getCurrentUserBillingSummary, getHistoryCutoff } from '@/lib/billing'
import { Button } from '@/components/ui/button'
import { AsciiDashboardHero } from '@/components/ui/ascii-art'
import { InfoTip } from '@/components/ui/info-tip'
import { DashboardRefresher } from '@/components/dashboard-refresher'
import { SetupActivationRail } from '@/components/setup-activation-rail'
import { SendTestFeedbackButton } from '@/components/send-test-feedback-button'
import { isFeedbackUnread } from '@/lib/feedback-read-state'
import { cn, formatRelativeTime, truncate, getStatusColor } from '@/lib/utils'
import type { Feedback } from '@/lib/types'
import { CURRENT_PROJECT_COOKIE, getSelectedProject } from '@/lib/project-selection'
import { loadDashboardStats } from '@/lib/dashboard-stats'
import Link from 'next/link'
import {
  Star,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Inbox,
  Bot,
  Code2,
  Bug,
  Lightbulb,
  Smile,
  CircleHelp,
  MessageSquare,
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

function FlightRecorderArt() {
  return (
    <svg viewBox="0 0 180 56" className="h-12 w-auto text-foreground" fill="none" aria-hidden="true">
      <rect x="8" y="6" width="96" height="44" stroke="currentColor" strokeWidth="1.25" strokeOpacity="0.65" />
      <line x1="8" y1="16" x2="104" y2="16" stroke="currentColor" strokeWidth="1" strokeOpacity="0.4" />
      <circle cx="15" cy="11" r="1.8" fill="#F386A1" />
      <circle cx="22" cy="11" r="1.8" fill="#F2CA2C" />
      <circle cx="29" cy="11" r="1.8" fill="#03AA5C" />
      <path d="M18 35 H38 L45 24 L52 40 L60 29 L66 35 H94" stroke="#346BCB" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M104 28 H124" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3" strokeOpacity="0.5" />
      <rect x="126" y="14" width="42" height="28" stroke="#DB6A86" strokeWidth="1.25" fill="#F386A1" fillOpacity="0.14" />
      <line x1="133" y1="24" x2="160" y2="24" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.7" />
      <line x1="133" y1="32" x2="152" y2="32" stroke="#8B6ECD" strokeWidth="1.2" />
    </svg>
  )
}

function ClosedLoopArt() {
  return (
    <svg viewBox="0 0 180 56" className="h-12 w-auto text-foreground" fill="none" aria-hidden="true">
      <ellipse cx="32" cy="43" rx="16" ry="5" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.45" />
      <ellipse cx="90" cy="43" rx="14" ry="4.5" stroke="#8B6ECD" strokeWidth="1.2" strokeOpacity="0.65" />
      <ellipse cx="148" cy="43" rx="16" ry="5" stroke="#03AA5C" strokeWidth="1.25" />
      <path d="M32 40 C42 8, 80 8, 90 40" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeOpacity="0.75" />
      <path d="M90 40 C100 12, 138 12, 148 40" stroke="#346BCB" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="32" cy="40" r="3" fill="#F386A1" />
      <circle cx="90" cy="40" r="3" fill="#8B6ECD" />
      <circle cx="148" cy="40" r="3.5" fill="#03AA5C" />
    </svg>
  )
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; scope?: string }>
}) {
  const [supabase, user] = await Promise.all([
    createServerSupabase(),
    getRequestUser(),
  ])
  const [billingSummary, cookieStore, requestedParams, ownedProjects] = await Promise.all([
    getCurrentUserBillingSummary(),
    cookies(),
    searchParams,
    getOwnedProjects(user!.id),
  ])
  const historyCutoff = billingSummary ? getHistoryCutoff(billingSummary) : null
  const selectedProject = getSelectedProject(
    ownedProjects || [],
    requestedParams.project || cookieStore.get(CURRENT_PROJECT_COOKIE)?.value,
  )
  const [{ data: embedInstallation }, { count: boardEnabledCount }, { count: updatesEnabledCount }, { count: apiKeysCount }] = selectedProject
    ? await Promise.all([
        supabase
          .from('project_embed_installations')
          .select('last_seen_at')
          .eq('project_id', selectedProject.id)
          .maybeSingle(),
        supabase
          .from('public_board_settings')
          .select('*', { count: 'exact', head: true })
          .eq('project_id', selectedProject.id)
          .eq('enabled', true),
        supabase
          .from('product_updates')
          .select('*', { count: 'exact', head: true })
          .eq('project_id', selectedProject.id)
          .eq('status', 'published'),
        supabase
          .from('project_api_keys')
          .select('*', { count: 'exact', head: true })
          .eq('project_id', selectedProject.id)
          .is('revoked_at', null),
      ])
    : [{ data: null }, { count: 0 }, { count: 0 }, { count: 0 }]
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
    ? supabase.from('feedback').select('id, project_id, message, type, status, rating, agent_name, read_at, created_at, projects(id, name)').eq('is_archived', false).gte('created_at', historyCutoff).order('created_at', { ascending: false }).limit(6)
    : supabase.from('feedback').select('id, project_id, message, type, status, rating, agent_name, read_at, created_at, projects(id, name)').eq('is_archived', false).order('created_at', { ascending: false }).limit(6)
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
        <div className="border border-border bg-card shadow-[var(--shadow-card)]">
          <div className="grid lg:grid-cols-[minmax(0,1fr)_280px]">
            <div className="p-7 sm:p-10">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                FIRST-RUN SETUP
              </p>
              <h1 className="text-title-2xl mt-3 font-display text-foreground">
                Welcome, {displayName}
              </h1>
              <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">
                Create one project, drop the &lt;20KB Flight-Recorder snippet into your app, and connect Claude Code, ChatGPT, Antigravity, or Cursor over Remote MCP.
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
                ['01', 'Name project', 'Creates a browser-safe project key'],
                ['02', 'Install widget', 'Captures errors, failed APIs & MRR'],
                ['03', 'Connect MCP', '36 tools for agents & chatbots'],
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

  const hasConnectedLoop = Boolean((apiKeysCount || 0) > 0 || (boardEnabledCount || 0) > 0 || (updatesEnabledCount || 0) > 0)
  const embedOrFeedbackActive = Boolean(embedInstallation || total > 0)
  const hasCompletedCoreSetup = Boolean(embedOrFeedbackActive && total > 0 && hasConnectedLoop)
  const projectApiHref = primaryProject ? `/projects/${encodeURIComponent(primaryProject.id)}/api` : '/projects/new'
  const projectInstallHref = primaryProject ? `/projects/${encodeURIComponent(primaryProject.id)}/install` : '/projects/new'
  const projectBoardHref = primaryProject ? `/projects/${encodeURIComponent(primaryProject.id)}/board` : '/projects/new'

  return (
    <div className="space-y-6">
      {/* Section 1: Spacious Executive Hero + 4-Cell KPI Bar */}
      <section className="overflow-hidden border border-border bg-card shadow-[var(--shadow-card)]">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="min-w-0 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                <span aria-hidden="true" className="h-1.5 w-1.5 bg-flamingo" />
                {showingAllProjects ? 'ALL PROJECTS' : (selectedProject?.name || 'WORKSPACE').toUpperCase()}
              </p>
              {selectedProject && (
                <div
                  className="dashboard-scope-toggle inline-flex items-center border border-border bg-surface-soft p-0.5 text-[11px]"
                  aria-label="Dashboard project scope"
                >
                  <Link
                    href="/dashboard"
                    data-testid="dashboard-current-project-scope"
                    aria-current={!showingAllProjects ? 'page' : undefined}
                    className={cn(
                      'px-2.5 py-0.5 font-medium transition-colors',
                      !showingAllProjects ? 'bg-card text-lapis shadow-sm' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {selectedProject.name}
                  </Link>
                  <Link
                    href="/dashboard?scope=all"
                    data-testid="dashboard-all-projects-scope"
                    aria-current={showingAllProjects ? 'page' : undefined}
                    className={cn(
                      'px-2.5 py-0.5 font-medium transition-colors',
                      showingAllProjects ? 'bg-card text-lapis shadow-sm' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    All
                  </Link>
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center gap-2">
              <h1 className="text-title-2xl font-display text-foreground">
                Ship from live signals
              </h1>
              <InfoTip
                title="How Your Feedback Loop Works"
                description="1) Your 19.4 KB widget captures user notes + console/API errors automatically. 2) Top Issues groups duplicates by customer MRR. 3) Your AI agent (Codex, Claude, Cursor) pulls the fix spec via Remote MCP and ships the patch."
                useCase="Open Agent Dock (top right, Cmd+.) anytime for a 1-click prompt tailored to the exact screen you are on."
              />
            </div>
            <p className="mt-2.5 max-w-xl text-sm leading-6 text-muted-foreground">
              {unread > 0
                ? `${unread} unread ${unread === 1 ? 'report needs' : 'reports need'} triage. Review in Inbox or pull the top MRR fix spec over Remote MCP.`
                : total > 0
                  ? `Welcome back, ${displayName}. Your inbox is clear and recent telemetry is synced.`
                  : `Welcome back, ${displayName}. Connect your widget snippet and send one test to activate the loop.`}
            </p>

            <div data-tour="dashboard-actions" className="mt-6 flex flex-wrap items-center gap-2.5">
              <Button asChild size="default" className="gap-2">
                <Link
                  href={
                    unread > 0
                      ? feedbackHref
                      : total === 0 && primaryProject
                        ? embedInstallation
                          ? `/projects/${encodeURIComponent(primaryProject.id)}/verify`
                          : projectInstallHref
                        : feedbackHref
                  }
                >
                  {unread > 0
                    ? `Open Inbox (${unread})`
                    : total === 0 && primaryProject
                      ? embedInstallation
                        ? 'Send test submission'
                        : 'Install snippet'
                      : 'Open Inbox'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
              <Button asChild size="default" variant="outline">
                <Link href="/signals">View Signals</Link>
              </Button>
              <Button asChild size="default" variant="ghost" className="text-muted-foreground hover:text-foreground">
                <Link href={projectApiHref}>Remote MCP &amp; API</Link>
              </Button>
            </div>
          </div>

          <AsciiDashboardHero />
        </div>

        {/* Spacious 4-Column Metric Strip */}
        <div className="grid grid-cols-2 border-t border-border bg-surface-raised/60 lg:grid-cols-4">
          {statCards.map((stat, idx) => (
            <Link
              key={stat.id}
              href={stat.href}
              className={cn(
                'group block border-b border-border px-5 py-4 transition-colors hover:bg-lapis-soft/55 sm:px-6 lg:border-b-0 lg:border-r',
                stat.urgent && 'bg-flamingo/15',
                idx % 2 === 0 && 'border-r',
                idx === 2 && 'border-b-0',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground group-hover:text-lapis">
                  {stat.urgent ? (
                    <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose" />
                  ) : null}
                  {stat.label}
                </p>
                <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground/45 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-lapis" />
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-medium tracking-[-0.03em] text-foreground tabular-nums">
                  {stat.value}
                </p>
                <p className="whitespace-nowrap font-mono text-[11px] text-muted-foreground">{stat.sub}</p>
              </div>
            </Link>
          ))}
          <Link
            href="/signals"
            className="group block px-5 py-4 transition-colors hover:bg-lapis-soft/55 sm:px-6"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground group-hover:text-lapis">7-day volume</p>
              <span className="inline-flex items-center gap-0.5 whitespace-nowrap font-mono text-[11px] text-lapis">
                Signals
                <ArrowUpRight className="h-3 w-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </span>
            </div>
            <div className="mt-2.5 flex h-6 items-end gap-1" aria-label="7-day trend">
              {days7.map((day, i) => {
                const count = sparkCounts[i] || 0
                const pct = Math.max((count / sparkMax) * 100, 22)
                const isToday = i === days7.length - 1
                return (
                  <span
                    key={day}
                    className={cn('flex-1', isToday ? 'bg-lapis' : 'bg-foreground/20')}
                    style={{ height: `${Math.round((pct / 100) * 22)}px` }}
                  />
                )
              })}
            </div>
          </Link>
        </div>
      </section>

      {/* Evolving Setup Activation Rail (auto-hides when complete or dismissed) */}
      {primaryProject && !showingAllProjects ? (
        <SetupActivationRail
          projectId={primaryProject.id}
          projectName={primaryProject.name}
          embedConnected={embedOrFeedbackActive}
          hasFeedback={total > 0}
          hasCustomizedForm={Boolean(primaryProject.settings?.widget_config?.templateId)}
          hasConnectedLoop={hasConnectedLoop}
        />
      ) : null}

      {/* First-Run Action Callout or Full-Width Refresher (never stack alongside active setup checklist) */}
      {total === 0 && primaryProject ? (
        <div
          data-tour="dashboard-capabilities"
          className="flex flex-col gap-4 border border-lapis/35 bg-card p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between"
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
                  : 'Paste the snippet into your app, or send a 1-click live test bug right now to experience Inbox -> Signal -> Fix Spec -> Changelog.'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <SendTestFeedbackButton projectId={primaryProject.id} variant="outline" />
            <Button asChild className="shrink-0">
              <Link href={embedInstallation ? `/projects/${primaryProject.id}/verify` : projectInstallHref}>
                {embedInstallation ? 'Verify embed' : 'Install embed'}
                <ArrowRight className="ml-2 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      ) : (showingAllProjects || hasCompletedCoreSetup) ? (
        <DashboardRefresher />
      ) : null}

      {/* Section 2: Balanced 2-Column Content (Recent Feedback + Signal Mix & Workflow Cards) */}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(250px,1fr)]">
        {/* Recent Feedback */}
        <section className="min-w-0 border border-border bg-card shadow-[var(--shadow-card)]">
          <header className="flex items-center justify-between border-b border-border px-5 py-3.5">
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
              <p className="mt-1 max-w-[280px] text-xs leading-relaxed text-muted-foreground">
                Your first verified widget test or MCP submission will appear here.
              </p>
              {primaryProject && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <SendTestFeedbackButton projectId={primaryProject.id} variant="outline" />
                  <Button asChild variant="outline" size="sm" className="gap-1.5">
                    <Link href={embedInstallation ? `/projects/${primaryProject.id}/verify` : projectInstallHref}>
                      {embedInstallation ? 'Verify embed' : 'Install snippet'}
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="divide-y divide-border">
              {(recentFeedback as unknown as Array<Pick<Feedback, 'id' | 'project_id' | 'message' | 'type' | 'status' | 'rating' | 'agent_name' | 'read_at' | 'created_at' | 'projects'>>).map((fb) => (
                <Link
                  key={fb.id}
                  href={`/feedback/${fb.id}`}
                  className={cn(
                    'group flex gap-3 px-5 py-3.5 transition-colors hover:bg-surface-soft',
                    isFeedbackUnread(fb) && 'bg-lapis-soft/35',
                  )}
                >
                  <TypeIcon type={fb.type} className="mt-0.5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        'text-[13.5px] leading-snug text-foreground/85 transition-colors group-hover:text-foreground',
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
                  <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/45 transition-transform group-hover:translate-x-0.5 group-hover:text-lapis" />
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Companion Column: Signal Mix + Focused Product Surface Cards */}
        <aside className="min-w-0 space-y-6">
          {/* Signal Mix */}
          <section className="border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-medium text-foreground">Signal mix</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {total > 0 ? `${total} total reports` : 'Waiting for first signal'}
                </p>
              </div>
              <Link href={feedbackHref} className="text-xs font-medium text-lapis hover:underline">
                View all
              </Link>
            </div>

            {typeBreakdown.length === 0 ? (
              <div className="mt-4 border border-dashed border-border bg-surface-soft px-3 py-5 text-center text-xs text-muted-foreground">
                No feedback data yet
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {typeBreakdown.map(({ type, count, pct }) => (
                  <div key={type}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="capitalize text-foreground">{type}</span>
                      <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden bg-muted">
                      <div
                        className={cn(
                          'h-full transition-all duration-300',
                          type === 'bug'
                            ? 'bg-vermillion'
                            : type === 'idea'
                              ? 'bg-lapis'
                              : type === 'praise'
                                ? 'bg-live'
                                : type === 'question'
                                  ? 'bg-purple'
                                  : 'bg-teal',
                        )}
                        style={{ width: `${Math.max(pct, 4)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Focused "feedbacks.dev in action" Cards */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-2 px-0.5">
              <h2 className="text-sm font-medium text-foreground">feedbacks.dev in action</h2>
              <Link href={projectBoardHref} className="inline-flex items-center gap-1 text-xs font-medium text-lapis hover:underline">
                Public board
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid gap-3">
              <Link
                href={projectInstallHref}
                className="group flex cursor-pointer items-center justify-between gap-4 border border-border bg-card p-4 shadow-[var(--shadow-card)] transition-all hover:border-lapis/60 hover:bg-lapis-soft/20 active:scale-[0.99]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-medium text-foreground group-hover:text-lapis">
                      Flight-Recorder Widget
                    </h3>
                    <span className="border border-teal/40 bg-teal/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground">
                      SDK
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground/50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-lapis" />
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Capture console errors, failed APIs &amp; MRR in &lt;20KB gzip.
                  </p>
                </div>
                <FlightRecorderArt />
              </Link>
              <Link
                href="/signals"
                className="group flex cursor-pointer items-center justify-between gap-4 border border-border bg-card p-4 shadow-[var(--shadow-card)] transition-all hover:border-lapis/60 hover:bg-lapis-soft/20 active:scale-[0.99]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-medium text-foreground group-hover:text-lapis">
                      AI Signals &amp; Closed Loop
                    </h3>
                    <span className="border border-rose/40 bg-flamingo/25 px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground">
                      MRR
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground/50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-lapis" />
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Rank clusters by revenue, copy Fix Specs &amp; auto-draft changelogs.
                  </p>
                </div>
                <ClosedLoopArt />
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
