import { cookies } from 'next/headers'
import Link from 'next/link'
import { createAdminSupabase, getOwnedProjects, getRequestUser } from '@/lib/supabase-server'
import {
  CURRENT_PROJECT_COOKIE,
  getSelectedProject,
  resolveRequestedProjectId,
  type ShortcutSearchParams,
} from '@/lib/project-selection'
import { loadProjectSignalsData, type ProjectSignalsResponse } from '@/lib/signals-loader'
import { SignalsClient } from './signals-client'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/workspace-shell'
import { Plus } from 'lucide-react'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Signals & AI Triage' }

export default async function SignalsPage({
  searchParams,
}: {
  searchParams: Promise<ShortcutSearchParams>
}) {
  const user = await getRequestUser()

  const [cookieStore, params, projects] = await Promise.all([
    cookies(),
    searchParams,
    getOwnedProjects(user!.id),
  ])

  const selected = getSelectedProject(
    projects || [],
    resolveRequestedProjectId(params, cookieStore.get(CURRENT_PROJECT_COOKIE)?.value),
  )

  if (!selected) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Signals"
          description="Create a project first to cluster incoming feedback by revenue impact and generate coding-agent fix specs."
        />
        <Link href="/projects/new">
          <Button className="gap-1.5">
            <Plus className="h-4 w-4" />
            Create project
          </Button>
        </Link>
      </div>
    )
  }

  let initialData: ProjectSignalsResponse | null = null
  try {
    const admin = await createAdminSupabase()
    initialData = await loadProjectSignalsData(admin, { id: selected.id, name: selected.name })
  } catch {
    initialData = null
  }

  return (
    <SignalsClient
      projectId={selected.id}
      projectName={selected.name}
      initialData={initialData}
    />
  )
}
