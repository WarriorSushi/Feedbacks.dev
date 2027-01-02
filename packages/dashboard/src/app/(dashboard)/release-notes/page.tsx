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
  title: 'Updates',
}

export default async function ReleaseNotesShortcutPage({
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
    redirect(buildProjectShortcutPath(`/projects/${encodeURIComponent(project.id)}/release-notes`, params))
  }

  return (
    <ProjectRequiredEmpty
      eyebrow="Updates"
      title="Publish release notes through your shared embed"
      description="Create a project first, then draft and ship What's New announcements to your users."
    />
  )
}
