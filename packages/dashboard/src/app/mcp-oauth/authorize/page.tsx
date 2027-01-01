import { redirect } from 'next/navigation'
import { createAdminSupabase, getOwnedProjects, getRequestUser } from '@/lib/supabase-server'
import { isAllowedOAuthRedirectUri } from '@/lib/mcp-oauth'
import { McpOAuthAuthorizeClient } from './authorize-client'

export const dynamic = 'force-dynamic'

export default async function McpOAuthAuthorizePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const clientId = String(params.client_id || '')
  const redirectUri = String(params.redirect_uri || '')
  const state = String(params.state || '')
  const codeChallenge = String(params.code_challenge || '')
  const codeChallengeMethod = String(params.code_challenge_method || 'S256')

  if (!clientId || !redirectUri || !codeChallenge || codeChallengeMethod !== 'S256' || !isAllowedOAuthRedirectUri(redirectUri)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="max-w-md border border-border bg-card p-6 text-center">
          <h1 className="text-lg font-semibold text-foreground">Invalid OAuth request</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Required PKCE S256 parameters or a valid redirect URI were missing.
          </p>
        </div>
      </main>
    )
  }

  const user = await getRequestUser()
  if (!user) {
    const returnQuery = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      response_type: 'code',
    }).toString()
    redirect(`/auth?redirect=${encodeURIComponent(`/mcp-oauth/authorize?${returnQuery}`)}`)
  }

  const [projects, admin] = await Promise.all([
    getOwnedProjects(user.id),
    createAdminSupabase(),
  ])
  const { data: client } = await admin
    .from('mcp_oauth_clients')
    .select('client_name')
    .eq('client_id', clientId)
    .maybeSingle()

  return (
    <McpOAuthAuthorizeClient
      clientId={clientId}
      clientName={client?.client_name || 'AI Coding Agent'}
      redirectUri={redirectUri}
      state={state}
      codeChallenge={codeChallenge}
      projects={projects.map((p) => ({ id: p.id, name: p.name }))}
    />
  )
}
