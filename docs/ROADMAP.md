# Bearbell roadmap

One milestone at a time. Details: [architecture](./architecture.md) · [requirements](./requirements.md).

## M0 · Foundations

- [x] Vite + React + TypeScript (strict, `noUncheckedIndexedAccess`), pnpm
- [x] Biome (format + lint) with import boundaries for `src/domain` and `shared/`
- [x] Vitest; lefthook pre-push runs typecheck, lint, tests, build and migration checks
- [x] Tailwind v4 with light/dark design tokens; Fredoka + Nunito self-hosted
- [x] TanStack Router (file-based) with auth guard
- [x] Supabase config: sign-ups off, email OTP, no auto-exposed tables
- [x] Drizzle schema as source of truth → SQL migrations in `supabase/migrations`
- [x] Sync columns, owner-only RLS, last-write-wins trigger, explicit grants (verified on Postgres 17: 14 checks)
- [x] zod schemas derived with drizzle-zod
- [x] Email OTP sign-in (code, not magic link, so it stays inside the installed PWA)
- [x] PWA: manifest, icons, service worker, update prompt
- [x] `hello` Edge Function importing `shared/contracts` via `deno.json`
- [x] First domain module (`time`: training date in Dhaka, Monday weeks) with tests
- [x] `pnpm backup` (pg_dump) script
- [ ] **Pranto:** create the production Supabase project and the single user
- [ ] **Pranto:** `pnpm db:start` + `pnpm db:reset` locally (needs Docker)
- [ ] **Pranto:** `supabase link`, `pnpm db:push`, `pnpm functions:deploy` → press "Ping" on Today
- [ ] **Pranto:** deploy to Cloudflare Pages and install on the S24

## M1 · Log a workout

- [x] Tables: routines, routine_slots, slot_pool_items, sessions, session_exercises, sets (RLS + sync triggers; 29 SQL checks on Postgres 17)

- [x] shadcn-style components on Base UI (button, sheet, field, chips, card), Hugeicons, app shell with tab bar
  - The shadcn registry is blocked from the build sandbox; components were written by hand in shadcn's layout (`cva` + `cn`). Add more with `pnpm dlx shadcn add` locally.
