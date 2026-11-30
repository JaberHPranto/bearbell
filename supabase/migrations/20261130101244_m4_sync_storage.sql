-- Hand-written migration (drizzle-kit generate --custom).
-- Wire the M4 tables into sync and the nightly purge, and create the private photo bucket.

grant usage on type public.food_rating, public.protein_answer, public.measurement_kind, public.photo_pose
  to authenticated;

select private.enable_sync('public.daily_logs');
select private.enable_sync('public.food_logs');
select private.enable_sync('public.body_weights');
select private.enable_sync('public.measurements');
select private.enable_sync('public.progress_photos');

-- Private bucket for progress photos: JPEG only, 5 MB each, never public. Files live under
-- <user id>/, and each policy only lets a user touch their own folder. Photos are shown through
-- short-lived signed links.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress-photos', 'progress-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

create policy "progress photos: owner can read"
  on storage.objects for select to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "progress photos: owner can upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "progress photos: owner can replace"
  on storage.objects for update to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "progress photos: owner can delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Children before parents. Foreign keys cascade anyway; the order keeps the work predictable. Foreign keys cascade anyway; the order keeps the work predictable.
create or replace function private.purge_tombstones(retention interval default interval '90 days')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cutoff timestamptz := now() - retention;
begin
  delete from public.personal_records where deleted_at < cutoff;
  delete from public.daily_logs where deleted_at < cutoff;
  delete from public.food_logs where deleted_at < cutoff;
  delete from public.body_weights where deleted_at < cutoff;
  delete from public.measurements where deleted_at < cutoff;
  delete from public.progress_photos where deleted_at < cutoff;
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
