# Bearbell

A personal strength-training logger with Kuma the bear. Local-first PWA for one user on Android.

- **Product:** [docs/requirements.md](docs/requirements.md)
- **Architecture:** [docs/architecture.md](docs/architecture.md)
- **Progress:** [docs/ROADMAP.md](docs/ROADMAP.md)
- **Known concerns:** [docs/concerns.md](docs/concerns.md)
- **Setup guide:** [docs/setup.md](docs/setup.md)
- **Manual testing guide:** [docs/testing.md](docs/testing.md)

## Stack

Vite · React · TypeScript · TanStack Router · Tailwind v4 · Supabase (Auth, Postgres, Edge Functions) · Drizzle (schema + migrations) · zod · Biome · Vitest · pnpm

## Setup

Requires Node 22+, pnpm, and Docker (for the local Supabase stack).

```bash
pnpm install            # also installs the git hooks
pnpm db:start           # local Supabase; prints the API URL and anon key
cp .env.example .env.local   # fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
pnpm db:reset           # applies supabase/migrations
pnpm dev
```

Sign-ups are disabled. Create your user in local Studio (http://127.0.0.1:54323 › Authentication › Add user), then sign in with a code; local emails arrive in Mailpit (http://127.0.0.1:54324).

## Changing the database

```bash
# 1. edit db/schema/*.ts
pnpm db:generate --name <change>   # writes SQL into supabase/migrations
# 2. read the generated SQL
# 3. for triggers, cron jobs or grants: pnpm db:custom --name <change>
pnpm db:reset                      # apply locally
```

Every new synced table needs `...syncColumns`, `...ownerPolicies()` and a custom migration that calls `select private.enable_sync('public.<table>');`.

## Checks

`pnpm verify` runs typecheck, lint, tests, build and migration checks. The same steps run on `git push` (lefthook).

## Production

```bash
supabase link --project-ref <ref>
pnpm db:push
pnpm functions:deploy        # always --use-api: functions import from shared/
pnpm backup                  # pg_dump to backups/ (needs PROD_DATABASE_URL in .env)
```

The app is a static build (`pnpm build` → `dist/`) for Cloudflare Pages, with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set as build variables.
