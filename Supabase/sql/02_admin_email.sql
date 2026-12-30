-- ═══════════════════════════════════════════════════════════════
-- Tidal Tech Solutions – Appointly: admin login moves to melissa@tidaltech.co.za
-- Keeps the same account (same password, same Google sign-in, same data).
-- Rewrites every security rule and database function that names the old email.
-- ═══════════════════════════════════════════════════════════════
do $$
declare
  old_e text := 'melissanell1234@gmail.com';
  new_e text := 'melissa@tidaltech.co.za';
  r record; fdef text; n_pol int := 0; n_fn int := 0;
begin
  -- 1. Security rules (policies) on Appointly's own tables
  for r in select * from pg_policies
           where schemaname in ('public','storage')
             and (coalesce(qual,'') ilike '%'||old_e||'%' or coalesce(with_check,'') ilike '%'||old_e||'%') loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
    execute format('create policy %I on %I.%I as %s for %s to %s %s %s',
      r.policyname, r.schemaname, r.tablename, r.permissive, r.cmd,
      array_to_string(r.roles, ','),
      case when r.qual is not null then 'using ('||replace(r.qual, old_e, new_e)||')' else '' end,
      case when r.with_check is not null then 'with check ('||replace(r.with_check, old_e, new_e)||')' else '' end);
    n_pol := n_pol + 1;
  end loop;

  -- 2. Database functions that mention the old email
  for r in select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
           where ns.nspname = 'public' and p.prosrc ilike '%'||old_e||'%' loop
    fdef := replace(pg_get_functiondef(r.oid), old_e, new_e);
    execute fdef;
    n_fn := n_fn + 1;
  end loop;

  -- 3. The login itself (same user id, so all bookings and data stay attached)
  if exists (select 1 from auth.users where lower(email) = new_e) then
    raise notice 'An account for % already exists, so the old login was left as it is.', new_e;
  else
    update auth.users set email = new_e, email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now()
      where lower(email) = old_e;
    update auth.identities set identity_data = jsonb_set(identity_data, '{email}', to_jsonb(new_e)), updated_at = now()
      where provider = 'email' and lower(identity_data->>'email') = old_e;
    update public.profiles set email = new_e where lower(email) = old_e;
  end if;

  raise notice 'Updated % security rules and % functions.', n_pol, n_fn;
end $$;

-- Check: should list the admin under the new email
select id, email, last_sign_in_at from auth.users where lower(email) in ('melissa@tidaltech.co.za','melissanell1234@gmail.com');
