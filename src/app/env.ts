import { z } from 'zod';

const envSchema = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_ANON_KEY: z
    .string()
    .min(1, 'Copy the anon key from `pnpm db:start` into .env.local'),
});

const parsed = envSchema.safeParse(import.meta.env);

if (!parsed.success) {
  // Fail loudly at startup instead of with a confusing network error later.
  throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;
