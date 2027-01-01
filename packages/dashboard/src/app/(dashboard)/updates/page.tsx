import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { getOwnedProjects, getRequestUser } from '@/lib/supabase-server'
import { CURRENT_PROJECT_COOKIE, getSelectedProject } from '@/lib/project-selection'

export default async function UpdatesRedirectPage() {
  const [user, cookieStore] = await Promise.all([
    getRequestUser(),
    cookies(),
  ])

  if (!user) {
    redirect('/auth')
  }

  const projects = await getOwnedProjects(user.id)

  const selected = getSelectedProject(projects, cookieStore.get(CURRENT_PROJECT_COOKIE)?.value)
  if (selected) {
    redirect(`/projects/${encodeURIComponent(selected.id)}/release-notes`)
  }

  redirect('/projects/new?goal=updates')
}
