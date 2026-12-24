-- seed.sql — demo data for local stack.
-- Run with: aws amplifygen3 local backend seed
-- Safe to re-run (on conflict do nothing).
-- Users must be created first with the commands in scripts/create-demo-users.sh
-- because auth.uid() is not available here and profiles.id must match a real user id.

-- ── factories ────────────────────────────────────────────────────────────────
insert into public.factories (id, name, location) values
  ('f1', 'Factory Alpha', 'Sector 7-G'),
  ('f2', 'Factory Beta',  'Sector 12-B')
on conflict do nothing;

-- ── machines ─────────────────────────────────────────────────────────────────
insert into public.machines (id, factory_id, name, bay) values
  ('m1',  'f1', 'CNC Lathe A1',       'Bay 1'),
  ('m2',  'f1', 'Welding Robot A2',   'Bay 2'),
  ('m3',  'f1', 'Hydraulic Press A3', 'Bay 3'),
  ('m4',  'f1', 'Conveyor Belt A4',   'Bay 4'),
  ('m5',  'f1', 'Paint Sprayer A5',   'Bay 5'),
  ('m6',  'f2', 'CNC Lathe B1',       'Bay 1'),
  ('m7',  'f2', 'Welding Robot B2',   'Bay 2'),
  ('m8',  'f2', 'Hydraulic Press B3', 'Bay 3'),
  ('m9',  'f2', 'Conveyor Belt B4',   'Bay 4'),
  ('m10', 'f2', 'Paint Sprayer B5',   'Bay 5')
on conflict do nothing;

-- ── workers (attendance) ─────────────────────────────────────────────────────
insert into public.workers (id, factory_id, name, shift, present) values
  ('w1',  'f1', 'Raj Sharma',    'Morning', true),
  ('w2',  'f1', 'Meena Das',     'Morning', true),
  ('w3',  'f1', 'Carlos Vega',   'Evening', false),
  ('w4',  'f1', 'Aisha Bello',   'Evening', true),
  ('w5',  'f1', 'Jin Park',      'Night',   true),
  ('w6',  'f2', 'Tom Okafor',    'Morning', true),
  ('w7',  'f2', 'Sara Müller',   'Morning', true),
  ('w8',  'f2', 'David Kim',     'Evening', false),
  ('w9',  'f2', 'Fatima Al-H',   'Evening', true),
  ('w10', 'f2', 'Lucas Martins', 'Night',   false)
on conflict do nothing;

-- ── profiles — inserted after user ids are known (see scripts/create-demo-users.sh) ──
-- This block is a no-op if users haven't been created yet; run seed again after they are.
insert into public.profiles (id, email, name, role, factory_id)
select u.id, u.email, u.name, v.role, v.factory_id
from auth."user" u
join (values
  ('raj@alpha.com',    'Raj Sharma',  'worker',  'f1'),
  ('priya@alpha.com',  'Priya Nair',  'manager', 'f1'),
  ('tom@beta.com',     'Tom Okafor',  'worker',  'f2'),
  ('linda@beta.com',   'Linda Cruz',  'manager', 'f2'),
  ('owner@corp.com',   'Sam Patel',   'owner',   null)
) as v(email, name, role, factory_id) on u.email = v.email
on conflict do nothing;
