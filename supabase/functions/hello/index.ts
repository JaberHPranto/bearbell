// M0 spike: proves a function can import shared/ contracts (via deno.json) and that
// `supabase functions deploy --use-api` bundles files outside supabase/.
// The gateway verifies the caller's JWT before this code runs (verify_jwt defaults to true).
import { pingRequest, pingResponse } from '@shared/contracts/ping.ts';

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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const input = pingRequest.safeParse(await req.json().catch(() => null));
  if (!input.success) return json({ error: 'invalid_input' }, 400);

  const output = pingResponse.parse({
    reply: `pong: ${input.data.message}`,
    at: new Date().toISOString(),
  });
  return json(output);
});
