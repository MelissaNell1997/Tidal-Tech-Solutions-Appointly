-- ═══════════════════════════════════════════════════════════════
-- Tidal Tech Solutions – Appointly: Team (admin → Team)
-- Moves the people clients can book into the database so you can add, edit
-- and switch them off yourself. Same ids as before, so every booking stays linked.
-- Safe to run again.
-- ═══════════════════════════════════════════════════════════════
create table if not exists public.team_members (
  id         serial primary key,
  name       text not null,
  role       text not null default '',
  color      text not null default '#ffc233',
  email      text,
  active     boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.team_members enable row level security;
drop policy if exists "admin manages team" on public.team_members;
create policy "admin manages team" on public.team_members for all to authenticated
  using (public.ob_is_admin()) with check (public.ob_is_admin());

-- The booking page reads the team through this (no emails)
create or replace function public.get_team()
returns table (id int, name text, role text, color text, active boolean, sort_order int)
language sql stable security definer set search_path = public as $$
  select id, name, role, color, active, sort_order from public.team_members order by sort_order, id
$$;
grant execute on function public.get_team() to anon, authenticated;

-- Today's team, with the same ids the bookings already use
insert into public.team_members (id, name, role, color, sort_order) values
  (1, 'Development Team', 'Technical consultation', '#ffc233', 1),
  (2, 'Sales',            'Product demo',           '#8af59a', 2),
  (3, 'Support',          'Technical support',      '#22d3ee', 3),
  (4, 'Sonja Nell',       'Marketing',              '#ff8a1f', 4),
  (5, 'Melissa Nell',     'Sales & development',    '#ff5a3c', 5)
on conflict (id) do nothing;
select setval(pg_get_serial_sequence('public.team_members', 'id'), greatest((select max(id) from public.team_members), 1));

select id, name, role, active from public.team_members order by sort_order, id;
