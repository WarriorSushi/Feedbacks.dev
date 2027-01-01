import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { resolveProjectChangelogSubscribers } from '@/lib/changelog-broadcast'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; updateId: string }> },
) {
  const { id, updateId } = await params
  const auth = await getAuthedUserAndProject(id)
  if ('error' in auth) return auth.error

  const { summary } = await resolveProjectChangelogSubscribers({
    admin: auth.admin,
    projectId: id,
    ownerUserId: auth.user.id,
    updateId,
  })

  return NextResponse.json({ audience: summary }, { headers: { 'Cache-Control': 'no-store' } })
}
