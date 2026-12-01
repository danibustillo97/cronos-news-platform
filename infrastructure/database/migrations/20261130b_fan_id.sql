-- ============================================================================
-- 2026-11-30 (b) · NEXUS FAN ID + tratamiento de datos personales (Ley 1581 de 2012)
--
-- Run after 20261124d_security_lockdown.sql (+ addendum).
--
-- Tables (all server-only: RLS on, no client policies, no anon/authenticated
-- grants; the FastAPI backend reaches them with the service role after
-- validating the reader's Supabase session):
--   fan_profiles   one identity per Supabase Auth user (reader account).
--   data_consents  append-only proof of the prior, express and informed
--                  authorization (Ley 1581 art. 9; Decreto 1377/2013 art. 7–8):
--                  policy version, purposes accepted, when, from where.
--   data_requests  habeas data requests (consultas, reclamos, supresión,
--                  revocatoria) with their legal due date.
--
-- Account deletion (derecho de supresión) deletes the auth user; profiles and
-- consents cascade. Habeas data requests keep the email the requester wrote
-- (needed to answer) and lose the user link (set null).
--
-- No points/balances here: NXP lives in a separate ledger (Rewards phase).
-- ============================================================================

begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

create table if not exists public.fan_profiles (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  fan_code       text not null unique check (fan_code ~ '^NX-[0-9A-HJ-NP-Z]{6}$'),
  username       text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name   text check (display_name is null or char_length(display_name) between 2 and 40),
  avatar         text not null default 'balon' check (avatar ~ '^[a-z0-9_-]{2,24}$'),
  favorite_team  text check (favorite_team is null or char_length(favorite_team) between 2 and 60),
  status         text not null default 'active' check (status in ('active', 'suspended')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.data_consents (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  policy_version  text not null check (char_length(policy_version) between 4 and 20),
  -- 'cuenta' and 'fidelizacion' are required to have an account; the rest are optional.
  purposes        text[] not null check (purposes <@ array['cuenta', 'fidelizacion', 'comunicaciones', 'patrocinadores']::text[]),
  age_confirmed   boolean not null,
  ip_hash         text check (ip_hash is null or char_length(ip_hash) = 64),
  user_agent      text check (user_agent is null or char_length(user_agent) <= 200),
  created_at      timestamptz not null default now(),
  check (purposes @> array['cuenta', 'fidelizacion']::text[] and age_confirmed)
);

create table if not exists public.data_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users(id) on delete set null,
  email       text not null check (char_length(email) between 5 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  kind        text not null check (kind in ('consulta', 'reclamo', 'supresion', 'revocatoria', 'actualizacion')),
  message     text not null check (char_length(message) between 10 and 2000),
  status      text not null default 'recibida' check (status in ('recibida', 'en_tramite', 'resuelta')),
  due_at      date not null,
  response    text check (response is null or char_length(response) <= 4000),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists data_consents_user_idx on public.data_consents (user_id, created_at desc);
create index if not exists data_requests_status_idx on public.data_requests (status, due_at);
create index if not exists data_requests_email_idx on public.data_requests (lower(email), created_at desc);

alter table public.fan_profiles enable row level security;
alter table public.data_consents enable row level security;
alter table public.data_requests enable row level security;
revoke all on table public.fan_profiles, public.data_consents, public.data_requests from public, anon, authenticated;

-- Creates the profile and its first consent record in ONE transaction, with a
-- unique FAN code (retries on the rare collision). Returns the new fan_code,
-- or 'exists' / 'username_taken'.
create or replace function public.create_fan_profile(
  p_user uuid,
  p_username text,
  p_display_name text,
  p_avatar text,
  p_team text,
  p_policy_version text,
  p_purposes text[],
  p_age_confirmed boolean,
  p_ip_hash text,
  p_user_agent text
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_code text;
  v_alphabet constant text := '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ'; -- no I/O: unambiguous on a card
  v_try int := 0;
begin
  if exists (select 1 from public.fan_profiles where user_id = p_user) then
    return 'exists';
  end if;
  if exists (select 1 from public.fan_profiles where username = p_username) then
    return 'username_taken';
  end if;

  loop
    v_try := v_try + 1;
    v_code := 'NX-' || (
      select string_agg(substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1), '')
      from generate_series(1, 6)
    );
    begin
      insert into public.fan_profiles (user_id, fan_code, username, display_name, avatar, favorite_team)
      values (p_user, v_code, p_username, nullif(p_display_name, ''), p_avatar, nullif(p_team, ''));
      exit;
    exception when unique_violation then
      if exists (select 1 from public.fan_profiles where username = p_username) then
        return 'username_taken';
      end if;
      if exists (select 1 from public.fan_profiles where user_id = p_user) then
        return 'exists';
      end if;
      if v_try >= 8 then raise; end if; -- fan_code collision: try another code
    end;
  end loop;

  insert into public.data_consents (user_id, policy_version, purposes, age_confirmed, ip_hash, user_agent)
  values (p_user, p_policy_version, p_purposes, p_age_confirmed, p_ip_hash, left(p_user_agent, 200));

  return v_code;
end;
$function$;

revoke all on function public.create_fan_profile(uuid, text, text, text, text, text, text[], boolean, text, text)
  from public, anon, authenticated;
grant execute on function public.create_fan_profile(uuid, text, text, text, text, text, text[], boolean, text, text)
  to service_role;

notify pgrst, 'reload schema';

commit;
