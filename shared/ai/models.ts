// The only models the server may call, one per feature. The phone never names a model.
// These ids are unconfirmed defaults (see docs/concerns.md): check them against OpenRouter's
// current list before the first deploy.
import type { AiFeature } from './guard.ts';

export const AI_MODELS: Record<AiFeature, string> = {
  quick_log: 'google/gemini-2.5-flash',
  swap: 'google/gemini-2.5-flash',
  missed_day: 'google/gemini-2.5-flash',
  recap: 'google/gemini-2.5-flash',
};
