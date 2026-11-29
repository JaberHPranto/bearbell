// Contract for the M0 `hello` Edge Function spike. Proves that one zod file is shared by the
// app (via the @shared alias) and by Deno (via the function's deno.json import map).
// shared/ rules: import only `zod` and relative paths WITH the .ts extension (Deno needs it).
import { z } from 'zod';

export const pingRequest = z.object({
  message: z.string().trim().min(1).max(100),
});

export const pingResponse = z.object({
  reply: z.string(),
  at: z.iso.datetime(),
});

export type PingRequest = z.infer<typeof pingRequest>;
export type PingResponse = z.infer<typeof pingResponse>;
