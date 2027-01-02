import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'

type RouteParams = { params: Promise<{ id: string; keyId: string }> }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id, keyId } = await params
    if (!UUID_RE.test(keyId)) {
      return NextResponse.json({ error: 'Invalid API key ID' }, { status: 400 })
    }
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const { project, user, admin } = result
    const now = new Date().toISOString()
    const kind = request.nextUrl.searchParams.get('kind')

    if (kind === 'oauth') {
      const { data: revokedOAuth, error: oauthErr } = await admin
        .from('mcp_oauth_tokens')
        .update({ revoked_at: now })
        .eq('id', keyId)
        .eq('project_id', project.id)
        .is('revoked_at', null)
        .select('id, client_name')
        .maybeSingle()

      if (oauthErr) {
        return NextResponse.json({ error: 'Failed to revoke OAuth client token' }, { status: 500 })
      }
      if (!revokedOAuth) {
        return NextResponse.json({ error: 'OAuth client token not found or already revoked' }, { status: 404 })
      }
      return NextResponse.json({ revoked: true, id: revokedOAuth.id, kind: 'oauth' })
    }

    const { data: revoked, error } = await admin
      .from('project_api_keys')
      .update({ revoked_at: now })
      .eq('id', keyId)
      .eq('project_id', project.id)
      .is('revoked_at', null)
      .select('id, name, key_last_four')
      .maybeSingle()

    if (error) {
      return NextResponse.json({ error: 'Failed to revoke API key' }, { status: 500 })
    }
    if (!revoked) {
      // Fallback: check if caller passed an OAuth token UUID without ?kind=oauth
      const { data: revokedOAuth } = await admin
        .from('mcp_oauth_tokens')
        .update({ revoked_at: now })
        .eq('id', keyId)
        .eq('project_id', project.id)
        .is('revoked_at', null)
        .select('id')
        .maybeSingle()
      if (revokedOAuth) {
        return NextResponse.json({ revoked: true, id: revokedOAuth.id, kind: 'oauth' })
      }
      return NextResponse.json({ error: 'API key not found or already revoked' }, { status: 404 })
    }

    await admin.from('project_api_key_events').insert({
      project_id: project.id,
      api_key_id: revoked.id,
      actor_user_id: user.id,
      event_type: 'revoked',
      metadata: { name: revoked.name },
      created_at: now,
    })

    return NextResponse.json({ revoked: true, id: revoked.id, kind: 'api_key' })
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
