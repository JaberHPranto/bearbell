// The only door to the language model. The phone sends a feature name and its input; this
// function decides everything else (who may call, how often, what it costs, the model, the
// prompt) and returns only data that matched the feature's contract. It has no tools and can
// change nothing: the phone shows the suggestion and saves only after a tap.
//
// Function secrets: OPENROUTER_API_KEY, ALLOWED_USER_ID, optional AI_ENABLED=false (kill switch).
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.
// The gateway checks the JWT (verify_jwt stays on); this code then checks it is the one account.

import { FEATURE_SPECS } from '@shared/ai/features.ts';
import {
  AI_LIMITS,
  checkLimits,
  dayStartUtc,
  featureEnabled,
  isAllowedUser,
  monthStartUtc,
} from '@shared/ai/guard.ts';
import { runFeature } from '@shared/ai/pipeline.ts';
import { type AiErrorCode, aiRequest } from '@shared/contracts/ai.ts';
import { createClient } from '@supabase/supabase-js';
import { openRouter } from './openrouter.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const refuse = (code: AiErrorCode, status = 200) => json({ ok: false, code }, status);

const need = (name: string): string => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing function secret ${name}`);
  return value;
};

// Identical requests a few seconds apart (a double tap, a retry) are answered from here, not
// charged twice. One entry per function instance; it forgets quickly on purpose.
const recent = new Map<string, { at: number; body: unknown }>();
const DEDUPE_MS = 30_000;

async function fingerprint(userId: string, feature: string, input: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(`${userId}|${feature}|${JSON.stringify(input)}`);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  // 1. Who is calling? A valid session for the one allowed account, nobody else.
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const url = need('SUPABASE_URL');
  const db = createClient(url, need('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false },
  });
  const { data: auth } = await db.auth.getUser(jwt);
  const userId = auth.user?.id;
  if (!isAllowedUser(userId, Deno.env.get('ALLOWED_USER_ID'))) return refuse('forbidden', 403);
  const uid = userId as string;

  // 2. What are they asking for? Only a known feature name and input of the right shape.
  const request = aiRequest.safeParse(await req.json().catch(() => null));
  if (!request.success) return refuse('invalid_input', 400);
  const { feature, input } = request.data;
  const base = FEATURE_SPECS[feature];
  if (!base) return refuse('not_available');
  // AI_MODEL swaps the model for every feature without a code change; unset uses the defaults.
  const spec = { ...base, model: Deno.env.get('AI_MODEL') || base.model };

  // 3. May it run right now? Kill switch, Settings switch, rate limits, monthly budget.
  const now = new Date();
  const [settings, usage] = await Promise.all([
    db
      .from('settings')
      .select('ai_features, ai_budget_usd')
      .eq('user_id', uid)
      .is('deleted_at', null)
      .maybeSingle(),
    db
      .from('ai_usage')
      .select('cost_usd, created_at')
      .eq('user_id', uid)
      .gte('created_at', monthStartUtc(now).toISOString()),
  ]);
  if (usage.error) return refuse('failed', 500);
  const rows = usage.data ?? [];
  const minuteAgo = now.getTime() - 60_000;
  const dayStart = dayStartUtc(now).getTime();
  const limits = checkLimits({
    enabled: Deno.env.get('AI_ENABLED') !== 'false',
    featureOn: featureEnabled(settings.data?.ai_features, feature),
    callsLastMinute: rows.filter((r) => Date.parse(r.created_at) >= minuteAgo).length,
    callsToday: rows.filter((r) => Date.parse(r.created_at) >= dayStart).length,
    monthCostUsd: rows.reduce((sum, r) => sum + Number(r.cost_usd), 0),
    budgetUsd: Number(settings.data?.ai_budget_usd ?? AI_LIMITS.defaultBudgetUsd),
  });
  if (!limits.ok) return refuse(limits.code);

  // 4. Same question a moment ago? Answer from memory.
  const key = await fingerprint(uid, feature, input);
  const cached = recent.get(key);
  if (cached && now.getTime() - cached.at < DEDUPE_MS) return json(cached.body);

  // 5. Ask the model, check the answer, log what it cost.
  const result = await runFeature(
    spec,
    input,
    openRouter(need('OPENROUTER_API_KEY'), Deno.env.get('SITE_URL') ?? url),
  );
  if (result.ok || result.code !== 'invalid_input') {
    await db.from('ai_usage').insert({
      user_id: uid,
      feature,
      model: spec.model,
      tokens_in: result.usage.tokensIn,
      tokens_out: result.usage.tokensOut,
      cost_usd: result.usage.costUsd,
      latency_ms: result.usage.latencyMs,
      ok: result.ok,
      error_code: result.ok ? null : result.error,
    });
  }
  if (!result.ok) return refuse(result.code, result.code === 'invalid_input' ? 400 : 200);

  const body = { ok: true, data: result.data, budget: limits.budget };
  recent.set(key, { at: now.getTime(), body });
  for (const [k, v] of recent) if (now.getTime() - v.at > DEDUPE_MS) recent.delete(k);
  return json(body);
});
