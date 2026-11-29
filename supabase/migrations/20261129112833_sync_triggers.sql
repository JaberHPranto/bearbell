-- Hand-written migration (drizzle-kit generate --custom).
-- Sync plumbing shared by every synced table: last-write-wins by the phone's clock,
-- server-owned updated_at for the pull cursor, protected ownership columns, explicit grants.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.sync_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    -- Last-write-wins: an older edit (e.g. queued offline) never overwrites a newer one.
    -- Returning null skips the row silently, which is what an upsert from the outbox expects.
    if new.client_updated_at < old.client_updated_at then
      return null;
    end if;
    -- Ownership and creation time can't be changed by the client.
    new.id := old.id;
    new.user_id := old.user_id;
    new.created_at := old.created_at;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

-- Wires a table into sync: trigger + the only privileges the client gets.
-- No DELETE grant: rows are soft-deleted via deleted_at.
create or replace function private.enable_sync(target regclass)
returns void
language plpgsql
set search_path = ''
as $$
begin
  execute format(
    'create trigger sync_touch before insert or update on %s for each row execute function private.sync_touch()',
    target
  );
  execute format('revoke all on %s from anon, authenticated', target);
  execute format('grant select, insert, update on %s to authenticated', target);
end;
$$;

revoke all on function private.enable_sync(regclass) from public, anon, authenticated;

grant usage on type public.theme, public.muscle, public.equipment to authenticated;

select private.enable_sync('public.settings');
select private.enable_sync('public.exercises');
