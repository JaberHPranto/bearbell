-- Hand-written migration (drizzle-kit generate --custom).
-- Access for push tables, and the 15-minute job that calls the `push` Edge Function.

-- The phone manages its own subscription; the function (service role) reads everything it needs
-- to decide which reminders are due, and logs what it sent.
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, insert, update, delete on public.push_subscriptions to service_role;
grant select, insert on public.push_log to service_role;
grant select on public.settings, public.programs, public.program_weeks, public.sessions,
  public.food_logs, public.xp_events to service_role;

-- pg_net makes the HTTP call and pg_cron schedules it. Both ship with Supabase; the guards keep
-- this migration runnable on a plain Postgres.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
  end if;
end
$$;

-- Calls the function with a shared secret. The URL and the secret live in Vault (never in this
-- file): create them once with
--   select vault.create_secret('https://<project>.supabase.co/functions/v1/push', 'push_function_url');
--   select vault.create_secret('<same value as the CRON_SECRET function secret>', 'push_cron_secret');
create or replace function private.invoke_push()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  fn_url text;
  fn_secret text;
begin
  select decrypted_secret into fn_url from vault.decrypted_secrets where name = 'push_function_url';
  select decrypted_secret into fn_secret from vault.decrypted_secrets where name = 'push_cron_secret';
  if fn_url is null or fn_secret is null then
    raise notice 'push: set the vault secrets push_function_url and push_cron_secret';
    return;
  end if;
  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', fn_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
end;
$$;

revoke all on function private.invoke_push() from public, anon, authenticated;

-- Every 15 minutes, on the quarter hour, so a reminder time like 18:30 falls in exactly one run.
do $$
begin
  if to_regnamespace('cron') is not null then
    perform cron.schedule('bearbell-push', '*/15 * * * *', 'select private.invoke_push()');
  end if;
end
$$;
