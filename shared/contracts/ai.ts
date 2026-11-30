// The envelope every AI call travels in. Feature-specific input/output contracts live next to
// their prompts in shared/ai/features/. shared/ rules: only `zod` and relative `.ts` imports.
import { z } from 'zod';
import { AI_FEATURES, AI_LIMITS, BLOCK_CODES } from '../ai/guard.ts';

export const aiRequest = z.object({
  feature: z.enum(AI_FEATURES),
  /** Checked against the feature's own input contract on the server. */
  input: z.unknown(),
});
export type AiRequest = z.infer<typeof aiRequest>;

export const AI_ERROR_CODES = [
  ...BLOCK_CODES,
  'forbidden',
  'invalid_input',
  'not_available',
  'failed',
] as const;
export type AiErrorCode = (typeof AI_ERROR_CODES)[number];

export const aiResponse = z.discriminatedUnion('ok', [
  z.object({
    ok: z.literal(true),
    data: z.unknown(),
    budget: z.enum(['ok', 'warn']),
  }),
  z.object({
    ok: z.literal(false),
    code: z.enum(AI_ERROR_CODES),
  }),
]);
export type AiResponse = z.infer<typeof aiResponse>;

/** Free text the phone sends to be parsed: one string, length-capped. */
export const aiText = z.string().trim().min(1).max(AI_LIMITS.maxInputChars);
