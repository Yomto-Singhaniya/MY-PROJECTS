-- Persist overheat alerts in the database so all users in the same factory
-- (and the owner) see them in real time, not just the tab that created them.
--
-- Access rules:
--   insert  → manager or owner for their own factory (or any factory for owner)
--   select  → worker/manager sees own factory; owner sees all
--   update  → worker or manager in same factory (to mark checked)
--   delete  → nobody (alerts are permanent history)

create table public.alerts (
  id          bigint generated always as identity primary key,
  factory_id  text not null references public.factories(id),
  machine_id  text references public.machines(id),
  machine_name text not null,
  message     text not null,
  checked     boolean not null default false,
  checked_by_id   text references auth."user"(id),
  checked_by_name text,
  created_at  timestamptz not null default now()
);

create index alerts_factory_idx on public.alerts (factory_id);
create index alerts_created_idx on public.alerts (created_at desc);

alter table public.alerts enable row level security;

-- SELECT: worker/manager sees own factory; owner sees all
create policy "alerts_select" on public.alerts for select
  to authenticated using (
    public.my_role() = 'owner'
    or factory_id = public.my_factory_id()
  );

-- INSERT: manager or owner only; factory_id must match caller's factory (or any for owner)
create policy "alerts_insert" on public.alerts for insert
  to authenticated with check (
    public.my_role() in ('manager', 'owner')
    and (
      public.my_role() = 'owner'
      or factory_id = public.my_factory_id()
    )
  );

-- UPDATE: worker or manager in same factory can mark checked; owner can mark any
create policy "alerts_update" on public.alerts for update
  to authenticated
  using (
    public.my_role() = 'owner'
    or factory_id = public.my_factory_id()
  )
  with check (
    public.my_role() = 'owner'
    or factory_id = public.my_factory_id()
  );

grant select, insert on public.alerts to authenticated;
grant update (checked, checked_by_id, checked_by_name) on public.alerts to authenticated;
