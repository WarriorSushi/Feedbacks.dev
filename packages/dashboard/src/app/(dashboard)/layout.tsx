import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { cookies } from 'next/headers'
import { createServerSupabase, getOwnedProjects, getRequestUser } from '@/lib/supabase-server'
import { Sidebar } from '@/components/sidebar'
import { ProductTour } from '@/components/product-tour'
import { CURRENT_PROJECT_COOKIE } from '@/lib/project-selection'
import { deriveEarlyAdopterStatus, getEarlyAdopterMembershipForUser, isEarlyAdopterFeedbackOpen, isEarlyAdopterProgrammeActive } from '@/lib/early-adopter'
import { ProActivationCelebrationHost } from '@/components/pro-activation-celebration-host'
import { getProActivationKey, hasActivePro } from '@/lib/pro-activation'
import { FeedbacksWidgetScript } from '@/components/feedbacks-widget-script'
import { CommandPalette } from '@/components/command-palette'
import { KeyboardShortcutsModal } from '@/components/keyboard-shortcuts-modal'
import { ConsoleAnnouncementBar } from '@/components/console-announcement-bar'
import { ConsoleWorkspaceShell } from '@/components/console-workspace-shell'
import { getCurrentUserBillingSummary } from '@/lib/billing'
import { publicEnv } from '@/lib/public-env'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [supabase, user] = await Promise.all([
    createServerSupabase(),
    getRequestUser(),
  ])

  if (!user) {
    redirect('/auth')
  }

  const [
    { projects, boardSettings },
    billingSummary,
    { data: userSettings },
    earlyAdopterMembership,
    headersList,
    cookieStore,
  ] = await Promise.all([
    getOwnedProjects(user.id).then(async (owned) => {
      const ids = owned.map((project) => project.id)
      const { data: boards } = ids.length > 0
        ? await supabase
            .from('public_board_settings')
            .select('project_id, slug, enabled')
            .eq('enabled', true)
            .in('project_id', ids)
        : { data: [] }
      return { projects: owned, boardSettings: boards }
    }),
    getCurrentUserBillingSummary(),
    supabase
      .from('user_settings')
      .select('preferences')
      .eq('user_id', user.id)
      .maybeSingle(),
    getEarlyAdopterMembershipForUser(user.id),
    headers(),
    cookies(),
  ])

  const billingAccount = billingSummary?.account ?? null
  const projectList = projects.map((project) => ({
    id: project.id,
    name: project.name,
    settings: (project.settings || {}) as { icon?: string },
  }))

  // Extract current project ID from URL path (never treat /projects/new as a project ID)
  const pathname = headersList.get('x-pathname') || headersList.get('x-invoke-path') || ''
  const projectMatch = pathname.match(/\/projects\/([^/]+)/)
  const pathProjectId = projectMatch?.[1] && projectMatch[1] !== 'new' ? projectMatch[1] : undefined
  const storedProjectId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value
  const currentProjectId = projects?.find((project) => project.id === pathProjectId)?.id
    || projects?.find((project) => project.id === storedProjectId)?.id

  // Build project -> board slug map
  const boardSlugs: Record<string, string> = {}
  boardSettings?.forEach((b: { project_id: string; slug: string }) => {
    boardSlugs[b.project_id] = b.slug
  })

  const preferences =
    userSettings?.preferences && typeof userSettings.preferences === 'object'
      ? (userSettings.preferences as {
        productTourCompletedAt?: string
        productTourDismissedAt?: string
        guidedTutorialProgress?: Record<string, { stepIndex: number; completedAt?: string; dismissedAt?: string }>
        })
      : {}
  const effectiveEarlyAdopterMembership = earlyAdopterMembership
    ? { ...earlyAdopterMembership, status: deriveEarlyAdopterStatus(earlyAdopterMembership) }
    : null
  const requiredEarlyAdopterOnboarding = Boolean(
    effectiveEarlyAdopterMembership
    && ['accepted', 'onboarding'].includes(effectiveEarlyAdopterMembership.status)
  )
  // Do not interrupt a brand-new 0-project user with a modal tour before they create their first project.
  const shouldOfferStandardOnboarding = Boolean(
    !requiredEarlyAdopterOnboarding
    && projectList.length > 0
    && !preferences.productTourCompletedAt
    && !preferences.productTourDismissedAt
  )

  const planUsage = billingSummary
    ? {
        planLabel: billingSummary.entitlements.label,
        feedbackThisMonth: billingSummary.usage.feedbackThisMonth,
        feedbackMonthlyLimit: billingSummary.entitlements.feedbackMonthlyLimit,
      }
    : null

  const activeProjectId = currentProjectId || projectList[0]?.id

  return (
    <div className="dashboard-shell flex h-dvh flex-col overflow-hidden bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-md focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2.5 focus:font-mono focus:text-xs focus:font-semibold focus:text-foreground focus:shadow-[var(--shadow-float)]"
      >
        Skip to main content
      </a>
      <ConsoleAnnouncementBar projectId={activeProjectId} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden md:flex-row">
        <Sidebar
          user={{
            email: user.email,
            user_metadata: user.user_metadata as { avatar_url?: string; full_name?: string },
          }}
          projects={projectList}
          currentProjectId={currentProjectId}
          boardSlugs={boardSlugs}
          billingAccount={billingAccount}
          planUsage={planUsage}
          earlyAdopterProgrammeActive={isEarlyAdopterProgrammeActive(effectiveEarlyAdopterMembership)}
          earlyAdopterProgramme={effectiveEarlyAdopterMembership ? {
            status: effectiveEarlyAdopterMembership.status,
            proMonthsEarned: effectiveEarlyAdopterMembership.pro_months_earned,
            feedbackOpensAt: effectiveEarlyAdopterMembership.feedback_opens_at,
            graceEndsAt: effectiveEarlyAdopterMembership.grace_ends_at,
            programmeEndsAt: effectiveEarlyAdopterMembership.programme_ends_at,
            feedbackOpen: isEarlyAdopterFeedbackOpen(effectiveEarlyAdopterMembership),
          } : null}
        />
        <ConsoleWorkspaceShell
          projectId={activeProjectId}
          projectName={projectList.find((project) => project.id === activeProjectId)?.name}
          boardSlug={activeProjectId ? boardSlugs[activeProjectId] : undefined}
          projects={projectList.map((p) => ({ id: p.id, name: p.name }))}
          boardSlugs={boardSlugs}
          appOrigin={publicEnv.NEXT_PUBLIC_APP_ORIGIN}
        >
          {children}
          <FeedbacksWidgetScript />
        </ConsoleWorkspaceShell>
      </div>
      <ProductTour
        initialOpen={requiredEarlyAdopterOnboarding || shouldOfferStandardOnboarding}
        required={requiredEarlyAdopterOnboarding}
        defaultProjectId={activeProjectId}
        initialTutorialProgress={preferences.guidedTutorialProgress}
      />
      <ProActivationCelebrationHost
        userId={user.id}
        active={hasActivePro(billingAccount)}
        activationKey={getProActivationKey(billingAccount)}
      />
      <CommandPalette
        currentProjectId={currentProjectId}
        projects={projectList.map((p) => ({ id: p.id, name: p.name }))}
        boardSlugs={boardSlugs}
        appOrigin={publicEnv.NEXT_PUBLIC_APP_ORIGIN}
      />
      <KeyboardShortcutsModal />
    </div>
  )
}
