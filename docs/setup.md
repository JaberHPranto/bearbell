# Setup guide

How to get Bearbell running on a computer, check the code, change the database and deploy. Product and design decisions live in [requirements](./requirements.md) and [architecture](./architecture.md); how to test the app by hand is in [testing](./testing.md); the full production walkthrough is in [production](./production.md).

## 1. What you need

- Node 22+ and pnpm
- Docker (the local Supabase stack runs in containers)
- The Supabase CLI (`supabase`), available through pnpm or installed on its own
- Chrome on Android (the S24) for the real-device checks

## 2. First run

```bash
git clone https://github.com/JaberHPranto/bearbell.git
cd bearbell
pnpm install                 # also installs the git hooks (lefthook)
pnpm db:start                # local Supabase; prints the API URL and anon key
cp .env.example .env.local   # fill VITE_SUPABASE_ANON_KEY (and check VITE_SUPABASE_URL)
pnpm db:reset                # applies everything in supabase/migrations
pnpm dev                     # http://localhost:5173
```

Sign-ups are disabled, so create your user once:

1. Open local Studio at http://127.0.0.1:54323 › Authentication › Add user.
2. Open the app and ask for a sign-in code. Local emails arrive in Mailpit at http://127.0.0.1:54324.

On the first sign-in the app seeds the exercise library, your 5-day split and the hidden add-ons program, after the first successful sync.

### Environment variables

| Variable                                      | Where                                        | Notes                                            |
| --------------------------------------------- | -------------------------------------------- | ------------------------------------------------ |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | `.env.local`, and Cloudflare build variables | Public by design                                 |
| `VITE_VAPID_PUBLIC_KEY`                       | same                                         | Public half of the push key; empty disables push |
| `DATABASE_URL`, `PROD_DATABASE_URL`           | `.env` / `.env.local`, scripts only          | `drizzle-kit check` and `pnpm backup`            |

Never commit `.env*` (except `.env.example`) and never give a secret a `VITE_` prefix. Secrets for Edge Functions are set with `supabase secrets set`, never in the app.

## 3. Code map

```
db/schema/        Drizzle tables: the single source of truth for the database
supabase/         migrations (generated + custom SQL), config.jsonc, Edge Functions (ai, push, hello)
shared/           code used by the phone AND the Edge Functions (Deno): only zod + relative `.ts` imports
src/domain/       pure TypeScript rules (no React, Dexie, Supabase): time, week, records, xp, swap, recap...
src/data/         the only code that talks to Supabase or IndexedDB: Dexie db, sync engine, hooks, ai client
src/features/     screens, one folder per area (today, workout, plan, progress, profile...)
src/ui/           shared components (Base UI + Tailwind)
src/routes/       TanStack Router file routes
src/styles/       design tokens (app.css)
scripts/          backup and migration checks
```

Layer rules (Biome enforces the domain and `shared/` ones): `src/domain` may import only `shared/`; features never touch Dexie or Supabase directly, they go through `src/data`. See [architecture](./architecture.md) for the full picture.

## 4. Everyday commands

| Command                                                                            | What it does                                                                                          |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `pnpm dev`                                                                         | Vite dev server                                                                                       |
| `pnpm verify`                                                                      | typecheck, lint, tests, build, migration checks: must pass before pushing (the pre-push hook runs it) |
| `pnpm typecheck` · `pnpm lint` · `pnpm lint:fix` · `pnpm test` · `pnpm test:watch` | the pieces of verify                                                                                  |
| `pnpm build` · `pnpm preview`                                                      | production build and a local server for it (use this to test the installed-PWA behaviour)             |
| `pnpm db:start` · `pnpm db:stop` · `pnpm db:reset`                                 | local Supabase                                                                                        |
| `pnpm functions:serve`                                                             | run Edge Functions locally                                                                            |
| `pnpm backup`                                                                      | `pg_dump` of production to `backups/`                                                                 |

Tests are Vitest for domain rules and sync logic only; there are no component or end-to-end tests. UI is checked by hand with [testing](./testing.md).

