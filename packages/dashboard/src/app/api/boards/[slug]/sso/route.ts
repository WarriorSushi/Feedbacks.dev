import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { getUserEntitlementsOnly } from '@/lib/billing'
import { loadProjectExtraSecret } from '@/lib/integration-secrets'
import {
  boardSsoCookieName,
  signBoardCookiePayload,
  verifyHs256Jwt,
} from '@/lib/jwt-sso'
import { getMarketingOrigin } from '@/lib/domain-routing'

type RouteParams = { params: Promise<{ slug: string }> }

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { slug } = await params
  const token = request.nextUrl.searchParams.get('token')?.trim()
  if (!token) {
    return NextResponse.json({ error: 'Missing token query parameter' }, { status: 400 })
  }

  const admin = await createAdminSupabase()
  const { data: board } = await admin
    .from('public_board_settings')
    .select('id, project_id, slug, enabled')
    .eq('slug', slug)
    .eq('enabled', true)
    .maybeSingle()

  if (!board) {
    return NextResponse.json({ error: 'Board not found' }, { status: 404 })
  }

  const { data: project } = await admin
    .from('projects')
    .select('id, owner_user_id, plan_frozen_at')
    .eq('id', board.project_id)
    .maybeSingle()

  if (!project || project.plan_frozen_at) {
    return NextResponse.json({ error: 'Board unavailable' }, { status: 404 })
  }

  const { entitlements } = await getUserEntitlementsOnly(project.owner_user_id)
  if (!entitlements.jwtSso) {
    return NextResponse.json({ error: 'JWT SSO requires a Pro plan.' }, { status: 403 })
  }

  const signingSecret = await loadProjectExtraSecret(admin, project.id, 'jwt_sso')
  if (!signingSecret) {
    return NextResponse.json({ error: 'JWT SSO is not configured for this board.' }, { status: 400 })
  }

  const verified = verifyHs256Jwt(token, signingSecret)
  if (!verified.ok) {
    return NextResponse.json({ error: verified.error }, { status: 401 })
  }

  const { identity } = verified

  // Upsert verified end_user record (gracefully skip new 070 columns if absent)
  if (identity.email || identity.externalId) {
    const baseUpsert = {
      project_id: project.id,
      external_id: identity.externalId || null,
      email: identity.email || null,
      name: identity.name || null,
      company: identity.company || null,
      plan: identity.plan || null,
      mrr_cents: identity.mrrCents,
      last_seen_at: new Date().toISOString(),
    }
    const { error } = await admin
      .from('end_users')
      .upsert(
        {
          ...baseUpsert,
          mrr_source: 'jwt',
          mrr_verified: true,
          mrr_synced_at: new Date().toISOString(),
        },
        identity.email ? { onConflict: 'project_id,email' } : { onConflict: 'project_id,external_id' },
      )
    if (error) {
      await admin
        .from('end_users')
        .upsert(
          baseUpsert,
          identity.email ? { onConflict: 'project_id,email' } : { onConflict: 'project_id,external_id' },
        )
    }
  }

  const cookieVal = signBoardCookiePayload(
    {
      slug: board.slug,
      projectId: project.id,
      email: identity.email,
      name: identity.name,
      company: identity.company,
      plan: identity.plan,
      mrrCents: identity.mrrCents,
      verified: true,
    },
    7 * 24 * 3600,
  )

  const targetOrigin = getMarketingOrigin()
  const redirectUrl = new URL(`/p/${encodeURIComponent(board.slug)}`, targetOrigin)
  const response = NextResponse.redirect(redirectUrl, 302)
  response.cookies.set(boardSsoCookieName(board.slug), cookieVal, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 24 * 3600,
  })
  return response
}
