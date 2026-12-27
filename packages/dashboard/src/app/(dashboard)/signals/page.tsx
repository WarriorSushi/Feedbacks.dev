import { cookies } from 'next/headers'
import Link from 'next/link'
import { createServerSupabase } from '@/lib/supabase-server'
import { CURRENT_PROJECT_COOKIE, getSelectedProject } from '@/lib/project-selection'
import { SignalsClient } from './signals-client'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/workspace-shell'
import { Plus } from 'lucide-react'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Signals & AI Triage' }

export default async function SignalsPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>
}) {
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [cookieStore, params, { data: projects }] = await Promise.all([
    cookies(),
    searchParams,
    supabase
      .from('projects')
      .select('id, name, domain, settings')
      .eq('owner_user_id', user!.id)
      .order('created_at', { ascending: false }),
  ])

  const selected = getSelectedProject(
    projects || [],
    params.project || cookieStore.get(CURRENT_PROJECT_COOKIE)?.value,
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

  return <SignalsClient projectId={selected.id} projectName={selected.name} />
}
