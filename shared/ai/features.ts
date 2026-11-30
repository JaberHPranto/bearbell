// The features the server can run. Each has its own contract and prompt in shared/ai/features/;
// one not listed here is answered with `not_available`.

import { missedDaySpec } from './features/missed-day.ts';
import { quickLogSpec } from './features/quick-log.ts';
import { recapSpec } from './features/recap.ts';
import type { AiFeature } from './guard.ts';
import type { FeatureSpec } from './pipeline.ts';

export const FEATURE_SPECS: Partial<Record<AiFeature, FeatureSpec>> = {
  quick_log: quickLogSpec,
  missed_day: missedDaySpec,
  recap: recapSpec,
};
