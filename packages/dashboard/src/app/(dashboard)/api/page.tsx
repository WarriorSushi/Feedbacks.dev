import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { ProjectRequiredEmpty } from '@/components/project-required-empty'
import { CURRENT_PROJECT_COOKIE, getSelectedProject } from '@/lib/project-selection'
import { getOwnedProjects, getRequestUser } from '@/lib/supabase-server'

export const metadata = {
  title: 'API & AI',
}

export default async function ApiShortcutPage() {
  const [cookieStore, user] = await Promise.all([cookies(), getRequestUser()])
  if (!user) redirect('/auth')

  const preferredProjectId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value
  const projects = await getOwnedProjects(user.id)

  const project = getSelectedProject(projects, preferredProjectId)
  if (project) redirect(`/projects/${project.id}/api`)

  return (
    <ProjectRequiredEmpty
      eyebrow="API & AI"
      title="Connect through Remote MCP or REST"
      description="Create a project first to issue scoped keys and run any of the 36 Remote MCP tools."
    />
  )
}
