-- Initial schema: factories, profiles (users), machines, workers
-- Roles: worker | manager | owner
-- Access rules:
--   worker/manager  → read own factory's rows only
--   owner           → read all factories
--   nobody          → can change own role or factory_id
--   new sign-ups    → no rows in profiles yet, so they see nothing

-- ── factories ────────────────────────────────────────────────────────────────
create table public.factories (
  id          text primary key,          -- 'f1', 'f2'
  name        text not null,
  location    text not null
);

alter table public.factories enable row level security;

-- Everyone authenticated can read factories (needed to render the sidebar)
create policy "factories_select" on public.factories for select
  to authenticated using (true);

grant select on public.factories to authenticated;

-- ── profiles ─────────────────────────────────────────────────────────────────
-- One row per signed-in user; inserted by seed for demo accounts.
-- New sign-ups have no profile row, so every RLS check that joins profiles
-- finds nothing and returns empty.
create table public.profiles (
  id          text primary key,          -- auth.uid()
  email       text not null,
  name        text not null,
  role        text not null check (role in ('worker','manager','owner')),
  factory_id  text references public.factories(id)
);

alter table public.profiles enable row level security;

-- A user may read their own profile (needed to know their role / factory)
create policy "profiles_select_own" on public.profiles for select
  to authenticated using ((select auth.uid()) = id);

-- Nobody may insert their own profile (only seed / admin does this)
-- Nobody may update role or factory_id; they may update name only
-- (we simply deny all updates from the client; seed/admin uses db query)

grant select on public.profiles to authenticated;

-- ── machines ─────────────────────────────────────────────────────────────────
create table public.machines (
  id          text primary key,          -- 'm1' … 'm10'
  factory_id  text not null references public.factories(id),
  name        text not null,
  bay         text not null
);

alter table public.machines enable row level security;

-- Helper: return the calling user's factory_id from profiles (null if no profile)
create function public.my_factory_id()
  returns text language sql stable security definer set search_path = ''
  as $$
    select factory_id from public.profiles where id = (select auth.uid())
  $$;

create function public.my_role()
  returns text language sql stable security definer set search_path = ''
  as $$
    select role from public.profiles where id = (select auth.uid())
  $$;

grant execute on function public.my_factory_id() to authenticated;
grant execute on function public.my_role()       to authenticated;

-- owner reads all; worker/manager reads own factory only; no profile → nothing
create policy "machines_select" on public.machines for select
  to authenticated using (
    public.my_role() = 'owner'
    or factory_id = public.my_factory_id()
  );

grant select on public.machines to authenticated;

-- ── workers (attendance) ─────────────────────────────────────────────────────
create table public.workers (
  id          text primary key,          -- 'w1' … 'w10'
  factory_id  text not null references public.factories(id),
  name        text not null,
  shift       text not null,
  present     boolean not null default false
);

alter table public.workers enable row level security;

create policy "workers_select" on public.workers for select
  to authenticated using (
    public.my_role() = 'owner'
    or factory_id = public.my_factory_id()
  );

grant select on public.workers to authenticated;
