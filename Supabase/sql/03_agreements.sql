-- Office Buddy: service agreements (Appointly, Office Buddy or both)
create table if not exists public.ob_agreements (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid not null default auth.uid() references auth.users(id) on delete cascade,
  agreement_no        integer not null default 1,
  client_id           uuid not null references public.ob_clients(id) on delete cascade,
  products            text not null default 'appointly' check (products in ('appointly','officebuddy','both')),
  appointly_plan      text not null default 'solo' check (appointly_plan in ('solo','team','business')),
  officebuddy_plan    text not null default 'solo' check (officebuddy_plan in ('solo','team','business')),
  appointly_monthly   numeric(12,2) not null default 0,
  appointly_setup     numeric(12,2) not null default 0,
  officebuddy_monthly numeric(12,2) not null default 0,
  officebuddy_setup   numeric(12,2) not null default 0,
  start_date          date not null default current_date,
  term                text not null default 'monthly' check (term in ('monthly','12months')),
  trial_months        integer not null default 0,
  notice_days         integer not null default 30,
  special_terms       text not null default '',
  status              text not null default 'draft' check (status in ('draft','sent','signed','ended')),
  signed_date         date,
  sent_at             timestamptz,
  created_at          timestamptz not null default now()
);
create index if not exists ob_agreements_client_idx on public.ob_agreements(client_id);

alter table public.ob_agreements enable row level security;
drop policy if exists "ob admin rows" on public.ob_agreements;
create policy "ob admin rows" on public.ob_agreements for all
  using (public.ob_is_admin()) with check (public.ob_is_admin());
drop policy if exists "ob client own agreements" on public.ob_agreements;
create policy "ob client own agreements" on public.ob_agreements for select
  using (client_id in (select public.ob_my_client_ids()) and status <> 'draft');

-- send log can record agreements too
alter table public.ob_send_log drop constraint if exists ob_send_log_doc_type_check;
alter table public.ob_send_log add constraint ob_send_log_doc_type_check
  check (doc_type in ('invoice','statement','reminder','quote','agreement'));

select 'ob_agreements ready' as result, (select count(*) from public.ob_agreements) as rows;
