import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { assertFeatureAccess } from '@/lib/billing'
import {
  deleteProjectExtraSecret,
  getProjectExtraSecretStatus,
  saveProjectExtraSecret,
} from '@/lib/integration-secrets'
import { generateSsoSecret } from '@/lib/jwt-sso'
import { readJsonBody } from '@/lib/api-request'
import { publicEnv } from '@/lib/public-env'

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const [status, boardRes] = await Promise.all([
      getProjectExtraSecretStatus(result.admin, id, 'jwt_sso'),
      result.admin
        .from('public_board_settings')
        .select('slug, access_mode, allowed_email_domains')
        .eq('project_id', id)
        .maybeSingle(),
    ])

    const slug = boardRes.data?.slug || 'your-board-slug'
    return NextResponse.json({
      ...status,
      ssoUrl: `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/api/boards/${encodeURIComponent(slug)}/sso`,
      accessMode: boardRes.error ? 'public' : (boardRes.data?.access_mode || 'public'),
      allowedEmailDomains: boardRes.error ? [] : (boardRes.data?.allowed_email_domains || []),
    })
  } catch {
    return NextResponse.json({ error: 'Failed to load SSO secret status' }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const feature = await assertFeatureAccess(result.user.id, 'jwtSso')
    if (!feature.allowed) {
      return NextResponse.json({ code: feature.code, error: feature.message }, { status: 403 })
    }

    const bodyResult = await readJsonBody<{ secret?: string; generate?: boolean }>(request)
    if (!bodyResult.ok) return bodyResult.response

    const rawSecret = bodyResult.data.generate !== false && !bodyResult.data.secret
      ? generateSsoSecret()
      : (bodyResult.data.secret || '').trim()

    if (rawSecret.length < 16) {
      return NextResponse.json({ error: 'JWT signing secret must be at least 16 characters.' }, { status: 400 })
    }

    const saved = await saveProjectExtraSecret(result.admin, id, 'jwt_sso', rawSecret)
    return NextResponse.json({
      configured: true,
      lastFour: saved.lastFour,
      generatedSecret: bodyResult.data.secret ? undefined : rawSecret,
    })
  } catch {
    return NextResponse.json({ error: 'Failed to save JWT SSO signing secret' }, { status: 500 })
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    await deleteProjectExtraSecret(result.admin, id, 'jwt_sso')
    return NextResponse.json({ configured: false })
  } catch {
    return NextResponse.json({ error: 'Failed to remove JWT SSO secret' }, { status: 500 })
  }
}
