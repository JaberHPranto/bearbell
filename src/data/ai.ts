import { AI_LIMITS, type AiFeature, budgetState, monthStartUtc } from '@shared/ai/guard.ts';
import { type AiErrorCode, aiResponse } from '@shared/contracts/ai.ts';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useState } from 'react';
import type { z } from 'zod';
import type { UserStore } from './store';
import { useStore } from './store-context';
import { supabase } from './supabase';

export type AiResult<T> =
  | { ok: true; data: T; budget: 'ok' | 'warn' }
  | { ok: false; code: AiErrorCode | 'offline' };

/**
 * Asks the `ai` function. The phone names a feature and sends its input; the server picks the
 * model and prompt. The answer is checked again here against the feature's contract, and
 * nothing is saved from it: callers show it and wait for a tap.
 */
export async function askAi<O extends z.ZodType>(
  feature: AiFeature,
  input: unknown,
  output: O,
): Promise<AiResult<z.infer<O>>> {
  const { data, error } = await supabase.functions.invoke('ai', { body: { feature, input } });
  if (error) {
    // A non-2xx reply still carries our { ok: false, code } body; a network failure does not.
    const body = await readBody((error as { context?: unknown }).context);
    return { ok: false, code: body ?? 'offline' };
  }
  const envelope = aiResponse.safeParse(data);
  if (!envelope.success) return { ok: false, code: 'failed' };
  if (!envelope.data.ok) return { ok: false, code: envelope.data.code };
  const checked = output.safeParse(envelope.data.data);
  if (!checked.success) return { ok: false, code: 'failed' };
  return { ok: true, data: checked.data, budget: envelope.data.budget };
}

async function readBody(context: unknown): Promise<AiErrorCode | null> {
  if (!(context instanceof Response)) return null;
  const parsed = aiResponse.safeParse(await context.json().catch(() => null));
  return parsed.success && !parsed.data.ok ? parsed.data.code : null;
}

/** What each refusal means in a sentence for the person using the app. */
export const AI_ERROR_TEXT: Record<AiErrorCode | 'offline', string> = {
  disabled: 'AI is switched off on the server.',
  feature_off: 'This AI feature is switched off in Profile › AI.',
  rate_minute: 'Too many AI requests in a minute. Try again shortly.',
  rate_day: 'Daily AI limit reached. It resets tomorrow.',
  budget: "This month's AI budget is used up. Raise it in Profile › AI or wait for next month.",
  forbidden: 'This account is not allowed to use AI.',
  invalid_input: "That didn't look right. Try rephrasing.",
  not_available: "This AI feature isn't available yet.",
  failed: "The AI didn't give a usable answer. You can still do it by hand.",
  offline: "You're offline, so AI isn't available. You can still do it by hand.",
};

export type AiSettings = {
  features: Partial<Record<AiFeature, boolean>>;
  budgetUsd: number;
};

export function useAiSettings(): AiSettings | undefined {
  const { db, userId } = useStore();
  return useLiveQuery(async () => {
    const s = await db.settings.get(userId);
    if (!s) return undefined;
    return { features: s.aiFeatures ?? {}, budgetUsd: s.aiBudgetUsd ?? AI_LIMITS.defaultBudgetUsd };
  }, [db, userId]);
}

export async function updateAiSettings(store: UserStore, changes: Partial<AiSettings>) {
  const current = await store.db.settings.get(store.userId);
  if (!current) return;
  await store.save('settings', [
    {
      ...current,
      ...(changes.features && { aiFeatures: changes.features }),
      ...(changes.budgetUsd !== undefined && { aiBudgetUsd: changes.budgetUsd }),
    },
  ]);
}

export type AiUsageSummary = {
  costUsd: number;
  calls: number;
  budget: 'ok' | 'warn' | 'over';
  failures: Array<{ at: string; feature: string; error: string | null }>;
};

/** This month's spend and the last few failures, read from the server's usage log. */
export function useAiUsage(budgetUsd: number | undefined) {
  const [usage, setUsage] = useState<AiUsageSummary | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    const { data, error: e } = await supabase
      .from('ai_usage')
      .select('feature, cost_usd, ok, error_code, created_at')
      .gte('created_at', monthStartUtc(new Date()).toISOString())
      .order('created_at', { ascending: false });
    if (e || !data) {
      setError(true);
      return;
    }
    setError(false);
    const costUsd = data.reduce((sum, r) => sum + Number(r.cost_usd), 0);
    const budget = budgetUsd ?? AI_LIMITS.defaultBudgetUsd;
    setUsage({
      costUsd,
      calls: data.length,
      budget: costUsd >= budget ? 'over' : budgetState(costUsd, budget),
      failures: data
        .filter((r) => !r.ok)
        .slice(0, 3)
        .map((r) => ({ at: r.created_at, feature: r.feature, error: r.error_code })),
    });
  }, [budgetUsd]);

  useEffect(() => {
    void load();
  }, [load]);

  return { usage, error, reload: load };
}
