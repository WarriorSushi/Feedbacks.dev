-- 067_mcp_signals_and_telemetry.sql
-- Additive, backward-compatible migration for:
-- 1) Multi-key Scoped MCP Hub & MCP Tool Audit Logs
-- 2) Customer Identity & MRR tracking (end_users)
-- 3) AI Signal Clusters (feedback_signals)
-- 4) Widget Flight-Recorder Telemetry & Customer MRR columns on feedback

-- ============================================================================
-- 1. Upgrade project_api_keys for named, multi-key, scoped MCP & Chatbot hub
-- ============================================================================

alter table public.project_api_keys
  add column if not exists description text,
  add column if not exists preset text not null default 'custom',
  add column if not exists rate_limit_per_min integer not null default 60,
  add column if not exists request_count bigint not null default 0,
  add column if not exists created_by uuid references auth.users(id) on delete set null;

alter table public.project_api_keys
  drop constraint if exists project_api_keys_known_scopes;

alter table public.project_api_keys
  add constraint project_api_keys_known_scopes
  check (
    scopes <@ array[
      'feedback:read',
      'feedback:write',
      'project:read',
      'project:write',
      'setup:read',
      'signals:read',
      'signals:write',
      'board:read',
      'board:write',
      'updates:read',
      'updates:write',
      'analytics:read',
      'agent:specs'
    ]::text[]
  );

alter table public.project_api_keys
  drop constraint if exists project_api_keys_preset_check;

alter table public.project_api_keys
  add constraint project_api_keys_preset_check
  check (preset in ('full', 'chatbot', 'coding_agent', 'analytics', 'custom'));

alter table public.project_api_keys
  drop constraint if exists project_api_keys_rate_limit_check;

alter table public.project_api_keys
  add constraint project_api_keys_rate_limit_check
  check (rate_limit_per_min between 10 and 600);

-- MCP tool call audit logs (bounded, service-role managed)
create table if not exists public.mcp_tool_logs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  api_key_id uuid references public.project_api_keys(id) on delete set null,
  key_name text not null default 'API key',
  tool_name text not null,
  status text not null check (status in ('ok', 'error', 'denied')),
  duration_ms integer not null default 0,
  summary text,
  created_at timestamptz not null default now()
);

create index if not exists idx_mcp_tool_logs_project_created
  on public.mcp_tool_logs(project_id, created_at desc);

create index if not exists idx_mcp_tool_logs_key_created
  on public.mcp_tool_logs(api_key_id, created_at desc)
  where api_key_id is not null;

alter table public.mcp_tool_logs enable row level security;
revoke all on table public.mcp_tool_logs from public, anon, authenticated;
grant select, insert, update, delete on table public.mcp_tool_logs to service_role;

-- ============================================================================
-- 2. End-user identity & revenue context (MRR / Plan / Company)
-- ============================================================================

create table if not exists public.end_users (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  external_id text,
  email text,
  name text,
  company text,
  plan text,
  mrr_cents integer not null default 0 check (mrr_cents >= 0),
  traits jsonb not null default '{}'::jsonb,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create unique index if not exists idx_end_users_project_external
  on public.end_users(project_id, external_id)
  where external_id is not null;

create unique index if not exists idx_end_users_project_email
  on public.end_users(project_id, lower(email))
  where email is not null;

create index if not exists idx_end_users_project_mrr
  on public.end_users(project_id, mrr_cents desc);

alter table public.end_users enable row level security;
revoke all on table public.end_users from public, anon, authenticated;
grant select, insert, update, delete on table public.end_users to service_role;

-- ============================================================================
-- 3. AI Signal Clusters (Themes / Canonical Issues weighted by MRR & Votes)
-- ============================================================================

create table if not exists public.feedback_signals (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 160),
  summary text,
  category text not null default 'idea' check (category in ('bug', 'idea', 'praise', 'question')),
  status text not null default 'open' check (status in ('open', 'planned', 'in_progress', 'shipped', 'closed')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  feedback_count integer not null default 0,
  vote_count integer not null default 0,
  total_mrr_cents integer not null default 0,
  impact_score numeric(10, 2) not null default 0,
  keywords text[] not null default '{}'::text[],
  external_issue_provider text check (external_issue_provider in ('github', 'linear')),
  external_issue_id text,
  external_issue_url text,
  shipped_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_feedback_signals_project_impact
  on public.feedback_signals(project_id, impact_score desc, updated_at desc);

create index if not exists idx_feedback_signals_project_status
  on public.feedback_signals(project_id, status);

alter table public.feedback_signals enable row level security;

drop policy if exists "Project owners can view own signals" on public.feedback_signals;
create policy "Project owners can view own signals"
  on public.feedback_signals
  for select
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = feedback_signals.project_id
        and p.owner_user_id = (select auth.uid())
    )
  );

grant select on table public.feedback_signals to authenticated;
grant select, insert, update, delete on table public.feedback_signals to service_role;

-- ============================================================================
-- 4. Additive columns on feedback (telemetry, customer identity, signal link)
-- ============================================================================

alter table public.feedback
  add column if not exists end_user_id uuid references public.end_users(id) on delete set null,
  add column if not exists customer_mrr_cents integer not null default 0,
  add column if not exists customer_plan text,
  add column if not exists customer_company text,
  add column if not exists signal_id uuid references public.feedback_signals(id) on delete set null,
  add column if not exists telemetry jsonb;

create index if not exists idx_feedback_signal_id
  on public.feedback(signal_id)
  where signal_id is not null;

create index if not exists idx_feedback_end_user_id
  on public.feedback(end_user_id)
  where end_user_id is not null;

create index if not exists idx_feedback_project_mrr
  on public.feedback(project_id, customer_mrr_cents desc, created_at desc);
