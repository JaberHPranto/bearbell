-- Hand-written migration (drizzle-kit generate --custom).
-- Wire the M2 tables into sync and into the nightly tombstone purge.

grant usage on type public.program_kind, public.week_action to authenticated;

select private.enable_sync('public.programs');
select private.enable_sync('public.program_weeks');
select private.enable_sync('public.week_actions');
select private.enable_sync('public.exercise_setups');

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
  delete from public.week_actions where deleted_at < cutoff;
  delete from public.routines where deleted_at < cutoff;
  delete from public.program_weeks where deleted_at < cutoff;
  delete from public.programs where deleted_at < cutoff;
  delete from public.exercise_setups where deleted_at < cutoff;
  delete from public.exercises where deleted_at < cutoff;
  delete from public.settings where deleted_at < cutoff;
end;
$$;

revoke all on function private.purge_tombstones(interval) from public, anon, authenticated;
