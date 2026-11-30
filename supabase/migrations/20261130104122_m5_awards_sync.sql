-- Hand-written migration (drizzle-kit generate --custom).
-- Wire awards and session_stats into sync and into the nightly tombstone purge.

grant usage on type public.award_kind, public.medal_tier to authenticated;

select private.enable_sync('public.session_stats');
select private.enable_sync('public.awards');

-- Children before parents. session_stats cascades from sessions, so it goes first.
create or replace function private.purge_tombstones(retention interval default interval '90 days')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cutoff timestamptz := now() - retention;
begin
  delete from public.awards where deleted_at < cutoff;
  delete from public.xp_events where deleted_at < cutoff;
  delete from public.personal_records where deleted_at < cutoff;
  delete from public.daily_logs where deleted_at < cutoff;
  delete from public.food_logs where deleted_at < cutoff;
  delete from public.body_weights where deleted_at < cutoff;
  delete from public.measurements where deleted_at < cutoff;
  delete from public.progress_photos where deleted_at < cutoff;
  delete from public.session_stats where deleted_at < cutoff;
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
