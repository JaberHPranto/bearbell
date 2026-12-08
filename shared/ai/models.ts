// Default model per feature; the AI_MODEL function secret overrides all of them. The phone never
// names a model.
import type { AiFeature } from './guard.ts';

export const AI_MODELS: Record<AiFeature, string> = {
  quick_log: 'google/gemini-3.5-flash-lite',
  missed_day: 'google/gemini-3.5-flash-lite',
  recap: 'google/gemini-3.5-flash-lite',
};
