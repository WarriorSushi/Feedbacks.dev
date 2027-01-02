import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { ProjectRequiredEmpty } from '@/components/project-required-empty'
import {
  buildProjectShortcutPath,
  CURRENT_PROJECT_COOKIE,
  getSelectedProject,
  resolveRequestedProjectId,
  type ShortcutSearchParams,
} from '@/lib/project-selection'
import { getOwnedProjects, getRequestUser } from '@/lib/supabase-server'

export const metadata = {
  title: 'Integrations',
}

export default async function IntegrationsPage({
  searchParams,
}: {
  searchParams?: Promise<ShortcutSearchParams>
}) {
  const [cookieStore, user, params] = await Promise.all([cookies(), getRequestUser(), searchParams])
  if (!user) redirect('/auth')

  const preferredProjectId = resolveRequestedProjectId(
    params,
    cookieStore.get(CURRENT_PROJECT_COOKIE)?.value,
  )
  const projects = await getOwnedProjects(user.id)

  const project = getSelectedProject(projects, preferredProjectId)
  if (project) {
    redirect(buildProjectShortcutPath(`/projects/${encodeURIComponent(project.id)}/integrations`, params))
  }

  return (
    <ProjectRequiredEmpty
      eyebrow="Integrations"
      title="Connect feedback to your workflow"
      description="Create a project, then add Slack, Discord, GitHub, or webhook routing from its workspace."
    />
  )
}
