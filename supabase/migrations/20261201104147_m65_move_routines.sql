-- Hand-written migration (drizzle-kit generate --custom).
-- M6.5: routines stop belonging to a program. Each program's week moves into program_days,
-- the add-on routine is marked is_addon, skips are keyed by weekday, and the hidden add-ons
-- program goes away. The next migration drops the old columns.
--
-- Rows changed here get client_updated_at = now(), so phones take the server's version on
-- their next pull (last write wins). New ids are random v4 UUIDs; the app's own are UUIDv7.

select private.enable_sync('public.program_days');

-- 1. Each program's week. If two live routines shared a day, the first in list order keeps it;
--    the other stays in the library, off the plan.
insert into public.program_days (id, user_id, created_at, client_updated_at, program_id, weekday, routine_id)
select distinct on (r.program_id, r.weekday)
  gen_random_uuid(), r.user_id, now(), now(), r.program_id, r.weekday, r.id
from public.routines r
join public.programs p on p.id = r.program_id
where r.deleted_at is null
  and r.weekday is not null
  and p.deleted_at is null
  and p.kind <> 'addons'
order by r.program_id, r.weekday, r.position, r.id;

-- 2. The add-on list keeps its routine, now marked as such.
update public.routines r
set is_addon = true, client_updated_at = now()
from public.programs p
where p.id = r.program_id and p.kind = 'addons' and r.deleted_at is null;

-- 3. Skips move from a routine to the day it was planned on; skips of unplanned routines go.
update public.week_actions a
set weekday = r.weekday, client_updated_at = now()
from public.routines r
where r.id = a.routine_id and r.weekday is not null;

update public.week_actions
set deleted_at = now(), client_updated_at = now()
where weekday is null and deleted_at is null;

-- Tombstones keep a day too, so the column can become required.
update public.week_actions a
set weekday = 1
where a.weekday is null;

-- 4. The hidden add-ons program isn't needed any more.
update public.programs
set deleted_at = now(), client_updated_at = now(), is_active = false
where kind = 'addons' and deleted_at is null;

-- 5. Nightly purge, with program_days before the routines and programs it points at.
create or replace function private.purge_tombstones(retention interval default interval '90 days')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cutoff timestamptz := now() - retention;
begin
  delete from public.weekly_recaps where deleted_at < cutoff;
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
  delete from public.program_days where deleted_at < cutoff;
  delete from public.routines where deleted_at < cutoff;
  delete from public.program_weeks where deleted_at < cutoff;
  delete from public.programs where deleted_at < cutoff;
  delete from public.exercise_setups where deleted_at < cutoff;
  delete from public.exercises where deleted_at < cutoff;
  delete from public.settings where deleted_at < cutoff;
end;
$$;

revoke all on function private.purge_tombstones(interval) from public, anon, authenticated;
