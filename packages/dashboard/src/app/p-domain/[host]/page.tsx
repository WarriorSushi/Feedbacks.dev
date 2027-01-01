import { notFound } from 'next/navigation'
import { createAdminSupabase } from '@/lib/supabase-server'
import { getUserEntitlementsOnly } from '@/lib/billing'
import { normalizeCustomDomain } from '@/lib/custom-domains'
import PublicBoardPage from '@/app/p/[slug]/page'

export const dynamic = 'force-dynamic'

export default async function CustomDomainBoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ host: string }>
  searchParams?: Promise<{ page?: string; tab?: string }>
}) {
  const { host } = await params
  const normalized = normalizeCustomDomain(decodeURIComponent(host))
  if (!normalized) notFound()

  const admin = await createAdminSupabase()
  const { data: board, error } = await admin
    .from('public_board_settings')
    .select('project_id, slug, enabled, custom_domain_verified_at')
    .eq('custom_domain', normalized)
    .eq('enabled', true)
    .maybeSingle()

  if (error || !board || !board.custom_domain_verified_at) {
    notFound()
  }

  const { data: project } = await admin
    .from('projects')
    .select('owner_user_id, plan_frozen_at')
    .eq('id', board.project_id)
    .maybeSingle()

  if (!project || project.plan_frozen_at) notFound()

  const { entitlements } = await getUserEntitlementsOnly(project.owner_user_id)
  if (!entitlements.customDomain) {
    notFound()
  }

  return PublicBoardPage({
    params: Promise.resolve({ slug: board.slug }),
    searchParams,
  })
}
