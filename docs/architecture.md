# Bearbell: Technical Architecture

_Agreed · 29 Nov 2026 · companion to bearbell-requirements.md_

Single user (Pranto), Samsung S24, Chrome on Android, installed as a PWA. Code quality and clear boundaries matter more than speed of delivery.

---

## 1. Decisions

| Area            | Decision                                                                                                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| App             | Vite + React + TypeScript (`strict`, `noUncheckedIndexedAccess`), single-page app                                                                                                                            |
| Hosting         | Cloudflare Pages (static)                                                                                                                                                                                    |
| Backend         | Supabase: Auth, Postgres, Storage, Edge Functions, `pg_cron`                                                                                                                                                 |
| Schema          | **Drizzle** is the single source of truth: `drizzle-kit` writes SQL migrations into `supabase/migrations/`; `drizzle-zod` generates zod schemas; app types come from `z.infer`                               |
| Migrations      | Applied with the Supabase CLI (`supabase db reset` locally, `supabase db push` to production). Hand-written SQL (triggers, cron jobs, storage policies) goes in custom Drizzle migrations in the same folder |
| Queries         | `supabase-js` in the app (RLS enforced). Drizzle is never used for queries in the browser                                                                                                                    |
| Local data      | **Local-first**: Dexie (IndexedDB) is what the app reads and writes; an outbox syncs to Supabase                                                                                                             |
| Conflicts       | Last-write-wins per row **by the phone's timestamp** (`client_updated_at`); soft deletes (`deleted_at`) everywhere; tombstones purged after 90 days by a cron job                                            |
| IDs and time    | UUIDv7 generated on the phone; timestamps in UTC; a separate local `training_date` (Asia/Dhaka, week starts Monday; a session belongs to the day it started)                                                 |
| Units           | kg only; `numeric(6,2)`; no unit setting                                                                                                                                                                     |
| Domain rules    | Pure TypeScript in `src/domain/` with no React, Dexie or Supabase imports (enforced by Biome `noRestrictedImports`)                                                                                          |
| AI              | One Supabase Edge Function `ai`, OpenRouter key in Supabase secrets; contracts in `shared/contracts/` (hand-written zod) imported by app and function                                                        |
| Edge deploys    | Per-function `deno.json` import map (`@shared/` → `../../shared/`, `zod` → `npm:zod`); always `supabase functions deploy --use-api`                                                                          |
| UI              | Tailwind v4 with design tokens as CSS variables, `data-theme` for light/dark; shadcn/ui on **Base UI** (uses `render`, not `asChild`); Motion for Kuma and sheets                                            |
| Routing         | TanStack Router                                                                                                                                                                                              |
| Active workout  | Zustand store persisted to Dexie on every change                                                                                                                                                             |
| Lint/format     | Biome                                                                                                                                                                                                        |
| Tests           | Vitest only, for domain rules and sync logic. No component tests, no Playwright                                                                                                                              |
| Checks          | lefthook pre-push: `tsc --noEmit`, `biome check`, `vitest run`, `vite build`, `drizzle-kit check`. No CI/CD for now                                                                                          |
| Environments    | Local Supabase stack (CLI + Docker) for development; one production project                                                                                                                                  |
| Notifications   | Web Push (VAPID) sent by a scheduled Edge Function via `pg_cron`; rest-timer chime stays on the phone                                                                                                        |
| Errors          | No error service for now                                                                                                                                                                                     |
| Backups         | In-app JSON export; `pnpm backup` runs `pg_dump` against the production connection string (local `.env`, never committed; `pg_dump` major version must match the server)                                     |
| Package manager | pnpm                                                                                                                                                                                                         |

---

## 2. Repository layout

```
bearbell/
  src/
    domain/          pure rules: records, streaks, week planner, progression, xp, awards, food goals
    data/            dexie schema, repositories, outbox, sync engine, supabase client
    features/        today/, workout/, plan/, progress/, profile/, settings/, food/, ai/
    ui/              shadcn components (Base UI), tokens, Kuma, stickers, medals
    routes/          TanStack Router route tree
    app/             providers, service worker registration, theme
  shared/
    contracts/       zod contracts and prompts for AI features (quick-log, missed-day, recap) in shared/ai/features/
  db/
    schema/          Drizzle tables, one file per area
    seed/            exercise library seed (JSON)
  supabase/
    migrations/      generated + custom SQL
    functions/
      ai/            index.ts, deno.json
      push/          scheduled reminders, deno.json
    config.toml
  scripts/           backup.sh
  public/            icons, manifest, poses, stickers
```

