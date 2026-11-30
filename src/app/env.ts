import { z } from 'zod';

const envSchema = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_ANON_KEY: z
    .string()
    .min(1, 'Copy the anon key from `pnpm db:start` into .env.local'),
  /** Public half of the VAPID key pair; without it the reminders card says push isn't set up. */
  VITE_VAPID_PUBLIC_KEY: z.string().optional(),
});

const parsed = envSchema.safeParse(import.meta.env);

if (!parsed.success) {
  // Fail loudly at startup instead of with a confusing network error later.
  throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;
