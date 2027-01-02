import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createAdminSupabase, getOwnedProjects, getRequestUser } from '@/lib/supabase-server'
import {
  doesRedirectUriMatchRegistered,
  formatRedirectDestination,
  isAllowedOAuthRedirectUri,
} from '@/lib/mcp-oauth'
import { McpOAuthAuthorizeClient } from './authorize-client'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Authorize MCP Client',
  robots: { index: false, follow: false },
}

export default async function McpOAuthAuthorizePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const clientId = String(params.client_id || '').trim()
  const redirectUri = String(params.redirect_uri || '').trim()
  const state = String(params.state || '')
  const scope = String(params.scope || '')
  const responseType = String(params.response_type || '')
  const codeChallenge = String(params.code_challenge || '').trim()
  const codeChallengeMethod = String(params.code_challenge_method || '').trim()

  if (
    !clientId ||
    !redirectUri ||
    !codeChallenge ||
    responseType !== 'code' ||
    codeChallengeMethod !== 'S256' ||
    !isAllowedOAuthRedirectUri(redirectUri)
  ) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="max-w-md rounded-lg border border-border bg-card p-6 text-center shadow-[var(--shadow-card)]">
          <h1 className="text-lg font-semibold text-foreground">Invalid OAuth 2.1 request</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Required PKCE S256 parameters (`response_type=code` and `code_challenge_method=S256`) or a valid redirect URI were missing.
          </p>
        </div>
      </main>
    )
  }

  const admin = await createAdminSupabase()
  const { data: client } = await admin
    .from('mcp_oauth_clients')
    .select('client_id, client_name, redirect_uris')
    .eq('client_id', clientId)
    .maybeSingle()

  if (!client || !doesRedirectUriMatchRegistered(redirectUri, client.redirect_uris || [])) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="max-w-md rounded-lg border border-border bg-card p-6 text-center shadow-[var(--shadow-card)]">
          <h1 className="text-lg font-semibold text-foreground">Unregistered MCP client</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This OAuth client ID or callback URI does not match a registered dynamic client registration. Re-run your MCP client connect command.
          </p>
        </div>
      </main>
    )
  }

  const user = await getRequestUser()
  const returnQuery = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    ...(state ? { state } : {}),
    ...(scope ? { scope } : {}),
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    response_type: 'code',
  }).toString()
  const authorizeReturnPath = `/mcp-oauth/authorize?${returnQuery}`

  if (!user) {
    redirect(`/auth?redirect=${encodeURIComponent(authorizeReturnPath)}`)
  }

  const projects = await getOwnedProjects(user.id)

  return (
    <McpOAuthAuthorizeClient
      clientId={clientId}
      clientName={client.client_name || 'AI Coding Agent'}
      redirectUri={redirectUri}
      redirectDestination={formatRedirectDestination(redirectUri)}
      authorizeReturnPath={authorizeReturnPath}
      state={state}
      codeChallenge={codeChallenge}
      projects={projects
        .filter((p) => !p.plan_frozen_at)
        .map((p) => ({ id: p.id, name: p.name }))}
    />
  )
}
