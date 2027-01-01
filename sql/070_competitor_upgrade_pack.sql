-- 070_competitor_upgrade_pack.sql
-- Additive, idempotent migration for the Competitive Upgrade Pack (P0 + P1 + P2):
-- 1) Public Board Custom Domains & Private/Internal Access Modes
-- 2) Jira Cloud provider on feedback_signals.external_issue_provider
-- 3) Zero-Install Capture Links (public.capture_links)
-- 4) Remote MCP OAuth 2.1 (clients, PKCE codes, bearer tokens)
-- 5) Verified MRR Enrichment metadata columns on public.end_users

-- ============================================================================
-- 1. Public Board Custom Domains & Private / Internal Access Modes
-- ============================================================================

alter table public.public_board_settings
  add column if not exists custom_domain text,
  add column if not exists custom_domain_verified_at timestamptz,
  add column if not exists custom_domain_verification_token text,
  add column if not exists access_mode text not null default 'public',
  add column if not exists access_password_hash text,
  add column if not exists allowed_email_domains text[] not null default '{}'::text[];

alter table public.public_board_settings
  drop constraint if exists public_board_settings_access_mode_check;

alter table public.public_board_settings
  add constraint public_board_settings_access_mode_check
  check (access_mode in ('public', 'unlisted', 'password', 'domain_allowlist', 'jwt_only'));

create unique index if not exists idx_public_board_settings_custom_domain_unique
  on public.public_board_settings(lower(custom_domain))
  where custom_domain is not null;

-- ============================================================================
-- 2. Expand feedback_signals.external_issue_provider to support Jira Cloud
-- ============================================================================

alter table public.feedback_signals
  drop constraint if exists feedback_signals_external_issue_provider_check;

alter table public.feedback_signals
  add constraint feedback_signals_external_issue_provider_check
  check (external_issue_provider in ('github', 'linear', 'jira'));

-- ============================================================================
-- 3. Zero-Install Capture Links (Jam-style customer bug capture URLs)
-- ============================================================================

create table if not exists public.capture_links (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  token text not null unique,
  label text not null default 'Bug capture link',
  default_type text not null default 'bug' check (default_type in ('bug', 'idea', 'praise', 'question')),
  max_uses integer check (max_uses is null or max_uses > 0),
  use_count integer not null default 0 check (use_count >= 0),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_capture_links_project_created
  on public.capture_links(project_id, created_at desc);

create index if not exists idx_capture_links_token_active
  on public.capture_links(token)
  where revoked_at is null;

alter table public.capture_links enable row level security;

drop policy if exists "Project owners can view capture links" on public.capture_links;
create policy "Project owners can view capture links"
  on public.capture_links
  for select
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = capture_links.project_id
        and p.owner_user_id = (select auth.uid())
    )
  );

grant select on table public.capture_links to authenticated;
grant select, insert, update, delete on table public.capture_links to service_role;

-- ============================================================================
-- 4. Remote MCP OAuth 2.1 (RFC 7591 DCR + PKCE S256 + Bearer Access Tokens)
-- ============================================================================

create table if not exists public.mcp_oauth_clients (
  client_id text primary key,
  client_name text not null,
  redirect_uris text[] not null default '{}'::text[],
  created_at timestamptz not null default now()
);

alter table public.mcp_oauth_clients enable row level security;
revoke all on table public.mcp_oauth_clients from public, anon, authenticated;
grant select, insert, update, delete on table public.mcp_oauth_clients to service_role;

create table if not exists public.mcp_oauth_codes (
  code_hash text primary key,
  client_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  scopes text[] not null default '{}'::text[],
  redirect_uri text not null,
  code_challenge text not null,
  code_challenge_method text not null default 'S256' check (code_challenge_method = 'S256'),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_mcp_oauth_codes_expires
  on public.mcp_oauth_codes(expires_at);

alter table public.mcp_oauth_codes enable row level security;
revoke all on table public.mcp_oauth_codes from public, anon, authenticated;
grant select, insert, update, delete on table public.mcp_oauth_codes to service_role;

create table if not exists public.mcp_oauth_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  client_id text not null,
  client_name text not null default 'MCP Client',
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  scopes text[] not null default '{}'::text[],
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_mcp_oauth_tokens_project_active
  on public.mcp_oauth_tokens(project_id, created_at desc)
  where revoked_at is null;

alter table public.mcp_oauth_tokens enable row level security;
revoke all on table public.mcp_oauth_tokens from public, anon, authenticated;
grant select, insert, update, delete on table public.mcp_oauth_tokens to service_role;

-- ============================================================================
-- 5. Verified MRR Enrichment metadata columns on end_users
-- ============================================================================

alter table public.end_users
  add column if not exists mrr_source text not null default 'identify',
  add column if not exists mrr_verified boolean not null default false,
  add column if not exists mrr_synced_at timestamptz,
  add column if not exists external_customer_id text;

alter table public.end_users
  drop constraint if exists end_users_mrr_source_check;

alter table public.end_users
  add constraint end_users_mrr_source_check
  check (mrr_source in ('identify', 'jwt', 'stripe', 'dodo'));
