// The features the server can run. Each one is added with its own contract and prompt
// (quick_log, swap, missed_day, recap); until then the function answers `not_available`.
import type { AiFeature } from './guard.ts';
import type { FeatureSpec } from './pipeline.ts';

export const FEATURE_SPECS: Partial<Record<AiFeature, FeatureSpec>> = {};
