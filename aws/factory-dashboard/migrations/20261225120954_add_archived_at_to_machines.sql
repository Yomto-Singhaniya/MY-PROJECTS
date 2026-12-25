-- Add archived_at to machines.
-- A non-null value means the machine has been removed (approved removal request).
-- Active machines: archived_at is null.
-- Archived machines: hidden from active lists but kept for history and alerts.

alter table public.machines add column archived_at timestamptz default null;

-- Drop and recreate machines_select policy to exclude archived machines for
-- workers and managers; owners see all (including archived) so they have history.
drop policy "machines_select" on public.machines;

create policy "machines_select" on public.machines for select
  to authenticated using (
    public.my_role() = 'owner'
    or (
      factory_id = public.my_factory_id()
      and archived_at is null
    )
  );
