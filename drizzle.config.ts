import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './db/schema/index.ts',
  // Generated SQL goes straight into the folder the Supabase CLI applies.
  out: './supabase/migrations',
  migrations: { prefix: 'supabase' },
  // Only manage our own schema; auth/storage belong to Supabase.
  schemaFilter: ['public'],
  entities: { roles: { provider: 'supabase' } },
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
  },
  strict: true,
  verbose: true,
});
