-- =====================================================
-- 0004_report_versions.sql
-- Aerial Roof Measure — generated measurement reports
--
-- Adds versioned, generated reports on top of 0002/0003:
--   • report_versions table (one row per saved version of an order's report)
--   • stores the parsed ReportData (incl. geometry) as JSONB so the report
--     renders without re-parsing, plus storage paths for the source dab/xml
--     and the labelled property photos (files live in the `reports` bucket)
--   • RLS: staff full access; customers read only the CURRENT version of their
--     own order, and only within the 30-day retention window after delivery
--
-- The existing `order_files` table is unchanged (its kind CHECK can't hold
-- dab/xml/photos), so generated-report inputs get their own table here.
--
-- Run in: Supabase Dashboard → SQL Editor → New Query → Paste → Run.
-- Safe to re-run — everything is idempotent.
-- =====================================================

create table if not exists public.report_versions (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders(id) on delete cascade,
  version      integer not null,
  is_current   boolean not null default true,
  -- Full ReportData (meta, structures, pitches, wastePcts, geometry) minus
  -- photo URLs — those are resolved from photo_paths at view time.
  report_data  jsonb not null,
  -- Archival copy of the uploaded AppliCad export.
  source_path  text,
  source_name  text,
  -- { "aerial": "orders/<id>/report/v2/aerial.jpg", "north": "...", ... }
  photo_paths  jsonb not null default '{}'::jsonb,
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);

create index if not exists report_versions_order_idx on public.report_versions(order_id);

-- At most one current version per order.
create unique index if not exists report_versions_current_idx
  on public.report_versions(order_id) where is_current;

-- =====================================================
-- Row Level Security
-- Privileged writes go through service-role API routes; these policies are
-- read-focused defense-in-depth.
-- =====================================================
alter table public.report_versions enable row level security;

drop policy if exists "Staff read all report versions" on public.report_versions;
create policy "Staff read all report versions"
  on public.report_versions for select
  using (public.is_staff());

-- Customers: only the current version of their own order, within 30 days of delivery.
drop policy if exists "Customers read own current report" on public.report_versions;
create policy "Customers read own current report"
  on public.report_versions for select
  using (
    is_current
    and exists (
      select 1 from public.orders o
      where o.id = report_versions.order_id
        and o.user_id = auth.uid()
        and o.completed_at is not null
        and o.completed_at > (now() - interval '30 days')
    )
  );

drop policy if exists "Staff write report versions" on public.report_versions;
create policy "Staff write report versions"
  on public.report_versions for all
  using (public.is_staff())
  with check (public.is_staff());
