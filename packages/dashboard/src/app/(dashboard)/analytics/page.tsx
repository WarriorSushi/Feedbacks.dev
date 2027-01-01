import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createAdminSupabase, getOwnedProjects, getRequestUser } from '@/lib/supabase-server'
import { CURRENT_PROJECT_COOKIE } from '@/lib/project-selection'
import { computeProjectAnalytics } from '@/lib/project-analytics'
import { AnalyticsClient } from './analytics-client'

export const metadata = {
  title: 'Analytics | feedbacks.dev',
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string; days?: string }>
}) {
  const [user, params, cookieStore] = await Promise.all([
    getRequestUser(),
    searchParams,
    cookies(),
  ])

  if (!user) redirect('/auth')

  const projects = await getOwnedProjects(user.id)
  if (projects.length === 0) {
    redirect('/project-required?next=/analytics')
  }

  const cookieProjectId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value
  const activeProject =
    projects.find((p) => p.id === params.projectId) ||
    projects.find((p) => p.id === cookieProjectId) ||
    projects[0]

  const admin = await createAdminSupabase()
  const requestedDays = params.days ? Number(params.days) : undefined
  const initialAnalytics = await computeProjectAnalytics({
    admin,
    ownerUserId: user.id,
    projectId: activeProject.id,
    projectName: activeProject.name,
    requestedDays,
  })

  return (
    <AnalyticsClient
      projects={projects.map((p) => ({ id: p.id, name: p.name }))}
      initialProjectId={activeProject.id}
      initialAnalytics={initialAnalytics}
    />
  )
}
