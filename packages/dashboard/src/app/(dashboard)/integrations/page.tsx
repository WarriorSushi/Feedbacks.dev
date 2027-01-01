import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { ProjectRequiredEmpty } from '@/components/project-required-empty'
import { CURRENT_PROJECT_COOKIE, getSelectedProject } from '@/lib/project-selection'
import { getOwnedProjects, getRequestUser } from '@/lib/supabase-server'

export const metadata = {
  title: 'Integrations',
}

export default async function IntegrationsPage() {
  const [cookieStore, user] = await Promise.all([cookies(), getRequestUser()])
  if (!user) redirect('/auth')

  const preferredProjectId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value
  const projects = await getOwnedProjects(user.id)

  const project = getSelectedProject(projects, preferredProjectId)
  if (project) redirect(`/projects/${project.id}/integrations`)

  return (
    <ProjectRequiredEmpty
      eyebrow="Integrations"
      title="Connect feedback to your workflow"
      description="Create a project, then add Slack, Discord, GitHub, or webhook routing from its workspace."
    />
  )
}
