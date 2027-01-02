import { Suspense } from 'react'
import { cookies } from 'next/headers'
import { Loader2 } from 'lucide-react'
import { getCurrentUserBillingSummary } from '@/lib/billing'
import { CURRENT_PROJECT_COOKIE } from '@/lib/project-selection'
import { createServerSupabase, getOwnedProjects, getRequestUser } from '@/lib/supabase-server'
import { PageHeader } from '@/components/ui/workspace-shell'
import { FeedbackInboxClient } from './feedback-inbox-client'
import { SetupProgress } from '../projects/[id]/project-flow-nav'
import {
  getEarlyFeedbackProjectCandidate,
  getFeedbackHistoryCutoff,
  getFeedbackInboxQueryKey,
  parseFeedbackInboxFilters,
  queryFeedbackInbox,
  resolveFeedbackInboxProject,
  type FeedbackInboxProject,
} from './feedback-inbox-query'

type FeedbackInboxPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function toURLSearchParams(values: Record<string, string | string[] | undefined>) {
  const searchParams = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (Array.isArray(value)) value.forEach((item) => searchParams.append(key, item))
    else if (value !== undefined) searchParams.set(key, value)
  }
  return searchParams
}

function decodeProjectCookie(value?: string) {
  if (!value) return undefined
  try {
    return decodeURIComponent(value)
  } catch {
    return undefined
  }
}

export default async function FeedbackInboxPage({ searchParams }: FeedbackInboxPageProps) {
  const resolvedSearchParams = await searchParams

  return (
    <Suspense fallback={<FeedbackInboxLoading />}>
      <FeedbackInboxData searchParams={resolvedSearchParams} />
    </Suspense>
  )
}

async function FeedbackInboxData({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>
}) {
  const filters = parseFeedbackInboxFilters(toURLSearchParams(searchParams))
  const [cookieStore, supabase, user] = await Promise.all([
    cookies(),
    createServerSupabase(),
    getRequestUser(),
  ])
  const storedProjectId = decodeProjectCookie(cookieStore.get(CURRENT_PROJECT_COOKIE)?.value)
  const earlyCandidate = getEarlyFeedbackProjectCandidate(filters, storedProjectId)

  const projectsPromise = user
    ? getOwnedProjects(user.id).then((list) =>
        [...(list || [])]
          .map((p) => ({ id: p.id, name: p.name, settings: p.settings }) as FeedbackInboxProject)
          .sort((a, b) => a.name.localeCompare(b.name)),
      )
    : supabase
        .from('projects')
        .select('id, name, settings')
        .order('name', { ascending: true })
        .then((res) => (res.data as FeedbackInboxProject[] | null) || [])
  const billingPromise = getCurrentUserBillingSummary()
  const earlyFeedbackPromise = earlyCandidate.canLoadEarly
    ? billingPromise.then((billingSummary) => queryFeedbackInbox(
        supabase,
        filters,
        earlyCandidate.projectId,
        getFeedbackHistoryCutoff(billingSummary),
      ))
    : null

  const [projects, billingSummary, earlyFeedback] = await Promise.all([
    projectsPromise,
    billingPromise,
    earlyFeedbackPromise,
  ])
  const { defaultProjectId, projectId } = resolveFeedbackInboxProject(
    filters,
    projects,
    storedProjectId,
  )
  const historyCutoff = getFeedbackHistoryCutoff(billingSummary)
  const initialFeedback = earlyFeedback && earlyCandidate.projectId === projectId
    ? earlyFeedback
    : await queryFeedbackInbox(supabase, filters, projectId, historyCutoff)

  const showSetupProgress = Boolean(
    filters.requestedProjectId
    && filters.requestedProjectId !== 'all'
    && (searchParams.from === 'setup' || initialFeedback.total === 0),
  )

  return (
    <div className="space-y-5">
      {showSetupProgress ? (
        <SetupProgress projectId={filters.requestedProjectId!} activeStep="inbox" />
      ) : null}
      <FeedbackInboxClient
        initialFeedbacks={initialFeedback.feedbacks}
        initialTotal={initialFeedback.total}
        initialProjects={projects}
        initialDefaultProjectId={defaultProjectId}
        initialHistoryDays={billingSummary?.entitlements.historyDays ?? null}
        initialHistoryCutoff={historyCutoff}
        initialQueryKey={getFeedbackInboxQueryKey(filters, projectId, historyCutoff)}
        initialLoadFailed={Boolean(initialFeedback.error)}
      />
    </div>
  )
}

function FeedbackInboxLoading() {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Inbox"
        title="Feedbacks"
        description="Review new messages and move the useful signal forward."
      />
      <section
        aria-busy="true"
        aria-label="Loading feedback"
        className="flex items-center justify-center rounded-lg border bg-card py-20 shadow-[var(--shadow-card)]"
      >
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </section>
    </div>
  )
}
