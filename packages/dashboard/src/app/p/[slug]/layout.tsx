import type { Metadata } from 'next'
import { Sidebar } from '@/components/sidebar'
import { getCurrentUserBillingSummary } from '@/lib/billing'
import {
  deriveEarlyAdopterStatus,
  getEarlyAdopterMembershipForUser,
  isEarlyAdopterFeedbackOpen,
  isEarlyAdopterProgrammeActive,
} from '@/lib/early-adopter'
import { createAdminSupabase, createServerSupabase, getOwnedProjects, getRequestUser } from '@/lib/supabase-server'

export const metadata: Metadata = {
  title: 'Feature Board',
  description: 'Vote on features and share your feedback',
}

export default function PublicBoardLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  return <PublicBoardShell params={params}>{children}</PublicBoardShell>
}

async function PublicBoardShell({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const [{ slug }, supabase, admin, user] = await Promise.all([
    params,
    createServerSupabase(),
    createAdminSupabase(),
    getRequestUser(),
  ])

  if (user) {
    const [projects, billingSummary, earlyAdopterMembership, { data: boardSettings }, { data: currentBoard }] =
      await Promise.all([
        getOwnedProjects(user.id),
        getCurrentUserBillingSummary(),
        getEarlyAdopterMembershipForUser(user.id),
        supabase
          .from('public_board_settings')
          .select('project_id, slug, enabled')
          .eq('enabled', true),
        admin
          .from('public_board_settings')
          .select('project_id')
          .eq('slug', slug)
          .eq('enabled', true)
          .maybeSingle(),
      ])

    const ownedProjects = projects.map((project) => ({
      id: project.id,
      name: project.name,
      settings: (project.settings || {}) as { icon?: string },
    }))
    const ownsCurrentProject = ownedProjects.some((project) => project.id === currentBoard?.project_id)
    const boardSlugs: Record<string, string> = {}
    boardSettings?.forEach((board: { project_id: string; slug: string }) => {
      boardSlugs[board.project_id] = board.slug
    })

    const effectiveEarlyAdopter = earlyAdopterMembership
      ? { ...earlyAdopterMembership, status: deriveEarlyAdopterStatus(earlyAdopterMembership) }
      : null
    const planUsage = billingSummary
      ? {
          planLabel: billingSummary.entitlements.label,
          feedbackThisMonth: billingSummary.usage.feedbackThisMonth,
          feedbackMonthlyLimit: billingSummary.entitlements.feedbackMonthlyLimit,
        }
      : null

    return (
      <div className="flex h-dvh flex-col bg-background md:flex-row">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-md focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2.5 focus:font-mono focus:text-xs focus:font-semibold focus:text-foreground focus:shadow-[var(--shadow-float)]"
        >
          Skip to main content
        </a>
        <Sidebar
          user={{
            email: user.email,
            user_metadata: user.user_metadata as { avatar_url?: string; full_name?: string },
          }}
          projects={ownedProjects}
          currentProjectId={ownsCurrentProject ? currentBoard?.project_id : undefined}
          boardSlugs={boardSlugs}
          billingAccount={billingSummary?.account ?? null}
          planUsage={planUsage}
          earlyAdopterProgrammeActive={isEarlyAdopterProgrammeActive(effectiveEarlyAdopter)}
          earlyAdopterProgramme={
            effectiveEarlyAdopter
              ? {
                  status: effectiveEarlyAdopter.status,
                  proMonthsEarned: effectiveEarlyAdopter.pro_months_earned,
                  feedbackOpensAt: effectiveEarlyAdopter.feedback_opens_at,
                  graceEndsAt: effectiveEarlyAdopter.grace_ends_at,
                  programmeEndsAt: effectiveEarlyAdopter.programme_ends_at,
                  feedbackOpen: isEarlyAdopterFeedbackOpen(effectiveEarlyAdopter),
                }
              : null
          }
        />
        <main id="main-content" className="min-h-0 flex-1 overflow-y-auto bg-surface-canvas pb-[env(safe-area-inset-bottom,0px)]">
          {children}
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-surface-canvas text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-md focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2.5 focus:font-mono focus:text-xs focus:font-semibold focus:text-foreground focus:shadow-[var(--shadow-float)]"
      >
        Skip to main content
      </a>
      <main id="main-content">{children}</main>
    </div>
  )
}
