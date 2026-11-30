-- Hand-written migration (drizzle-kit generate --custom).
-- 1. Wire the M1 tables into sync.
-- 2. Purge soft-deleted rows ("tombstones") after 90 days, once every device has seen them.

grant usage on type public.session_status, public.set_kind, public.set_source to authenticated;

select private.enable_sync('public.routines');
select private.enable_sync('public.routine_slots');
select private.enable_sync('public.slot_pool_items');
select private.enable_sync('public.sessions');
select private.enable_sync('public.session_exercises');
select private.enable_sync('public.sets');

-- Children before parents. Foreign keys cascade anyway; the order keeps the work predictable.
create or replace function private.purge_tombstones(retention interval default interval '90 days')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cutoff timestamptz := now() - retention;
begin
  delete from public.sets where deleted_at < cutoff;
  delete from public.session_exercises where deleted_at < cutoff;
  delete from public.sessions where deleted_at < cutoff;
  delete from public.slot_pool_items where deleted_at < cutoff;
  delete from public.routine_slots where deleted_at < cutoff;
  delete from public.routines where deleted_at < cutoff;
  delete from public.exercises where deleted_at < cutoff;
  delete from public.settings where deleted_at < cutoff;
end;
$$;

revoke all on function private.purge_tombstones(interval) from public, anon, authenticated;

-- Nightly at 03:17 UTC (09:17 in Dhaka). pg_cron exists on Supabase; skip quietly where it
-- doesn't (e.g. a bare Postgres used for migration tests).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('purge-tombstones', '17 3 * * *', 'select private.purge_tombstones()');
  end if;
end;
$$;
