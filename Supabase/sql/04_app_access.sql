-- App access switch: freeze / unfreeze client apps from Tidal Tech's Office Buddy
create table if not exists public.tt_licences (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid references public.ob_clients(id) on delete set null,
  app_name   text not null,
  app_url    text not null default '',
  app_key    text not null unique default replace(gen_random_uuid()::text, '-', ''),
  status     text not null default 'active' check (status in ('active','frozen')),
  reason     text not null default '',
  frozen_at  timestamptz,
  checked_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.tt_licences enable row level security;
drop policy if exists "tt admin licences" on public.tt_licences;
create policy "tt admin licences" on public.tt_licences for all
  using (public.ob_is_admin()) with check (public.ob_is_admin());

-- The only thing a client app can ask: "is my key active?" (no other data is exposed)
create or replace function public.tt_licence_status(p_key text)
returns json language plpgsql security definer set search_path = public as $$
declare r public.tt_licences;
begin
  select * into r from public.tt_licences where app_key = p_key;
  if not found then return json_build_object('status','unknown'); end if;
  update public.tt_licences set checked_at = now() where id = r.id and (checked_at is null or checked_at < now() - interval '10 minutes');
  return json_build_object('status', r.status, 'message', case when r.status = 'frozen' then nullif(r.reason,'') end);
end $$;
revoke all on function public.tt_licence_status(text) from public;
grant execute on function public.tt_licence_status(text) to anon, authenticated;

-- Carbon Media: link to the client (create the client if needed) and register the app
do $$
declare cid uuid;
begin
  select id into cid from public.ob_clients where name ilike '%carbon%' order by created_at limit 1;
  if cid is null then
    insert into public.ob_clients (owner_id, name, contact_person) values (public.ob_admin_id(), 'Carbon Media', 'Sonja') returning id into cid;
  end if;
  if not exists (select 1 from public.tt_licences where app_url ilike '%carbonmedia-office%') then
    insert into public.tt_licences (client_id, app_name, app_url) values (cid, 'Carbon Media – Office Buddy', 'https://carbonmedia-office.netlify.app');
  end if;
end $$;

select app_name, status, app_key from public.tt_licences;
