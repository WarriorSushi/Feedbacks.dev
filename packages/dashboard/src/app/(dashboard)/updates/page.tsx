import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { getOwnedProjects, getRequestUser } from '@/lib/supabase-server'
import {
  buildProjectShortcutPath,
  CURRENT_PROJECT_COOKIE,
  getSelectedProject,
  resolveRequestedProjectId,
  type ShortcutSearchParams,
} from '@/lib/project-selection'

export default async function UpdatesRedirectPage({
  searchParams,
}: {
  searchParams?: Promise<ShortcutSearchParams>
}) {
  const [user, cookieStore, params] = await Promise.all([
    getRequestUser(),
    cookies(),
    searchParams,
  ])

  if (!user) {
    redirect('/auth')
  }

  const projects = await getOwnedProjects(user.id)

  const selected = getSelectedProject(
    projects,
    resolveRequestedProjectId(params, cookieStore.get(CURRENT_PROJECT_COOKIE)?.value),
  )
  if (selected) {
    redirect(buildProjectShortcutPath(`/projects/${encodeURIComponent(selected.id)}/release-notes`, params))
  }

  redirect('/projects/new?goal=updates')
}
