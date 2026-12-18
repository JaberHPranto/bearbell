# Production setup

Everything needed to run Bearbell for real: the Supabase project, the database, the Edge Functions, reminders, AI, the Cloudflare deploy and the phone. Do it once, top to bottom; after that, [Releasing an update](#8-releasing-an-update) is all you need.

Local development is in [setup.md](./setup.md); checking each feature by hand is in [testing.md](./testing.md).

| You'll need                                                                           | Why                                           |
| ------------------------------------------------------------------------------------- | --------------------------------------------- |
| Node 22+, pnpm, the Supabase CLI                                                      | build, migrations, function deploys           |
| PostgreSQL client tools (`pg_dump`, `pg_restore`) matching the server's major version | backups                                       |
| A Supabase account                                                                    | Auth, Postgres, Edge Functions, Storage, cron |
| A Cloudflare account                                                                  | hosting the app (Pages)                       |
| An OpenRouter account (optional)                                                      | the AI features                               |
| Chrome on the Samsung S24                                                             | installing the app                            |

---

## 1. Supabase project

1. Create a project (closest region to Dhaka, e.g. Singapore). Keep the database password somewhere safe.
2. **Authentication › Providers › Email:** enabled. **Confirm email** off. **Authentication › Sign In / Providers:** turn **Allow new users to sign up** off. Bearbell has exactly one user.
3. **Authentication › Users › Add user:** your email (`pranto@gmail.com`), tick **Auto confirm user**. No password needed.
4. **Authentication › Email Templates › Magic Link:** sign-in uses a 6-digit code, not a link.
   - Subject: `Your Bearbell code`
   - Body: the contents of [`supabase/templates/magic_link.html`](../supabase/templates/magic_link.html) (it must contain `{{ .Token }}`). Without this, the email only has a link and the app's code box can't use it.
5. **Authentication › URL Configuration:** Site URL = your Cloudflare Pages address (step 6), e.g. `https://bearbell.pages.dev`. Add it to Redirect URLs too.
6. **Optional, recommended:** **Authentication › SMTP Settings** with your own sender. Supabase's built-in mailer is heavily rate-limited.

> "Signups not allowed for otp" on the sign-in screen means the email isn't a user in **this** project (or the app points at another project).

## 2. Database

From the repo, signed in with `supabase login`:

```bash
supabase link --project-ref <project-ref>   # Project Settings › General
pnpm db:push --dry-run                      # lists the migrations it will apply
pnpm db:push                                # applies supabase/migrations
```

This creates every table with row-level security, the sync triggers, the nightly tombstone purge (pg_cron), the private `progress-photos` bucket and the reminder job. Never change the schema in the dashboard: Drizzle in `db/schema` is the source of truth.

Check it worked, in **SQL Editor**:

```sql
select count(*) from information_schema.tables where table_schema = 'public';  -- about 25
select jobname, schedule from cron.job;                                         -- purge-tombstones and the push job
```

For backups later, put the connection string in `.env` (never committed):

```bash
# .env
PROD_DATABASE_URL=postgresql://postgres.<ref>:<password>@<host>:5432/postgres   # Project Settings › Database › Connection string (session pooler)
```

## 3. Edge Functions

There are three: `hello` (the Ping check), `push` (reminders, called by cron) and `ai`. They import code from `shared/`, so always deploy with `--use-api`, which `pnpm functions:deploy` does:

```bash
pnpm functions:deploy
```

`push` has JWT checking off in `supabase/config.jsonc` (cron calls it with its own secret). If the deploy ignores that setting, redeploy it alone with `supabase functions deploy push --use-api --no-verify-jwt`. `ai` and `hello` keep JWT checking on.

The secrets each function reads are set in steps 4 and 5; set them, then deploy again (or deploy once at the end).

## 4. Push reminders

1. Make a key pair: `npx web-push generate-vapid-keys`.
2. Function secrets:

   ```bash
   supabase secrets set \
     VAPID_PUBLIC_KEY=<public> \
     VAPID_PRIVATE_KEY=<private> \
     VAPID_SUBJECT=mailto:you@example.com \
     CRON_SECRET=<a long random string>
   ```
3. Tell the cron job where to call, in **SQL Editor** (once):

   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/push', 'push_function_url');
   select vault.create_secret('<the same CRON_SECRET>', 'push_cron_secret');
   ```
4. The public key also goes into the app build as `VITE_VAPID_PUBLIC_KEY` (step 6).

The job runs every 15 minutes. See its last runs with:

```sql
select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
```

### When reminders don't arrive

1. Open Bearbell from the home-screen icon, go to **Profile › Reminders** and tap **Send a test**. It sends one notification to this phone straight away and says what went wrong if it can't:

   | Message                                     | Fix                                                                                                                                                               |
   | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | The push function isn't deployed            | `pnpm functions:deploy`, then `supabase functions deploy push --use-api --no-verify-jwt`                                                                          |
   | The server refused the request              | Redeploy `push` with `--no-verify-jwt` (it checks your session itself), or sign in again                                                                          |
   | Missing function secret …                   | `supabase secrets set` that secret (step 4.2)                                                                                                                     |
   | This phone's subscription isn't saved       | Turn reminders off on this phone, then on again                                                                                                                   |
   | The push service rejected the server's keys | `VAPID_PUBLIC_KEY` (secret) and `VITE_VAPID_PUBLIC_KEY` (Cloudflare build) are from different key pairs. Use one pair; rebuild the app; turn reminders off and on |
   | Sent, but nothing shows                     | Android: Chrome's notifications for the site or the installed app are off, or battery saver is holding them                                                       |

   "Reminders aren't set up on this server yet" in the card means the app was built without `VITE_VAPID_PUBLIC_KEY`: add it in Cloudflare and redeploy.
2. If the test works but scheduled reminders don't, check the cron side in **SQL Editor**:

   ```sql
   select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
   select status_code, content, created from net._http_response order by created desc limit 5;  -- what push answered
   select * from push_log order by sent_at desc limit 5;
   ```

   A `403 forbidden` from push means the Vault `push_cron_secret` differs from the `CRON_SECRET` secret. `{"sent":0,"failed":[]}` is normal outside reminder times: a reminder goes out only in the 15-minute run that covers its time (Dhaka time), once a day, and not on a day you already trained. Failed sends are listed in `failed` with the push service's answer.

## 5. AI (optional)

Without this, every AI feature falls back to doing it by hand.

1. On OpenRouter, create a key and **put a monthly credit limit on it** (a few dollars). It's the last line of defence; the app also has its own monthly budget (Profile › AI).
2. Check the default model in [`shared/ai/models.ts`](../shared/ai/models.ts) still exists on OpenRouter. To use another one, set the `AI_MODEL` secret (an OpenRouter id that supports structured outputs); no redeploy needed.
3. Your user id: **Authentication › Users**, copy the UUID.
4. Secrets, then redeploy:

   ```bash
   supabase secrets set OPENROUTER_API_KEY=<key> ALLOWED_USER_ID=<your user uuid>
   # optional: AI_MODEL=<openrouter model id>   SITE_URL=https://bearbell.pages.dev   AI_ENABLED=false (kill switch)
   pnpm functions:deploy
   ```

## 6. Cloudflare Pages

**Workers & Pages › Create › Pages › Connect to Git**, pick `JaberHPranto/bearbell`:

| Setting                             | Value                                    |
| ----------------------------------- | ---------------------------------------- |
| Framework preset                    | None                                     |
| Build command                       | `pnpm build`                             |
| Build output directory              | `dist`                                   |
| Environment variable `NODE_VERSION` | `22`                                     |
| `VITE_SUPABASE_URL`                 | `https://<project-ref>.supabase.co`      |
| `VITE_SUPABASE_ANON_KEY`            | Project Settings › API › anon public key |
| `VITE_VAPID_PUBLIC_KEY`             | the public key from step 4               |

Only these three `VITE_` values go into the build; they're public by design. Never give a secret a `VITE_` prefix. There's no `404.html`, so Pages serves the app for every path (deep links like `/plan/routines` work).

Changing a variable needs a redeploy (**Deployments › Retry**), because Vite bakes them in at build time.

## 7. On the phone

1. Open the Pages address in Chrome on the S24, sign in with the emailed code.
2. **⋮ › Add to home screen › Install.** Open Bearbell from the home screen from now on.
3. **Profile › Diagnostics › Ping the hello function:** it should answer.
4. **Profile › Reminders › Turn on** and allow notifications.
5. **Profile › AI:** after one quick log, the cost this month shows.
6. Optional: Diagnostics › Load demo history to try Progress, then **Remove demo history** before logging for real.

The first sign-in seeds the exercise library, your 5-day split and the add-on list after the first sync.

## 8. Releasing an update

Database first, then the app. An app ahead of its database can't sync.

```bash
git pull
pnpm verify                     # must pass (the pre-push hook runs it too)
pnpm backup                     # before any migration
pnpm db:push --dry-run          # see what will run
pnpm db:push
pnpm functions:deploy           # only if supabase/functions or shared/ changed
git push                        # Cloudflare builds and deploys the app
```

On the phone, accept the update prompt and open the app online once, so it pulls anything a migration moved.

## 9. Backups and restore

```bash
pnpm backup    # writes backups/bearbell-YYYYMMDD-HHMM.dump (git-ignored)
```

It's a `pg_dump` of the `public` schema in custom format. Keep copies off your laptop. To restore:

```bash
pg_restore --clean --no-owner -d "$PROD_DATABASE_URL" backups/bearbell-<date>.dump
```

Progress photos live in Storage, not in this dump; download them from **Storage › progress-photos** if you want them backed up too.

## 10. Checking on it

| What              | Where                                                                                              |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| Reminder runs     | `select * from cron.job_run_details order by start_time desc limit 10;`                            |
| Reminders sent    | `select * from push_log order by sent_at desc limit 10;`                                           |
| AI calls and cost | `select feature, model, cost_usd, ok, created_at from ai_usage order by created_at desc limit 10;` |
| Function errors   | **Edge Functions › <name> › Logs**                                                                 |
| Turn all AI off   | `supabase secrets set AI_ENABLED=false`                                                            |

## Secrets at a glance

| Name                                                                          | Where it lives                      | Used by       |
| ----------------------------------------------------------------------------- | ----------------------------------- | ------------- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`        | Cloudflare build variables (public) | the app       |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`       | `supabase secrets`                  | `push`        |
| `push_function_url`, `push_cron_secret`                                       | Supabase Vault                      | the cron job  |
| `OPENROUTER_API_KEY`, `ALLOWED_USER_ID`, `AI_MODEL`, `AI_ENABLED`, `SITE_URL` | `supabase secrets`                  | `ai`          |
| `PROD_DATABASE_URL`                                                           | local `.env` only                   | `pnpm backup` |
