-- ═══════════════════════════════════════════════════════════════
-- Office Buddy inside Tidal Tech Solutions – Appointly
-- Run once in Supabase → SQL Editor (project gitptdhmojjoiednwglw). Safe to run again.
-- All tables start with ob_ so nothing clashes with Appointly's own tables.
-- Only the admin (melissa@tidaltech.co.za) can create or change Office Buddy data.
-- Clients can only READ their own quotes, invoices and payments.
-- ═══════════════════════════════════════════════════════════════
create extension if not exists "pgcrypto";

-- Who is the admin?
create or replace function public.ob_admin_email() returns text language sql immutable as $$ select 'melissa@tidaltech.co.za'::text $$;
create or replace function public.ob_is_admin() returns boolean language sql stable as $$
  select lower(coalesce(auth.jwt()->>'email','')) = public.ob_admin_email() $$;
create or replace function public.ob_admin_id() returns uuid language sql stable security definer set search_path = public, auth as $$
  select id from auth.users where lower(email) = public.ob_admin_email() limit 1 $$;

-- ---------- Business details for documents (one row: Tidal Tech) ----------
create table if not exists ob_business (
  id            uuid primary key references auth.users(id) on delete cascade,
  business_name text not null default '',
  owner_name    text default '',
  phone         text default '',
  email         text default '',
  company_reg   text default '',
  plumber_reg   text default '',
  logo_path     text,                       -- path in the 'logos' storage bucket
  vat_enabled   boolean not null default false,
  vat_rate      numeric(5,2) not null default 15.00,
  vat_number    text default '',
  bank_name     text default '',
  account_name  text default '',
  account_no    text default '',
  branch_code   text default '',
  invoice_prefix text default '',
  next_invoice_no integer not null default 1,
  next_job_no   integer not null default 1,
  next_quote_no integer not null default 1,
  quote_terms   text default '',
  terms         text default '',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);


alter table public.ob_business add column if not exists currency text not null default 'ZAR';

-- ---------- Clients (CRM) ----------
create table if not exists ob_clients (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null,
  contact_person text default '',
  phone      text default '',              -- WhatsApp number
  email      text default '',
  address    text default '',
  notes      text default '',
  created_at timestamptz not null default now()
);
create index if not exists clients_owner_idx on ob_clients(owner_id);

-- ---------- Job cards ----------
create table if not exists ob_job_cards (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  job_no      integer not null,
  client_id   uuid not null references ob_clients(id) on delete restrict,
  job_date    date not null default current_date,
  site        text default '',
  status      text not null default 'open' check (status in ('open','in_progress','completed','invoiced')),
  description text default '',
  work_notes  text default '',             -- "explain what was done"
  invoice_id  uuid,                         -- set when invoiced (FK added below)
  created_at  timestamptz not null default now(),
  unique (owner_id, job_no)
);
create index if not exists job_cards_owner_idx on ob_job_cards(owner_id);

-- ---------- Invoices ----------
create table if not exists ob_invoices (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  invoice_no   integer not null,
  client_id    uuid not null references ob_clients(id) on delete restrict,
  job_card_id  uuid references ob_job_cards(id) on delete set null,
  invoice_date date not null default current_date,
  description  text default '',
  notes        text default '',
  vat_enabled  boolean not null default false,  -- copied from profile when created, can be changed per invoice
  vat_rate     numeric(5,2) not null default 15.00,
  sent_at      timestamptz,
  pdf_path     text,                             -- last generated PDF in 'documents' bucket
  created_at   timestamptz not null default now(),
  unique (owner_id, invoice_no)
);
create index if not exists invoices_owner_idx on ob_invoices(owner_id);

-- ob_job_cards.invoice_id is a plain reference (no FK) so the app can save job and invoice in any order

-- ---------- Line items (shared by job cards and ob_invoices) ----------
create table if not exists ob_line_items (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  job_card_id uuid references ob_job_cards(id) on delete cascade,
  invoice_id  uuid references ob_invoices(id) on delete cascade,
  kind        text not null check (kind in ('material','labour','sundry')),
  description text not null default '',
  qty         numeric(10,2) not null default 1,
  unit_price  numeric(12,2) not null default 0,
  amount      numeric(12,2) generated always as (round(qty * unit_price, 2)) stored,
  sort_order  integer not null default 0,
  price_item_id uuid,
  quote_id    uuid  -- FK added after ob_quotes table
);
create index if not exists line_items_invoice_idx on ob_line_items(invoice_id);
create index if not exists line_items_job_idx on ob_line_items(job_card_id);
create index if not exists line_items_owner_idx on ob_line_items(owner_id);

-- ---------- Price list (preset labour rates and materials) ----------
create table if not exists ob_price_items (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('material','labour','sundry')),
  description text not null,
  unit        text not null default 'each',      -- each, hr, m, bag, day, kg, l
  unit_price  numeric(12,2) not null default 0,
  is_default_labour boolean not null default false, -- pre-filled on new job cards
  active      boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists price_items_owner_idx on ob_price_items(owner_id, kind);

