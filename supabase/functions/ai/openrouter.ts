// The one place that talks to OpenRouter: model, messages and limits in, text and cost out.
// A bring-your-own-key option later only needs another function with the same shape.
import { ChatError, type ChatFn } from '@shared/ai/pipeline.ts';

const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';

type OpenRouterReply = {
  choices?: Array<{ message?: { content?: string | null } }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
};

export function openRouter(apiKey: string, siteUrl: string): ChatFn {
  return async ({ model, messages, maxOutputTokens, timeoutMs }) => {
    let res: Response;
    try {
      res = await fetch(ENDPOINT, {
        method: 'POST',
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': siteUrl,
          'X-Title': 'Bearbell',
        },
        body: JSON.stringify({
          model,
          messages,
          max_tokens: maxOutputTokens,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          // Prefer providers that don't keep prompts or train on them; no fallback to ones that do.
          provider: { data_collection: 'deny' },
          usage: { include: true },
        }),
      });
    } catch (e) {
      const timedOut =
        e instanceof DOMException && (e.name === 'TimeoutError' || e.name === 'AbortError');
      throw new ChatError(timedOut ? 'timeout' : 'provider_error');
    }
    if (!res.ok) throw new ChatError('provider_error', `status ${res.status}`);
    const body = (await res.json().catch(() => null)) as OpenRouterReply | null;
    const text = body?.choices?.[0]?.message?.content;
    if (typeof text !== 'string') throw new ChatError('provider_error', 'empty reply');
    return {
      text,
      tokensIn: body?.usage?.prompt_tokens ?? 0,
      tokensOut: body?.usage?.completion_tokens ?? 0,
      costUsd: body?.usage?.cost ?? 0,
    };
  };
}
