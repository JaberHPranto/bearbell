import { AI_FEATURE_LABELS, AI_FEATURES } from '@shared/ai/guard.ts';
import { AI_MODELS } from '@shared/ai/models.ts';
import { useState } from 'react';
import { updateAiSettings, useAiSettings, useAiUsage } from '@/data/ai';
import { useStore } from '@/data/store-context';
import { Card } from '@/ui/card';
import { inputClass } from '@/ui/field';
import { Toggle } from '@/ui/toggle';

const money = (usd: number) => `$${usd.toFixed(usd < 1 ? 3 : 2)}`;

/** AI switches, the monthly budget and what this month has cost. */
export function AiCard() {
  const store = useStore();
  const settings = useAiSettings();
  const { usage, error } = useAiUsage(settings?.budgetUsd);
  const [budgetText, setBudgetText] = useState<string | null>(null);
  if (!settings) return null;

  const setFeature = (feature: (typeof AI_FEATURES)[number], on: boolean) =>
    updateAiSettings(store, { features: { ...settings.features, [feature]: on } });

  const commitBudget = () => {
    const value = Number(budgetText);
    setBudgetText(null);
    if (Number.isFinite(value) && value >= 0 && value <= 100)
      void updateAiSettings(store, { budgetUsd: Math.round(value * 100) / 100 });
  };

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-lg font-semibold">AI</h2>
      <p className="text-sm font-bold text-muted">
        AI only suggests. Nothing is saved until you tap to confirm, and everything works without
        it.
      </p>
      {AI_FEATURES.map((feature) => (
        <Toggle
          key={feature}
          label={AI_FEATURE_LABELS[feature]}
          checked={settings.features[feature] !== false}
          onChange={(on) => setFeature(feature, on)}
        />
      ))}
      <label className="flex items-center justify-between gap-3 text-sm font-extrabold">
        Monthly budget (USD)
        <input
          type="number"
          inputMode="decimal"
          min={0}
          max={100}
          step={0.5}
          className={`${inputClass} w-28`}
          value={budgetText ?? settings.budgetUsd}
          onChange={(e) => setBudgetText(e.target.value)}
          onBlur={commitBudget}
        />
      </label>
      {usage ? (
        <div className="flex flex-col gap-1 text-sm font-bold">
          <p className={usage.budget === 'ok' ? 'text-muted' : 'text-danger'}>
            {money(usage.costUsd)} of {money(settings.budgetUsd)} used this month ({usage.calls}{' '}
            {usage.calls === 1 ? 'call' : 'calls'})
          </p>
          {usage.budget === 'warn' && <p className="text-danger">Over 80% of the budget.</p>}
          {usage.budget === 'over' && (
            <p className="text-danger">
              Budget reached: AI is off until next month or you raise it.
            </p>
          )}
          {usage.failures.length > 0 && (
            <p className="text-muted">
              Recent failures:{' '}
              {usage.failures
                .map(
                  (f) =>
                    `${AI_FEATURE_LABELS[f.feature as keyof typeof AI_FEATURE_LABELS] ?? f.feature}${f.error ? ` (${f.error})` : ''}`,
                )
                .join(', ')}
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm font-bold text-muted">
          {error ? "Can't load this month's usage (offline?)." : 'Loading usage…'}
        </p>
      )}
      <p className="text-xs font-bold text-muted">Model: {AI_MODELS.quick_log}</p>
    </Card>
  );
}
