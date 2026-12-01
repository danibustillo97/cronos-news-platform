-- ============================================================================
-- 2026-11-30 · Addendum to 20261124d_security_lockdown.sql
--
-- Run AFTER 20261124d_security_lockdown.sql, in the same session or later.
--
-- Audit 2026-11-30 (before applying the lockdown) found exactly one browser
-- read the lockdown would break: the admin NEXUS Studio reads
-- public.runtime_registrations (status + heartbeat of the local runtime) with
-- the signed-in admin's session, and subscribes to its Realtime changes
-- (frontend/src/studio/lab/ProductionContext.tsx). Every other browser read is
-- `news` (published only), taxonomy, ad banners, storage, the analytics RPCs or
-- the user's own football_broadcast_matches — all kept by the lockdown.
--
-- This grants admins (app_metadata.role, checked by cronos_private.is_admin)
-- read-only access to that one table. No rows are changed.
-- ============================================================================

begin;

set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $preflight$
begin
  if to_regclass('public.runtime_registrations') is null then
    raise exception 'addendum preflight: public.runtime_registrations is missing';
  end if;
  if to_regprocedure('cronos_private.is_admin()') is null then
    raise exception 'addendum preflight: run 20261124d_security_lockdown.sql first (cronos_private.is_admin missing)';
  end if;
end
$preflight$;

grant select on table public.runtime_registrations to authenticated;

drop policy if exists runtime_registrations_admin_read on public.runtime_registrations;
create policy runtime_registrations_admin_read
  on public.runtime_registrations
  for select to authenticated
  using ((select cronos_private.is_admin()));

notify pgrst, 'reload schema';

commit;
