import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { createServerSupabase, getRequestUser } from '@/lib/supabase-server'
import { CURRENT_PROJECT_COOKIE, getSelectedProject } from '@/lib/project-selection'

export default async function UpdatesRedirectPage() {
  const [supabase, user, cookieStore] = await Promise.all([
    createServerSupabase(),
    getRequestUser(),
    cookies(),
  ])

  if (!user) {
    redirect('/auth')
  }

  const { data: projects } = await supabase
    .from('projects')
    .select('id, name')
    .eq('owner_user_id', user.id)
    .order('created_at', { ascending: false })

  const selected = getSelectedProject(projects || [], cookieStore.get(CURRENT_PROJECT_COOKIE)?.value)
  if (selected) {
    redirect(`/projects/${encodeURIComponent(selected.id)}/release-notes`)
  }

  redirect('/projects/new?goal=updates')
}