**Import rules (enforced by Biome):**

- `src/domain` imports nothing from `react`, `dexie`, `@supabase/*`, `src/data`, `src/features`, `src/ui`
- `src/features` may import `domain`, `data`, `ui`; never another feature's internals
- `shared/contracts` imports only `zod`

---

## 3. Data model (first draft)

Every table has: `id uuid` (UUIDv7, set by the phone) · `user_id uuid` (RLS) · `created_at` · `client_updated_at` (phone time, decides conflicts) · `updated_at` (server time, pull cursor) · `deleted_at`.

**Training structure**

- `exercises`: name, equipment (barbell, dumbbell, machine, cable, smith, bodyweight), primary_muscle, secondary_muscles[], is_custom, is_favourite, archived_at, note. Seeded from a hand-made list of commonly used exercises; Pranto can add, edit and delete his own. Deleting an exercise that has history archives it (hidden from pickers, history and PRs kept); one with no history is soft-deleted.
- `exercise_setups`: exercise_id, items jsonb `[{label, value}]`. One row per exercise (the app updates it in place); one gym for now, so no `gym_id` yet
- `programs`: name, kind (kept for old rows; new programs are `split`, the screen doesn't show it), days_per_week (the weekly goal), is_active, position. No unique index on `is_active`: switching writes both programs together, and the app takes the most recently changed active one if two phones disagree.
- `routines`: the library. name, position, note, is_addon (the add-on list: shrugs, abs, forearms; never on a day). A routine belongs to no program
- `program_days`: program_id, weekday (1–7), routine_id. A program's week; one live row per program and weekday (unique partial index), a missing day is rest. The same routine can sit on several days and in several programs
- `routine_slots`: routine_id, muscle, min_count, max_count, position
- `slot_pool_items`: slot_id, exercise_id, is_usual, position
- `program_weeks`: week_start (a Monday), program_id (nullable, cleared if the program is deleted for good), goal (copied from the program that week, so editing or deleting a program never rewrites streak history). Written when the week is first seen and updated if the active program or its goal changes mid-week
- `week_actions`: week_start, weekday, action (skipped). Weeks expire on their own: a missed day is derived, not stored (see `week`)

**How M6.5 moved existing data (routines independent of programs)**

- Deleting a routine soft-deletes its day rows in the same batch; deleting a program removes only its days.
- `sessions.routine_id`, `program_weeks`, records, XP and history are unchanged.
- Three migrations: `m65_program_days` adds the table and columns; `m65_move_routines` (custom) fills `program_days` from each live routine's program and weekday (two on one day: the first in list order keeps it), marks the add-on routine, moves skips to their weekday, soft-deletes the add-ons program and adds `program_days` to the purge; `m65_drop_program_link` drops the old columns. Moved rows get `client_updated_at = now()` so phones pull them; new ids there are random v4 UUIDs.
- The phone's database (Dexie version 9) strips the old fields from local routines and clears local skips and their queued uploads; the server's versions come back on the next pull. Deploy order: `pnpm db:push` first, then the app; open the app online once after updating.
- `domain/week` is per day: each planned day is done (matched to a session), today, upcoming, missed or skipped. A session of routine R fills R's day on its own date if planned there, else R's earliest open day this week (missed before upcoming). Sessions that fill no day are extras. A skipped day that gets done anyway counts as done. Tests cover a routine on two days, a missed day done on a rest day, a skip and an extra.

**Start sheet and choose a focus (M6.5)**

- The centre button opens a sheet over the current page (`features/workout/start-sheet.tsx`): today's planned routine, missed days (with Skip), later days this week, then the rest of the library; or **Pick exercises** (an empty workout with the picker open, `/workout?pick=true`) or **Choose a focus**. While a workout runs it resumes it instead.
- `domain/focus.ts` (pure, tested): for each picked muscle, exercises from your routines' pools first (usual picks first), then the library, the longest-waiting first; default count from your routines' slot minimums (else 2 for big muscles, 1 for small), 1–4. Muscles not trained for 5+ days (or never) are highlighted. No AI. A focus workout has no routine: it counts toward the goal and fills no day. Its exercises (no slot, not add-ons) swap within the same muscle.
- After a workout that didn't fill today's planned day, the finished screen asks once: keep it for later (it becomes missed) or skip it this week.

**Logging**

- `sessions`: routine_id?, training_date, started_at, ended_at, status (active, finished, discarded), note
- `session_exercises`: session_id, exercise_id, slot_id?, swapped_from_exercise_id?, is_addon, position
- `sets`: session_exercise_id, position, kind (warmup, working), weight_kg, reps, completed_at, source (manual, voice, text)

**Stored results** (kept even if rules change later)

- `personal_records`: exercise_id, set_id, kind (heaviest, e1rm, most_reps_at_weight), value, weight_kg, reps, achieved_at, is_baseline. Append-only: a row each time a best is set, the current best is the highest live value (one reps record per weight). Detected on Finish by `domain/records` against all records on the phone, written in the same batch as the session. The first record for an exercise (or weight) is a baseline: stored, never celebrated. Deleting a workout deletes the records its sets earned
- `awards`: kind (medal, badge), code (a medal rung like `workouts-10`, or a badge like `plate-club`), tier (medals only), earned_at. One live row per code; never taken back, even if the workout behind it is later deleted
- `session_stats`: session_id, training_date, sets, volume_kg, duration_sec. One row per finished workout, written by the award check the first time it sees the workout and soft-deleted with it. Workouts leave the phone after 12 weeks, so lifetime totals (tonnes, sets, hours, best week, gaps between workouts) are summed from these rows
- `xp_events`: source (workout, pr, goal_week, medal, badge, clean_day), ref_id (text: session id, record id, a Monday, a date or an award code), amount, at. One live row per source and ref, so a retried save can't pay twice. Written in the same batch as what earns it (finishing a workout, saving a food answer) and soft-deleted with it (deleting a workout, changing the answer). The streak is read from the `goal_week` rows, so it needs no history of sessions

**Daily, food, body**

- `daily_logs`: date (one live row per date), quality 1–5, energy / sleep / soreness 1–3, note; every part optional
- `food_logs`: date (one live row per date), rating (clean, mostly, junk, treat), protein (yes, unsure, no), tags[], note
- `body_weights`: date (one live row per date), kg
- `measurements`: date, kind (chest, waist, hips, shoulders, neck, biceps, forearm, thigh, calf), cm; one live row per date and kind
- `progress_photos`: date, pose, storage_path (`<user id>/<photo id>.jpg` in the private `progress-photos` bucket: JPEG, 5 MB, owner-only policies, short-lived signed URLs), uploaded_at (empty until the file reached Storage)

**Settings and system**

- `settings` (one row): theme, rest_default_seconds, reminder_time, bar_kg, plates_kg, food_checkin_time, weekend_food_default, clean_goal, slip_tags, win_tags, ai_features (per-feature on/off, a feature not listed is on), ai_budget_usd (default 5)
- `push_subscriptions`: endpoint, keys jsonb
- `ai_usage` (server writes only, not synced; the phone reads its own rows): feature, model, tokens_in, tokens_out, cost_usd, latency_ms, ok, error_code. Requests refused by a guard are not logged

**Calculated on the phone, not stored:** tonnage, weekly volume, muscle split, streak length, level (from `xp_events`), medal progress, food calendar.

**Security:** RLS on every table, `user_id = auth.uid()`; public sign-ups disabled; `ai_usage` readable but not writable by the client; Storage bucket private.

---

## 4. Sync

**Writes (always local first)**

1. A Dexie transaction writes the row **and** an outbox entry `{table, id, op, queued_at}`. Changes that span tables (finish a workout, delete a routine with its slots and pools) go through one `commitWrites` batch, so they land all together or not at all.
2. The UI updates immediately from Dexie (live queries).

**Push**

- Triggers: app start, `online` event, `visibilitychange` to visible, a set ticked (debounced), workout finished.
- Outbox entries are sent **table by table in parent-first order** (paged within each table), with `upsert` on `id`. Global queue order is never used: a page of children could otherwise reach the server before its parents and fail the foreign keys.
- Rows re-queued during an upload (edited mid-push) go up in the next round; at most 5 rounds per sync.
- An entry is deleted only after the server confirms it. Failures back off and retry.

**Pull**

- Per table: rows with server `updated_at` greater than the last cursor, paged. Apply to Dexie unless that row still has a pending outbox entry (local change wins until pushed).

**Conflicts:** last-write-wins per row using the phone's `client_updated_at`. A server trigger refuses an upsert whose `client_updated_at` is older than the stored one, so an old offline edit can never overwrite a newer one. The trigger also sets the server `updated_at`, which only drives the pull cursor.

**Local window**

- Always on the phone: exercises, setups, programs, routines, slots, pools, settings, PRs, awards, XP events, the last 12 weeks of sessions, sets, daily and food logs, body weights.
- Older sessions are evicted once synced, and fetched on demand when opening old history.
- The first sync on a new phone pulls the full history once (one user, so it's small), then trims to the window; later pulls are incremental by `(updated_at, id)` keyset cursor, so evicted rows don't come back.

**Active workout draft**

- Zustand store (one per signed-in user), persisted to a Dexie `draft` table on every change through a single ordered write queue; reopens where it left off if Chrome is killed.
- Edits are pure functions in `src/domain/workout.ts`; the store only applies them.
- On Finish: one `commitWrites` batch writes the session, exercises and sets, plus outbox entries. Only ticked sets are saved. Row ids come from the draft, so finishing twice after a crash upserts the same rows.
- The active draft then becomes a `finished` safety copy, deleted once none of its rows is left in the outbox.
- Rest timer: `restEndsAt` in the draft (wall clock, survives reloads). `RestAlarm` chimes and vibrates when it ends, anywhere in the app; a timer that ran out while the app was closed is cleared silently. Screen wake lock is held on the workout screen.

---

## 5. Domain modules (`src/domain`)

| Module        | Responsibility                                                                          |
| ------------- | --------------------------------------------------------------------------------------- |
| `records`     | PR detection (heaviest, estimated 1RM, most reps at a weight) per exercise              |
| `progression` | Next-set weight suggestion from recent sets and the plates owned                        |
| `week`        | Planned vs done, missed workouts, swaps, expiry at week end, the "do X instead" options |
| `streaks`     | Goal weeks using the program that applied that week                                     |
| `xp`          | XP events and levels (rules in section 6a)                                              |
| `awards`      | Medal ladders and badge rules; progress and newly earned                                |
| `food`        | Weekly clean-day goal, weekend default, tag trends                                      |
| `volume`      | Weekly volume, muscle split, training heatmap, strength series (built)                  |
| `plates`      | Plate calculator                                                                        |

All are pure functions with Vitest tests; fixtures describe real weeks (e.g. "missed Wednesday, did Legs on Thursday").

---

## 6. AI Edge Function

```
check login → check allowed user id → kill switch, Settings switch, rate limit, monthly budget
→ answer repeats from a 30 s memory → validate input (feature contract)
→ fixed prompt, user text fenced as data → OpenRouter (model per feature, timeout)
→ parse JSON → validate output (retry once) → log to ai_usage → return
```

- **Where things live:** gate rules and the Dhaka month/day boundaries in `shared/ai/guard.ts`; the request pipeline (everything except the network) in `shared/ai/pipeline.ts`; per-feature contract, prompt and limits in `shared/ai/features.ts`; allow-listed models in `shared/ai/models.ts`; the envelope in `shared/contracts/ai.ts`. All pure and tested in Vitest with a fake model. `supabase/functions/ai/` only wires them to Supabase and OpenRouter.
- **Replies:** refusals are `200 { ok: false, code }` so the phone can say why (budget, rate limit, switch off…). Only a missing or wrong login is 403.
- **Phone:** `src/data/ai.ts` `askAi(feature, input, outputSchema)` re-validates the answer; nothing is saved from it. Profile › AI holds the switches, the budget and this month's cost.
- **Function secrets:** `OPENROUTER_API_KEY`, `ALLOWED_USER_ID` (your Supabase user id), optional `AI_MODEL` (overrides the model for every feature), `AI_ENABLED=false` (kill switch) and `SITE_URL`. Deploy with `pnpm functions:deploy`; `verify_jwt` stays on.

**Quick log (the first feature)**

- The model returns actions (`set`, `setup`, `swap`, `addon`, `food`) with names and numbers only (`shared/ai/features/quick-log.ts`; weight 0–500 kg, reps 1–100, up to 20 sets, at most 8 actions).
- `src/domain/quick-log.ts` matches names to exercises that exist (workout first, then the library; swaps only within the slot's pool), never creates one, and turns the actions into lines the person can read, drop or fix by tapping one of up to three suggested names. `applyToWorkout` applies the confirmed lines in a fixed order: swaps, new exercises, sets, machine settings.
- Only after **Apply** does the phone change the draft (sets are ticked with `source` `voice` or `text`, which now survives to the saved rows) or fold a food line into that day's check-in (`mergeFood`: the day's rating only gets worse, tags are added, notes are appended).
- Voice is Chrome's `SpeechRecognition` on the phone; the text then takes the typed path. The mic is hidden where the browser has none.

**Missed-day helper and smart swap**

- `src/domain/missed-day.ts`: when a planned workout was missed this week, the one left alone the longest (never done counts as longest; a missed one wins a tie over today's) is suggested; nothing is shown when today's own workout is the best choice, nothing was missed or you already trained today. The `missed_day` feature only words the line (one sentence, must name the workout, 8 s timeout); the phone shows its own sentence first and when the model fails. The AI sentence is cached on the phone per day and pick (`meta`).
- `src/domain/swap.ts`: the swap sheet ranks the slot's pool by days since each exercise was last done (longest first, never-logged last, usual picks win ties) and shows the reason. No model call.

**Weekly recap**

- `src/domain/recap.ts` builds every fact for a Monday-to-Sunday week on the phone (workouts, volume, muscles, records, goal, food/energy averages); the `recap` feature only writes the words (headline, highlights, tip), so the model never calculates or sees raw history.
- The result is stored once per week in the synced `weekly_recaps` table (one live row per `week_start`), so it is written once, read offline and never asked for twice. Today shows the card on Saturday and Sunday (written on the first look, if the week has a workout) and on Monday (read-only, last week's). A failed AI call stores nothing and shows a retry.

## 6a. XP and levels (decided)

| Event                     | XP                                                                  |
| ------------------------- | ------------------------------------------------------------------- |
| Workout finished          | +100                                                                |
| Personal record           | +25 each (max 3 per session, so PR-heavy days don't distort levels) |
| Goal week hit             | +150                                                                |
| Medal earned              | bronze +25 · silver +50 · gold +100 · gem +200                      |
| Kuma badge earned         | +50                                                                 |
| Clean or mostly-clean day | +10                                                                 |
| Planned treat or junk day | 0 (never negative)                                                  |

- XP never goes down: there are no penalties.
- Going from level n to n+1 needs **250 × (n + 1) XP** (level 4 → 5 needs 1,250).
- A typical goal week (5 workouts, goal bonus, about one PR, 5 clean days) earns about 725 XP: early levels take 1–2 weeks, level 20 takes about 7 weeks.
- Every award is written as an `xp_events` row when it happens, so changing these numbers later never rewrites past levels.

---

## 7. Build order

| Step                       | Goal                                                                                                                                                                                  | Result                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| **M0 · Foundations**       | Repo, pnpm, Vite, TypeScript, Biome, Vitest, lefthook; local Supabase; Drizzle → first migration; RLS; Auth; PWA installable on the S24; **spike: Edge Function importing `shared/`** | Empty app installs and signs in      |
| **M1 · Log a workout**     | Exercise seed, basic routines and pools, active workout with draft, sets with "Previous", manual rest timer, finish, outbox and sync                                                  | Usable at the gym                    |
| **M2 · Plan and Today**    | Programs, weekly split, flexible week (missed, swap, skip), Today screen, machine setups, swaps from pools, add-ons                                                                   | The week works the way Pranto trains |
| **M3 · Progress**          | History, PR detection, strength charts, volume, muscle split, heatmap                                                                                                                 | Progress tab                         |
| **M4 · Daily, food, body** | Daily log, food check-in, bodyweight, measurements, private photos                                                                                                                    | Full daily loop                      |
| **M5 · Habits and Kuma**   | Streaks, XP, medals, badges, Kuma moods and stickers, Web Push reminders                                                                                                              | The fun layer                        |
| **M6 · AI phase 1**        | Quick log, smart swap, missed-day helper, weekly recap, AI settings                                                                                                                   | AI features                          |
| **M6.5 · Plan rework**     | Routine library independent of programs, seven-day week with reusable routines, templates, Start as a bottom sheet, choose a focus (rules)                                            | Planning makes sense                 |
| **M7 · Polish**            | Onboarding, dark-theme pass, empty states, JSON export, backup script                                                                                                                 | Ready for daily use                  |
| Later                      | Ask Kuma                                                                                                                                                                              | AI phase 2                           |

---

## 8. Settled questions

1. **Exercise library:** hand-made seed of commonly used exercises; full add, edit and delete in the app.
2. **XP rules:** section 6a.
3. **Conflicts:** the phone's timestamp decides (section 4).
4. **Tests:** Vitest for domain and sync only.

## Body data (M4.3)

`src/data/body.ts` upserts weights and measurements by date. `src/data/photos.ts` stores the compressed JPEG in the local-only Dexie table `photoBlobs` (v5), creates a synced `progress_photos` row with `uploaded_at` null, and `uploadPendingPhotos` sends it to the `progress-photos` bucket and then sets `uploaded_at`. `PhotoUploader` (mounted in `_app.tsx`) retries on sync idle and when back online. `src/domain/body.ts` holds the pure rules (parsing, trend, latest measurements, photo path, before/now pair).

## Reminders (Web Push)

- **Rules** live in `shared/reminders.ts` (pure, tested), so the phone (Kuma's "at risk" mood) and the server agree: `dueReminders` takes the Dhaka clock, the settings and a few facts (trained today, days trained this week, goal, streak, yesterday's food answered) and returns what to send. Training and streak alerts share the reminder time and one slot a day; the streak alert wins when a streak is at risk.
- **Schedule:** `pg_cron` runs `private.invoke_push()` every 15 minutes. It reads the function URL and a shared secret from Vault and calls the `push` Edge Function through `pg_net`. The function (service role, `verify_jwt` off, checks the `x-cron-secret` header) loads the subscribed users' settings, this week's sessions, goal weeks and yesterday's food log, sends with `web-push`, records each send in `push_log` (one per user, kind and day) and deletes subscriptions the push service reports gone.
- **Phone:** the Profile card asks for notification permission, subscribes with the public VAPID key and stores the subscription in `push_subscriptions` (owner-only, not synced). `public/push-sw.js` is imported into the generated service worker and shows the notification and opens the app on tap.

**One-off set-up (manual)**

1. Generate a key pair: `npx web-push generate-vapid-keys`.
2. Function secrets: `supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:you@example.com CRON_SECRET=<a long random string>`.
3. Deploy: `pnpm functions:deploy` (the `push` function has `verify_jwt` off in `supabase/config.jsonc`; if the deploy ignores that, add `--no-verify-jwt` for `push`).
4. Run `pnpm db:push` (the m5_push_jobs migration creates the extensions and the job), then once in the SQL editor: `select vault.create_secret('https://<project>.supabase.co/functions/v1/push', 'push_function_url');` and `select vault.create_secret('<the same CRON_SECRET>', 'push_cron_secret');`.
5. Put the public key in Cloudflare as `VITE_VAPID_PUBLIC_KEY` and redeploy the app. Check the job with `select * from cron.job;`, and its runs with `select * from cron.job_run_details order by start_time desc limit 5;`.
6. On the phone: open Bearbell from the home screen, Profile › Reminders › Turn on.
