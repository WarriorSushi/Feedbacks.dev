import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { ProjectRequiredEmpty } from '@/components/project-required-empty'
import { CURRENT_PROJECT_COOKIE, getSelectedProject } from '@/lib/project-selection'
import { getOwnedProjects, getRequestUser } from '@/lib/supabase-server'

export const metadata = {
  title: 'Board Designer',
}

export default async function BoardShortcutPage() {
  const [cookieStore, user] = await Promise.all([cookies(), getRequestUser()])
  if (!user) redirect('/auth')

  const preferredProjectId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value
  const projects = await getOwnedProjects(user.id)

  const project = getSelectedProject(projects, preferredProjectId)
  if (project) redirect(`/projects/${project.id}/board`)

  return (
    <ProjectRequiredEmpty
      eyebrow="Board Designer"
      title="Share a public roadmap and voting board"
      description="Create a project first, then design your public feedbacks page, publish it, and manage upvotes and posts."
    />
  )
}