## 5. Changing the database

1. Edit `db/schema/*.ts`.
2. `pnpm db:generate --name <change>` writes SQL into `supabase/migrations`. Read it. Never edit a generated migration or change the schema in the Supabase dashboard.
3. For triggers, cron jobs or grants: `pnpm db:custom --name <change>` and write the SQL there.
4. `pnpm db:reset` to apply locally, then `pnpm db:check`.

A new synced table needs `...syncColumns`, `...ownerPolicies()` and a custom migration calling `select private.enable_sync('public.<table>');`. Deletes are soft (`deleted_at`). Add the table to `src/data/sync/tables.ts` and bump the Dexie version in `src/data/db.ts`. New app types come from `z.infer` of the drizzle-zod schemas in `src/data/schemas.ts`.

## 6. Production set-up (one time)

### 6.1 Supabase and the app

1. Create the Supabase project and the single user (Authentication › Add user). Keep sign-ups off.
   Sign-in uses a 6-digit code, not a link. In the dashboard, open Authentication › Email Templates › **Magic Link**, set the subject to "Your Bearbell code" and the body to the contents of `supabase/templates/magic_link.html` (it must contain `{{ .Token }}`). Without this the email contains only a link. Local Supabase picks the template up from `config.jsonc` after `pnpm db:stop && pnpm db:start`. Also add a custom SMTP sender (Authentication › SMTP) if the built-in mailer's rate limit gets in the way.
2. `supabase link --project-ref <ref>`, then `pnpm db:push`. Always push database changes **before** deploying a new app build (M6.5 moved routines into a library; an app ahead of its database can't sync).
3. `pnpm functions:deploy` (always `--use-api`, because functions import from `shared/`). Press "Ping" in Profile › Diagnostics to confirm the `hello` function answers.
4. Deploy the static build (`pnpm build` → `dist/`) to Cloudflare Pages with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as build variables, then open it on the S24 and "Install app".

### 6.2 Push reminders (M5)

1. `npx web-push generate-vapid-keys`.
2. `supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:you@example.com CRON_SECRET=<long random string>`.
3. `pnpm functions:deploy`. The `push` function has `verify_jwt` off in `supabase/config.jsonc`; if the deploy ignores that, redeploy `push` with `--no-verify-jwt`.
4. `pnpm db:push`, then once in the SQL editor:

   ```sql
   select vault.create_secret('https://<project>.supabase.co/functions/v1/push', 'push_function_url');
   select vault.create_secret('<the same CRON_SECRET>', 'push_cron_secret');
   ```
5. Set `VITE_VAPID_PUBLIC_KEY` in Cloudflare and redeploy.
6. Check the job: `select * from cron.job;` and `select * from cron.job_run_details order by start_time desc limit 5;`.

### 6.3 AI (M6)

1. On OpenRouter, create a key and put a credit limit on it (a few dollars a month). This is the last line of defence.
2. `supabase secrets set OPENROUTER_API_KEY=… ALLOWED_USER_ID=<your Supabase user id>`. Optional: `SITE_URL`, and `AI_ENABLED=false` as a kill switch.
3. Check the default model in `shared/ai/models.ts` against OpenRouter's list, or set the `AI_MODEL` secret to another one.
4. `pnpm functions:deploy`. `verify_jwt` stays on for `ai`.

Until this is done every AI feature falls back to doing it by hand. Check it with the AI steps in [testing](./testing.md).

## 7. Working conventions

- One milestone at a time; tick [ROADMAP](./ROADMAP.md) when an item is done.
- Record known gaps and unconfirmed defaults in [concerns](./concerns.md) and remove them when resolved.
- IDs are UUIDv7 from `src/data/ids.ts`; times are UTC instants; training dates go through `src/domain/time.ts` (Asia/Dhaka, weeks start Monday); weights are kg only.
- UI uses the tokens in `src/styles/app.css`: text on ember is ink, never white; honey only for XP, records and today's marker; real `<button>`/`<label>`, 44 px touch targets; shadcn components use Base UI (`render` prop, not `asChild`).
