-- 068_security_and_billing_hardening.sql
-- Idempotent operator migration addressing security, RLS, quota, and key rotation findings.
-- Runtime app-layer guards are already active in packages/dashboard/src/.

-- 1. Explicit restrictive deny policies for service-only tables created in 067.
do $$
begin
  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'mcp_tool_logs') then
    alter table public.mcp_tool_logs enable row level security;
    drop policy if exists "service_only_explicit_deny" on public.mcp_tool_logs;
    create policy "service_only_explicit_deny"
      on public.mcp_tool_logs
      as restrictive
      for all
      to anon, authenticated
      using (false)
      with check (false);
  end if;

  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'end_users') then
    alter table public.end_users enable row level security;
    drop policy if exists "service_only_explicit_deny" on public.end_users;
    create policy "service_only_explicit_deny"
      on public.end_users
      as restrictive
      for all
      to anon, authenticated
      using (false)
      with check (false);
  end if;
end $$;

-- 2. Revoke direct PostgREST client writes on tables that must be mutated via server API routes/RPCs.
do $$
begin
  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'product_updates') then
    revoke insert, update, delete on public.product_updates from anon, authenticated;
  end if;

  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'product_update_settings') then
    revoke insert, update, delete on public.product_update_settings from anon, authenticated;
  end if;

  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'public_board_settings') then
    revoke insert, update, delete on public.public_board_settings from anon, authenticated;
  end if;
end $$;

-- 3. Tighten create_project_with_quota so expired cancel_at_period_end subscriptions
--    still marked 'active' are treated as Free, matching TypeScript resolvePlanTier.
create or replace function public.is_account_effectively_pro(p_owner_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select
      (a.complimentary_pro_until is not null and a.complimentary_pro_until > now())
      or (
        a.billing_status in ('active', 'trialing')
        and not (
          coalesce(a.cancel_at_period_end, false)
          and a.current_period_end is not null
          and a.current_period_end <= now()
        )
      )
      or (
        coalesce(a.cancel_at_period_end, false)
        and a.current_period_end is not null
        and a.current_period_end > now()
        and a.billing_status in ('active', 'trialing', 'cancelled')
      )
    from public.billing_accounts a
    where a.user_id = p_owner_user_id
    limit 1
  ), false);
$$;

revoke all on function public.is_account_effectively_pro(uuid) from public, anon, authenticated;
grant execute on function public.is_account_effectively_pro(uuid) to service_role;

-- 4. Upgrade rotate_project_api_key default insert to include full MCP scopes & preset.
--    Note: app routes /api/projects and /api/projects/[id]/rotate-key also explicitly set
--    full scopes immediately after calling this RPC for backwards compatibility.
create or replace function public.rotate_project_api_key(
  p_project_id uuid,
  p_key_hash text,
  p_key_last_four text,
  p_actor_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.project_api_keys
  set revoked_at = now()
  where project_id = p_project_id
    and revoked_at is null;

  insert into public.project_api_keys (
    project_id,
    name,
    key_hash,
    key_last_four,
    scopes,
    preset,
    created_by
  ) values (
    p_project_id,
    'Default key',
    p_key_hash,
    p_key_last_four,
    array[
      'project:read',
      'project:write',
      'setup:read',
      'feedback:read',
      'feedback:write',
      'signals:read',
      'signals:write',
      'board:read',
      'board:write',
      'updates:read',
      'updates:write',
      'analytics:read',
      'agent:specs'
    ]::text[],
    'full',
    p_actor_user_id
  );
end;
$$;

revoke all on function public.rotate_project_api_key(uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.rotate_project_api_key(uuid, text, text, uuid) to service_role;
