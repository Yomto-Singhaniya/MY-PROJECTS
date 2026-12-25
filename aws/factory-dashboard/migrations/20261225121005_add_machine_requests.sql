-- Machine approval flow:
--   manager  → insert a request (add or remove) for their own factory only
--   owner    → update status to approved or rejected
--   manager/worker → select requests for their own factory
--   owner    → select all requests
--
-- One pending request per machine enforced by partial unique index.
-- On approval of a removal, the application archives the machine (sets archived_at).
-- Direct edits to machines are blocked (no update/insert/delete grant to authenticated).

create table public.machine_requests (
  id          bigint generated always as identity primary key,
  machine_id  text references public.machines(id),   -- null for add requests (machine doesn't exist yet)
  factory_id  text not null references public.factories(id),
  request_type text not null check (request_type in ('add', 'remove')),
  reason      text not null,
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_by text not null default auth.uid() references auth."user"(id),
  reviewed_by  text references auth."user"(id),
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz
);

create index machine_requests_factory_idx on public.machine_requests (factory_id);
create index machine_requests_machine_idx on public.machine_requests (machine_id);

-- One pending request per machine at a time (applies to remove requests where machine_id is set)
create unique index machine_requests_one_pending_per_machine
  on public.machine_requests (machine_id)
  where status = 'pending' and machine_id is not null;

alter table public.machine_requests enable row level security;

-- ── Helper: is the calling user a manager? ───────────────────────────────────
create function public.my_role_is_manager()
  returns boolean language sql stable security definer set search_path = ''
  as $$
    select role = 'manager' from public.profiles where id = (select auth.uid())
  $$;

grant execute on function public.my_role_is_manager() to authenticated;

-- ── SELECT ───────────────────────────────────────────────────────────────────
-- Owner sees all requests; worker/manager sees requests for their own factory only
create policy "machine_requests_select" on public.machine_requests for select
  to authenticated using (
    public.my_role() = 'owner'
    or factory_id = public.my_factory_id()
  );

-- ── INSERT ───────────────────────────────────────────────────────────────────
-- Only managers may insert, and only for their own factory
create policy "machine_requests_insert" on public.machine_requests for insert
  to authenticated with check (
    public.my_role_is_manager()
    and factory_id = public.my_factory_id()
    and requested_by = (select auth.uid())
    and status = 'pending'
  );

-- ── UPDATE ───────────────────────────────────────────────────────────────────
-- Only owners may update (to approve or reject); they may only change status and reviewed_* fields
create policy "machine_requests_update" on public.machine_requests for update
  to authenticated
  using  (public.my_role() = 'owner' and status = 'pending')
  with check (
    public.my_role() = 'owner'
    and status in ('approved', 'rejected')
    and reviewed_by = (select auth.uid())
    and reviewed_at is not null
  );

-- Workers and managers cannot approve or delete requests
-- (no delete policy → delete always blocked; no insert for owner/worker → blocked)

grant select, insert on public.machine_requests to authenticated;
grant update (status, reviewed_by, reviewed_at) on public.machine_requests to authenticated;

-- ── On approved removal: archive the machine ─────────────────────────────────
-- A trigger runs after an owner approves a removal request.
create function public.archive_machine_on_approval()
  returns trigger language plpgsql security definer set search_path = ''
  as $$
  begin
    if NEW.status = 'approved' and NEW.request_type = 'remove' and NEW.machine_id is not null then
      update public.machines set archived_at = now() where id = NEW.machine_id;
    end if;
    return NEW;
  end;
  $$;

create trigger trg_archive_machine_on_approval
  after update on public.machine_requests
  for each row execute function public.archive_machine_on_approval();
