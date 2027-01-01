import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { ProjectRequiredEmpty } from '@/components/project-required-empty'
import { CURRENT_PROJECT_COOKIE, getSelectedProject } from '@/lib/project-selection'
import { getOwnedProjects, getRequestUser } from '@/lib/supabase-server'

export const metadata = {
  title: 'Feedback Form',
}

export default async function FeedbackFormShortcutPage() {
  const [cookieStore, user] = await Promise.all([cookies(), getRequestUser()])
  if (!user) redirect('/auth')

  const preferredProjectId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value
  const projects = await getOwnedProjects(user.id)

  const project = getSelectedProject(projects, preferredProjectId)
  if (project) redirect(`/projects/${project.id}/feedback-form`)

  return (
    <ProjectRequiredEmpty
      eyebrow="Feedback Form"
      title="Design your feedback form remotely"
      description="Create a project first, then choose placement, colors, templates, and custom fields in Form Designer."
    />
  )
}
