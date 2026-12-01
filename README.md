<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.webp">
  <img alt="Bearbell: a local-first strength logger with Kuma the bear" src="docs/assets/banner-light.webp" width="100%">
</picture>

<p align="center">
  <img alt="Install from your browser" src="https://img.shields.io/badge/install-from%20your%20browser-F2701F?style=flat-square&labelColor=2e211b">
  <img alt="Works offline" src="https://img.shields.io/badge/works-offline-2E9E70?style=flat-square&labelColor=2e211b">
  <img alt="Made for Mobile first" src="https://img.shields.io/badge/made%20for-Android-3ECF8E?style=flat-square&labelColor=2e211b">
  <img alt="AI optional" src="https://img.shields.io/badge/AI-optional-A8430A?style=flat-square&labelColor=2e211b">
  <img alt="Built with React and Supabase" src="https://img.shields.io/badge/built%20with-React%20%2B%20Supabase-7A6659?style=flat-square&labelColor=2e211b">
  <img alt="Self-host on free tiers" src="https://img.shields.io/badge/self--host-free%20tiers-F6B524?style=flat-square&labelColor=2e211b">
</p>

# Bearbell

A personal strength-training logger with Kuma the bear. A local-first PWA for one person on Android: log sets fast, follow a weekly split, keep the streak, and let a bear cheer you on.

## What it does

- **Workouts:** start from a routine, a focus (tap muscles on a body map) or an empty workout; "Previous" sets, rest timer, swaps from each slot's pool, machine setups, quick log by voice or text.
- **Plan:** a routine library you place on the days of a program (5-day split, Upper/Lower, PPL, Full body), a flexible week where missed days stay available until Sunday.
- **Progress:** history, records, strength and volume charts, muscle split, a consistency calendar.
- **Daily, food, body:** check-ins, a no-calorie food log, bodyweight, measurements, private progress photos.
- **Habits:** goal-week streaks, XP and levels, medals and Kuma badges, push reminders.
- **AI (optional):** quick log, the missed-day helper and a weekly recap, with a budget and kill switch.

Works offline; everything syncs to Supabase when you're back online.

## Docs

|                                      |                                                                   |
| ------------------------------------ | ----------------------------------------------------------------- |
| [Requirements](docs/requirements.md) | what the app is and does                                          |
| [Architecture](docs/architecture.md) | layers, data model, sync, AI                                      |
| [Roadmap](docs/ROADMAP.md)           | milestones and what's left                                        |
| [Setup](docs/setup.md)               | running it locally, code map, changing the database               |
| [Production](docs/production.md)     | Supabase, functions, reminders, AI, Cloudflare, releases, backups |
| [Testing](docs/testing.md)           | manual checks, milestone by milestone                             |
| [Concerns](docs/concerns.md)         | known gaps and defaults to confirm                                |

## Stack

Vite · React 19 · TypeScript · TanStack Router · Tailwind v4 · Base UI · Motion · Dexie (IndexedDB) · Supabase (Auth, Postgres, Edge Functions, Storage, pg_cron) · Drizzle · zod · Biome · Vitest · pnpm

## Quick start

Requires Node 22+, pnpm and Docker (for the local Supabase stack).

```bash
pnpm install                 # also installs the git hooks
pnpm db:start                # local Supabase; prints the API URL and anon key
cp .env.example .env.local   # fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
pnpm db:reset                # applies supabase/migrations
pnpm dev
```

Sign-ups are disabled. Create your user in local Studio (http://127.0.0.1:54323 › Authentication › Add user), then sign in with a code; local emails arrive in Mailpit (http://127.0.0.1:54324). More in [setup.md](docs/setup.md).

## Checks

`pnpm verify` runs typecheck, lint, tests, build and migration checks. The same steps run on `git push` (lefthook).

## Production

Database first, then the app:

```bash
pnpm backup              # pg_dump to backups/ (needs PROD_DATABASE_URL in .env)
pnpm db:push             # migrations
pnpm functions:deploy    # always --use-api: functions import from shared/
git push                 # Cloudflare Pages builds and deploys the app
```

The full one-time setup (auth email template, reminders, AI keys, Cloudflare variables, installing on the phone) is in [production.md](docs/production.md).
