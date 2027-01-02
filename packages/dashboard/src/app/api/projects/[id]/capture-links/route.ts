import { randomBytes } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { getUserEntitlementsOnly } from '@/lib/billing'
import { readJsonBody } from '@/lib/api-request'
import { publicEnv } from '@/lib/public-env'

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(_request: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const result = await getAuthedUserAndProject(id)
  if ('error' in result) return result.error

  const { data, error } = await result.admin
    .from('capture_links')
    .select('id, token, label, default_type, max_uses, use_count, expires_at, revoked_at, created_at')
    .eq('project_id', id)
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) {
    return NextResponse.json({ links: [], migrationPending: true })
  }

  const origin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
  return NextResponse.json({
    links: (data || []).map((row) => ({
      ...row,
      url: `${origin}/report/${row.token}`,
    })),
    migrationPending: false,
  })
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const result = await getAuthedUserAndProject(id)
  if ('error' in result) return result.error

  if (result.project.plan_frozen_at) {
    return NextResponse.json(
      { error: 'This project is frozen on your current plan. Upgrade to Pro to unfreeze it.' },
      { status: 403 },
    )
  }

  const bodyResult = await readJsonBody<{
    label?: string
    defaultType?: string
    maxUses?: number | null
    expiresInDays?: number | null
  }>(request)
  if (!bodyResult.ok) return bodyResult.response

  const { entitlements } = await getUserEntitlementsOnly(result.user.id)
  if (entitlements.captureLinkLimit) {
    const nowIso = new Date().toISOString()
    const { count } = await result.admin
      .from('capture_links')
      .select('id', { count: 'exact', head: true })
      .eq('project_id', id)
      .is('revoked_at', null)
      .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
    if ((count || 0) >= entitlements.captureLinkLimit) {
      return NextResponse.json(
        {
          code: 'feature_not_in_plan',
          error: `Free plan includes ${entitlements.captureLinkLimit} active capture links per project. Upgrade to Pro for unlimited links.`,
        },
        { status: 403 },
      )
    }
  }

  const validTypes = new Set(['bug', 'idea', 'praise', 'question'])
  const defaultType = bodyResult.data.defaultType && validTypes.has(bodyResult.data.defaultType)
    ? bodyResult.data.defaultType
    : 'bug'
  const label = (bodyResult.data.label || 'Bug capture link').trim().slice(0, 80)
  const maxUses = typeof bodyResult.data.maxUses === 'number' && bodyResult.data.maxUses > 0
    ? Math.min(10_000, Math.round(bodyResult.data.maxUses))
    : null
  const expiresAt = typeof bodyResult.data.expiresInDays === 'number' && bodyResult.data.expiresInDays > 0
    ? new Date(Date.now() + Math.min(365, bodyResult.data.expiresInDays) * 86400 * 1000).toISOString()
    : null

  const token = `c_${randomBytes(12).toString('base64url')}`
  const { data, error } = await result.admin
    .from('capture_links')
    .insert({
      project_id: id,
      token,
      label,
      default_type: defaultType,
      max_uses: maxUses,
      expires_at: expiresAt,
      created_by: result.user.id,
    })
    .select('id, token, label, default_type, max_uses, use_count, expires_at, revoked_at, created_at')
    .single()

  if (error || !data) {
    return NextResponse.json({ error: 'Could not create capture link. Ensure migration 070 is applied.' }, { status: 500 })
  }

  return NextResponse.json(
    { link: { ...data, url: `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/report/${data.token}` } },
    { status: 201 },
  )
}