- [x] Dexie database, outbox, push/pull sync engine (+ tests), 12-week window
- [x] Tombstone purge cron (90 days)
- [x] Exercise seed (61 common exercises, fixed IDs, seeded only after a successful first sync); add / edit / favourite / archive exercises
- [x] Basic routines with slots and pools: usual day, slot ranges (min–max), usual picks, reorder slots; deleting a routine removes its slots and pools in one batch
- [x] Active workout: Zustand draft persisted to Dexie, sets with "Previous", warm-up sets
  - Start from a routine (usual picks, shaped like last time; today's routine first) or empty; add, reorder and remove exercises; a blank set ticks with last time's numbers
- [x] Manual rest timer with chime + vibration; screen wake lock
- [x] Finish workout → outbox → sync; draft cleared after sync
- [ ] On the S24: one real gym session (sound and vibration, wake lock, offline then sync)

## M2 · Plan and Today

- [x] Programs and weekly split; switch program
  - [x] Plan shows the active program as the week (Mon–Fri rows, weekends only if planned); switch in one tap; create (empty or a copy), edit goal, duplicate, delete
  - [x] Data: programs, program weeks (program + goal per week), week actions, machine setups; routines belong to a program; your 5-day split and a hidden add-ons program are seeded on first run
- [x] Flexible week: missed, swap, skip, expiry (domain `week` + tests, built from real weeks); "days since" per muscle group
- [x] Today screen: Kuma mood, Mon–Sun strip, one-tap start, "do X instead", skip / bring back, weekly goal, days since per muscle group, resume
- [x] Machine setups (save for next time, or just today); swaps from the slot's pool (until a set is ticked); one-tap add-on chips

## M3 · Progress

- [x] History (last 12 weeks on the phone), repeat session, save as routine, delete workout
- [x] PR detection (domain `records` + tests), stored PRs; new-record card on the finished screen, PR chips in history
- [x] Strength chart (estimated 1RM, records marked), weekly volume, muscle split, training heatmap (hand-drawn SVG, no chart library; last 12 weeks on the phone)

## M4 · Daily, food, body

- [x] Tables and sync for daily, food and body data; private photo bucket (M4.1)
- [x] Daily log (Kuma faces, energy, sleep, soreness; on the finished screen and on Today); food check-in with weekend default, protein, tags, note; food tile with week dots; food stats and calendar on Progress; food settings on Profile (M4.2)
- [x] Bodyweight with trend and 7-day average, measurements with change since last time, private progress photos with before/now comparison (M4.3)

## M5 · Habits and Kuma

- [x] Goal-week streaks (judged against the goal recorded for each week), XP ledger and levels; level card on Profile, streak on Today, XP and level-up on the finished screen (M5.1)
- [x] Medals (25, 7 ladders) and Kuma badges (12): awarded after a workout, food answer, weigh-in or machine setup, with XP; Profile › Awards with progress; new awards on the finished screen; lifetime totals kept in `session_stats` (M5.2)
- [x] Kuma moods on Today (motivated, worried, tired, celebrating, sleeping, sad), stickers, confetti on the finished screen, toasts for awards earned away from a workout (M5.3)
- [x] Web Push reminders via `pg_cron` + Edge Function: training-day reminder (skips days already trained), streak alert, morning food question; switches and time on Profile (M5.4). One-off set-up steps are in architecture.md

## M6 · AI phase 1

- [x] `ai` Edge Function with guardrails (auth, allow-list, rate limit, budget, contracts, usage log) (M6.1). No feature is wired in yet: each one adds its contract and prompt in `shared/ai/features.ts`
- [x] Quick log (voice/text): sets, today's machine settings, swaps within the slot pool, add-ons, food check-in; confirm list before anything is saved (M6.2)
- [x] Smart swap (rules: the exercise left alone longest first, with a reason; no model call) and missed-day helper (rules pick the workout, AI words the line with a plain fallback) (M6.3)
- [x] Weekly recap
- [x] Settings › AI: per-feature switches, monthly budget, cost this month, recent failures (Profile › AI)

## M6.5 · Plan rework

- [x] Data: `program_days` table, routines without program or weekday, `is_addon`, week actions by weekday; migration of existing routines, add-ons and skips (+ SQL checks)
- [x] Domain `week` per day: a routine on two days, sessions fill days (own date, then earliest open), extras (+ tests)
- [x] Plan › Week: Mon–Sun always; tap a rest day to place a routine from the library (or make a new one); tap a planned day to edit, change or make it rest; planned days vs goal hint
- [x] Plan › Routines: the library with "used on" (program · day), duplicate, delete with a warning; add-ons explained
- [x] Program templates: Empty, 5-day split, Upper/Lower 4-day, Push/Pull/Legs, Full body 3-day (reuse routines with the same name)
- [x] Start as a bottom sheet: today's, missed, rest of the week, all routines; Pick exercises (opens the picker on an empty workout)
- [x] Choose a focus (rules, no AI): pick muscles, neglected ones highlighted, counts per muscle; focus exercises swap within the muscle
- [x] After a workout that didn't fill today's day: "Keep it for later / Skip it this week"
- [x] Update Today, missed-day helper, demo history, bootstrap seed, docs and the testing guide
- [ ] **Pranto:** `pnpm db:push` (three M6.5 migrations) before deploying the app; open it online once

## M7 · Polish

- [ ] Onboarding, empty states, dark-theme pass, JSON export
- [x] Feedback pass (1 Dec): thumbs-up Kuma on the code step; icon-only Start button; Today decluttered (missed/planned choices moved to the Start screen, "Last trained" moved to Progress); consistency heatmap with a day sheet (workout, how it felt, food); folder shortcuts (Routines, History, Awards, Body); theme switch in Profile › Appearance; demo history in Profile › Diagnostics; Motion transitions and micro-interactions

## Later

- [ ] Ask Kuma