-- ---------- Payments ----------
create table if not exists ob_payments (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  invoice_id   uuid not null references ob_invoices(id) on delete cascade,
  payment_date date not null default current_date,
  amount       numeric(12,2) not null check (amount > 0),
  method       text not null default 'EFT' check (method in ('EFT','Cash','Card')),
  reference    text default '',
  created_at   timestamptz not null default now()
);
create index if not exists payments_invoice_idx on ob_payments(invoice_id);
create index if not exists payments_owner_idx on ob_payments(owner_id);

-- ---------- Send log (WhatsApp / email) ----------
create table if not exists ob_send_log (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  doc_type   text not null check (doc_type in ('invoice','statement','reminder','quote')),
  quote_id   uuid,
  invoice_id uuid references ob_invoices(id) on delete set null,
  client_id  uuid references ob_clients(id) on delete set null,
  channel    text not null check (channel in ('whatsapp','email')),
  sent_to    text not null,
  sent_at    timestamptz not null default now()
);
create index if not exists send_log_owner_idx on ob_send_log(owner_id);



-- ---------- Quotes ----------
create table if not exists ob_quotes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  quote_no integer not null,
  client_id uuid not null references ob_clients(id) on delete restrict,
  quote_date date not null default current_date,
  valid_until date,
  status text not null default 'draft' check (status in ('draft','sent','accepted','declined')),
  description text default '', notes text default '',
  vat_enabled boolean not null default false, vat_rate numeric(5,2) not null default 15.00,
  job_card_id uuid, invoice_id uuid, sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (owner_id, quote_no)
);
create index if not exists quotes_owner_idx on ob_quotes(owner_id);
alter table ob_line_items drop constraint if exists ob_line_items_quote_fk;
alter table ob_line_items add constraint ob_line_items_quote_fk foreign key (quote_id) references ob_quotes(id) on delete cascade;
alter table ob_line_items drop constraint if exists ob_line_items_one_parent;
alter table ob_line_items add constraint ob_line_items_one_parent check (num_nonnulls(job_card_id, invoice_id, quote_id) = 1);
create index if not exists line_items_quote_idx on ob_line_items(quote_id);
alter table ob_send_log drop constraint if exists ob_send_log_quote_fk;
alter table ob_send_log add constraint ob_send_log_quote_fk foreign key (quote_id) references ob_quotes(id) on delete set null;


-- Link an Office Buddy client to an Appointly account
alter table public.ob_clients add column if not exists vat_no text not null default '', add column if not exists reg_no text not null default '';
alter table public.ob_clients add column if not exists customer_code text not null default '';
alter table public.ob_clients add column if not exists appointly_user_id uuid references auth.users(id) on delete set null;
create unique index if not exists ob_clients_appointly_uq on public.ob_clients(owner_id, appointly_user_id) where appointly_user_id is not null;
create index if not exists ob_clients_email_idx on public.ob_clients(lower(email));

-- ---------- Security ----------
alter table ob_business    enable row level security;
alter table ob_clients     enable row level security;
alter table ob_job_cards   enable row level security;
alter table ob_invoices    enable row level security;
alter table ob_line_items  enable row level security;
alter table ob_payments    enable row level security;
alter table ob_send_log    enable row level security;
alter table ob_price_items enable row level security;
alter table ob_quotes      enable row level security;

-- Admin: full access to their own rows
drop policy if exists "ob admin business" on ob_business;
create policy "ob admin business" on ob_business for all to authenticated
  using (id = (select auth.uid()) and public.ob_is_admin()) with check (id = (select auth.uid()) and public.ob_is_admin());
do $$
declare t text;
begin
  foreach t in array array['ob_clients','ob_job_cards','ob_invoices','ob_line_items','ob_payments','ob_send_log','ob_price_items','ob_quotes'] loop
    execute format('drop policy if exists "ob admin rows" on %I', t);
    execute format('create policy "ob admin rows" on %I for all to authenticated using (owner_id = (select auth.uid()) and public.ob_is_admin()) with check (owner_id = (select auth.uid()) and public.ob_is_admin())', t);
  end loop;
end $$;

-- Clients: read-only access to their own documents
create or replace function public.ob_my_client_ids() returns setof uuid language sql stable security definer set search_path = public as $$
  select id from ob_clients where appointly_user_id = auth.uid() $$;
create or replace function public.ob_my_invoice_ids() returns setof uuid language sql stable security definer set search_path = public as $$
  select id from ob_invoices where client_id in (select public.ob_my_client_ids()) $$;
create or replace function public.ob_my_quote_ids() returns setof uuid language sql stable security definer set search_path = public as $$
  select id from ob_quotes where client_id in (select public.ob_my_client_ids()) and (status <> 'draft' or sent_at is not null) $$;

