-- =====================================================
-- 0003_single_admin_role.sql
-- Aerial Roof Measure — single role-based admin
--
-- Changes:
--   • is_admin() is now purely role-based — the hard-coded email
--     whitelist is removed.
--   • Exactly one admin: founder@aerialroofmeasure.com. Everyone else
--     is customer or employee. Employees are added from the admin portal.
--   • New signups are ALWAYS 'customer'. A role can no longer be
--     self-assigned through signup metadata; employees are elevated
--     explicitly by the admin API.
--
-- Run this in: Supabase Dashboard → SQL Editor → New Query → Paste → Run.
-- Safe to re-run — everything is idempotent.
--
-- ⚠️ Deploy coordination: the app code no longer grants admin by email,
-- so run this migration BEFORE (or together with) deploying, or the
-- founder will briefly have no admin access until their role flips.
-- =====================================================


-- =====================================================
-- 1. is_admin() — role-based only, no email whitelist.
-- =====================================================
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.is_active
  );
$$;

comment on function public.is_admin() is
  'True only if the caller is an active admin (profiles.role = admin). No email whitelist.';

-- is_staff() depends on is_admin(); recreate so it binds the new definition.
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select public.is_admin()
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'employee' and p.is_active
  );
$$;

comment on function public.is_staff() is
  'True if the caller is staff — an active employee or an admin.';


-- =====================================================
-- 2. Exactly one admin: the founder.
-- Promote the founder, and demote any other admin to customer.
-- =====================================================
update public.profiles
set role = 'admin'
where email = 'founder@aerialroofmeasure.com'
  and role <> 'admin';

update public.profiles
set role = 'customer'
where role = 'admin'
  and email <> 'founder@aerialroofmeasure.com';


-- =====================================================
-- 3. Harden signup — new auth users are always 'customer'.
-- The role is no longer read from signup metadata, so nobody can
-- self-assign employee/admin. The admin "create employee" API sets
-- role=employee explicitly (an upsert right after createUser), which
-- still works because it overrides this default.
-- =====================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  insert into public.profiles (id, email, full_name, company, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'company', ''),
    'customer'
  )
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;
