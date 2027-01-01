import { createServerSupabase } from '@/lib/supabase-server'
import { getCurrentUserBillingSummary } from '@/lib/billing'
import { notFound } from 'next/navigation'
import type { Project } from '@/lib/types'
import { SAFE_PROJECT_COLUMNS } from '@/lib/api-auth'
import { toSafeWebhookConfig } from '@/lib/integration-secrets'
import { normalizeWebhookConfig } from '@/lib/webhook-config'
import { ProjectTabs } from '../../project-tabs'

export const dynamic = 'force-dynamic'

export default async function EditReleaseNotePage({ params }: { params: Promise<{ id: string; updateId: string }> }) {
  const { id, updateId } = await params
  const supabase = await createServerSupabase()
  const [{ data: project }, billingSummary] = await Promise.all([
    supabase.from('projects').select(SAFE_PROJECT_COLUMNS).eq('id', id).single(),
    getCurrentUserBillingSummary(),
  ])
  if (!project) notFound()
  const safeProject = {
    ...project,
    api_key: null,
    webhooks: toSafeWebhookConfig(normalizeWebhookConfig(project.webhooks)),
  } as Project
  return <ProjectTabs project={safeProject} billingSummary={billingSummary} initialTab="updates" updatesView="composer" updateId={updateId} />
}
