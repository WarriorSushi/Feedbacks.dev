import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { computeProjectAnalytics } from '@/lib/project-analytics'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const auth = await getAuthedUserAndProject(id)
  if ('error' in auth) return auth.error

  const daysParam = Number(request.nextUrl.searchParams.get('days') || '')
  const analytics = await computeProjectAnalytics({
    admin: auth.admin,
    ownerUserId: auth.user.id,
    projectId: id,
    projectName: auth.project.name,
    requestedDays: Number.isFinite(daysParam) && daysParam > 0 ? daysParam : undefined,
  })

  return NextResponse.json(analytics, { headers: { 'Cache-Control': 'private, no-store' } })
}
