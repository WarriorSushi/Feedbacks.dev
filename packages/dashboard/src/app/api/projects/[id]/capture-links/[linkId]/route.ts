import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'

type RouteParams = { params: Promise<{ id: string; linkId: string }> }

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  const { id, linkId } = await params
  const result = await getAuthedUserAndProject(id)
  if ('error' in result) return result.error

  const { error } = await result.admin
    .from('capture_links')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', linkId)
    .eq('project_id', id)

  if (error) {
    return NextResponse.json({ error: 'Could not revoke capture link.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
