# Working on Bearbell

Read `docs/architecture.md` before changing structure, and `docs/ROADMAP.md` for the current milestone. Work one milestone at a time; tick the roadmap when an item is done. Record known gaps and unconfirmed defaults in `docs/concerns.md`, and remove them once resolved.

## Rules

- **Layers.** `src/domain` is pure TypeScript (no React, Dexie, Supabase or other `src/*` layers); `src/data` is the only code that talks to Supabase or IndexedDB; `src/features` holds screens; `src/ui` holds shared components. Biome enforces the domain and `shared/` boundaries.
- **Schema.** Drizzle in `db/schema` is the single source of truth. Never edit generated migrations or the dashboard schema; generate, read the SQL, then commit. App types come from `z.infer` of the drizzle-zod schemas in `src/data/schemas.ts`.
- **Sync tables.** `...syncColumns`, `...ownerPolicies()`, and `private.enable_sync()` in a custom migration. Soft deletes only (`deleted_at`); the phone's `client_updated_at` decides conflicts.
- **IDs and time.** UUIDv7 from `src/data/ids.ts`; instants in UTC; training dates via `src/domain/time.ts` (Asia/Dhaka, weeks start Monday). kg only.
- **shared/.** Only `zod` and relative imports with the `.ts` extension (it's also bundled by Deno). Deploy functions with `--use-api`.
- **UI.** Tokens from `src/styles/app.css`; text on ember is ink, never white; honey only for XP, PRs and today's marker. shadcn/ui uses **Base UI** (`render` prop, not Radix `asChild`). Real `<button>`/`<label>`, 44 px touch targets.
- **Tests.** Vitest for domain rules and sync logic. No component or E2E tests.
- **Before pushing.** `pnpm verify` must pass (the pre-push hook runs it).
- **Secrets.** Never commit `.env*` (except `.env.example`); never prefix secrets with `VITE_`.