drop policy if exists "ob client reads business" on ob_business;
create policy "ob client reads business" on ob_business for select to authenticated using (id = public.ob_admin_id());
drop policy if exists "ob client own record" on ob_clients;
create policy "ob client own record" on ob_clients for select to authenticated using (appointly_user_id = (select auth.uid()));
drop policy if exists "ob client own invoices" on ob_invoices;
create policy "ob client own invoices" on ob_invoices for select to authenticated using (id in (select public.ob_my_invoice_ids()));
drop policy if exists "ob client own quotes" on ob_quotes;
create policy "ob client own quotes" on ob_quotes for select to authenticated using (id in (select public.ob_my_quote_ids()));
drop policy if exists "ob client own lines" on ob_line_items;
create policy "ob client own lines" on ob_line_items for select to authenticated
  using (invoice_id in (select public.ob_my_invoice_ids()) or quote_id in (select public.ob_my_quote_ids()));
drop policy if exists "ob client own payments" on ob_payments;
create policy "ob client own payments" on ob_payments for select to authenticated using (invoice_id in (select public.ob_my_invoice_ids()));

-- ---------- Storage (own bucket names, so Appointly's avatars are untouched) ----------
insert into storage.buckets (id, name, public) values ('ob-logos','ob-logos', false) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('ob-documents','ob-documents', false) on conflict do nothing;
drop policy if exists "ob admin files" on storage.objects;
create policy "ob admin files" on storage.objects for all to authenticated
  using (bucket_id in ('ob-logos','ob-documents') and public.ob_is_admin() and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('ob-logos','ob-documents') and public.ob_is_admin() and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- One client list: Appointly accounts → Office Buddy clients ----------
create or replace function public.ob_sync_client(p_user uuid, p_name text, p_email text, p_phone text, p_company text)
returns void language plpgsql security definer set search_path = public as $$
declare v_admin uuid := public.ob_admin_id(); v_id uuid;
begin
  if v_admin is null or p_user is null or p_user = v_admin then return; end if;
  if lower(coalesce(p_email,'')) = public.ob_admin_email() then return; end if;
  select id into v_id from ob_clients where owner_id = v_admin and appointly_user_id = p_user;
  if v_id is null and coalesce(p_email,'') <> '' then
    select id into v_id from ob_clients where owner_id = v_admin and appointly_user_id is null and lower(email) = lower(p_email) limit 1;
    if v_id is not null then update ob_clients set appointly_user_id = p_user where id = v_id; end if;
  end if;
  if v_id is null then
    insert into ob_clients (owner_id, appointly_user_id, name, contact_person, phone, email)
    values (v_admin, p_user, coalesce(nullif(p_company,''), nullif(p_name,''), p_email, 'New client'),
            case when coalesce(p_company,'') <> '' then coalesce(p_name,'') else '' end, coalesce(p_phone,''), coalesce(p_email,''));
  else
    -- fill gaps only; never overwrite details edited in Office Buddy
    update ob_clients set
      phone = case when coalesce(phone,'') = '' then coalesce(p_phone,'') else phone end,
      email = case when coalesce(email,'') = '' then coalesce(p_email,'') else email end,
      contact_person = case when coalesce(contact_person,'') = '' and coalesce(p_company,'') <> '' then coalesce(p_name,'') else contact_person end
    where id = v_id;
  end if;
end $$;

create or replace function public.ob_on_profile() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.ob_sync_client(new.id, new.full_name, new.email, new.phone, new.company);
  return new;
end $$;
drop trigger if exists ob_profile_sync on public.profiles;
create trigger ob_profile_sync after insert or update of full_name, email, phone, company on public.profiles
  for each row execute function public.ob_on_profile();

create or replace function public.ob_on_booking() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is not null then
    perform public.ob_sync_client(new.user_id, new.name, new.email, new.phone, new.company);
  end if;
  return new;
end $$;
drop trigger if exists ob_booking_sync on public.bookings;
create trigger ob_booking_sync after insert on public.bookings
  for each row execute function public.ob_on_booking();

-- Bring in everyone who already has an Appointly account
select public.ob_sync_client(p.id, p.full_name, p.email, p.phone, p.company) from public.profiles p;

-- Tidal Tech's details on quotes and invoices (banking details can be added in the app)
insert into ob_business (id, business_name, owner_name, phone, email, vat_enabled, quote_terms, terms)
select public.ob_admin_id(), 'Tidal Tech Solutions', 'Melissa Nell', '081 518 9577', 'melissa@tidaltech.co.za', false,
  'This quote is valid for 30 days. Work starts once the quote is accepted.',
  'Payment is due within 7 days of the invoice date. Please use your invoice number as the payment reference.'
where public.ob_admin_id() is not null
on conflict (id) do nothing;
