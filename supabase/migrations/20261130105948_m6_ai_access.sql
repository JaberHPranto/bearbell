-- Hand-written migration (drizzle-kit generate --custom).
-- Who may touch ai_usage: the phone reads its own rows (cost against budget in Settings); only the
-- `ai` function, using the service role, writes them. There is deliberately no insert policy.
grant select on public.ai_usage to authenticated;
grant select, insert on public.ai_usage to service_role;
