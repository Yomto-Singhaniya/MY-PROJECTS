-- Bug fix: approved 'add' requests must insert a new machine in the same
-- transaction as the status change.  The existing trigger only handled 'remove'.
-- Replace the trigger function to handle both request types atomically.
--
-- An 'add' request carries the new machine's data in a JSON column we add here.
-- We also apply any already-approved add requests that did nothing.

-- 1. Add metadata column to machine_requests for 'add' payloads
alter table public.machine_requests
  add column if not exists machine_name text,
  add column if not exists machine_bay  text;

-- 2. Replace the trigger function to handle both add and remove atomically
create or replace function public.archive_machine_on_approval()
  returns trigger language plpgsql security definer set search_path = ''
  as $$
  declare
    new_id text;
  begin
    if NEW.status <> 'approved' or OLD.status = 'approved' then
      return NEW;
    end if;

    if NEW.request_type = 'remove' and NEW.machine_id is not null then
      -- Archive the machine
      update public.machines
        set archived_at = now()
        where id = NEW.machine_id;

    elsif NEW.request_type = 'add'
      and NEW.machine_name is not null
      and NEW.factory_id   is not null then
      -- Generate a stable id: 'req_<request_id>'
      new_id := 'req_' || NEW.id::text;
      insert into public.machines (id, factory_id, name, bay)
        values (
          new_id,
          NEW.factory_id,
          NEW.machine_name,
          coalesce(NEW.machine_bay, 'Bay TBD')
        )
        on conflict (id) do nothing;
      -- Back-link so callers can find the new machine
      NEW.machine_id := new_id;
    end if;

    return NEW;
  end;
  $$;

-- The trigger already exists from the previous migration; recreate it as BEFORE
-- so we can mutate NEW.machine_id before the row is written.
drop trigger if exists trg_archive_machine_on_approval on public.machine_requests;

create trigger trg_archive_machine_on_approval
  before update on public.machine_requests
  for each row execute function public.archive_machine_on_approval();

-- 3. Apply already-approved add requests that did nothing (machine_id still null).
--    Safe to run multiple times; on conflict do nothing prevents duplicates.
do $$
declare
  r record;
  new_id text;
begin
  for r in
    select id, factory_id, machine_name, machine_bay
    from public.machine_requests
    where request_type = 'add'
      and status = 'approved'
      and machine_id is null
      and machine_name is not null
  loop
    new_id := 'req_' || r.id::text;
    insert into public.machines (id, factory_id, name, bay)
      values (new_id, r.factory_id, r.machine_name, coalesce(r.machine_bay, 'Bay TBD'))
      on conflict (id) do nothing;
    update public.machine_requests set machine_id = new_id where id = r.id;
  end loop;
end;
$$;
