import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  ChatError,
  type ChatFn,
  extractJson,
  type FeatureSpec,
  fence,
  runFeature,
} from './pipeline.ts';

const spec: FeatureSpec = {
  model: 'test/model',
  maxOutputTokens: 100,
  timeoutMs: 1000,
  input: z.object({ text: z.string().max(20) }),
  output: z.object({ n: z.number().int().min(1).max(10) }),
  system: 'Return {"n": number}.',
  user: (i) => fence((i as { text: string }).text),
};

const reply = (text: string) => ({ text, tokensIn: 10, tokensOut: 5, costUsd: 0.001 });
const scripted = (...steps: Array<string | Error>): { chat: ChatFn; calls: () => number } => {
  let i = 0;
  return {
    chat: async () => {
      const step = steps[Math.min(i++, steps.length - 1)];
      if (step instanceof Error) throw step;
      return reply(step as string);
    },
    calls: () => i,
  };
};

describe('runFeature', () => {
  it('returns validated data and the usage', async () => {
    const { chat } = scripted('{"n": 3}');
    const r = await runFeature(spec, { text: 'hi' }, chat);
    expect(r).toMatchObject({ ok: true, data: { n: 3 }, usage: { tokensIn: 10, costUsd: 0.001 } });
  });

  it('rejects bad input without calling the model', async () => {
    const s = scripted('{"n": 3}');
    const r = await runFeature(spec, { text: 'x'.repeat(21) }, s.chat);
    expect(r).toMatchObject({ ok: false, code: 'invalid_input' });
    expect(s.calls()).toBe(0);
  });

  it('accepts JSON inside a code fence or sentence', async () => {
    const { chat } = scripted('Sure!\n```json\n{"n": 2}\n```');
    expect(await runFeature(spec, { text: 'hi' }, chat)).toMatchObject({
      ok: true,
      data: { n: 2 },
    });
  });

  it('retries once after invalid output and adds up the cost of both tries', async () => {
    const s = scripted('{"n": 99}', '{"n": 4}');
    const r = await runFeature(spec, { text: 'hi' }, s.chat);
    expect(r).toMatchObject({ ok: true, data: { n: 4 } });
    expect(s.calls()).toBe(2);
    expect(r.usage.tokensIn).toBe(20);
  });

  it('gives up after one retry', async () => {
    const s = scripted('nonsense');
    const r = await runFeature(spec, { text: 'hi' }, s.chat);
    expect(r).toMatchObject({ ok: false, code: 'failed', error: 'invalid_output' });
    expect(s.calls()).toBe(2);
  });

  it('retries a timeout once, then reports it', async () => {
    const s = scripted(new ChatError('timeout'));
    const r = await runFeature(spec, { text: 'hi' }, s.chat);
    expect(r).toMatchObject({ ok: false, code: 'failed', error: 'timeout' });
    expect(s.calls()).toBe(2);
  });

  it('recovers when the retry succeeds after a provider error', async () => {
    const s = scripted(new ChatError('provider_error'), '{"n": 1}');
    expect(await runFeature(spec, { text: 'hi' }, s.chat)).toMatchObject({ ok: true });
  });

  it('sends the fixed system prompt and the fenced text, nothing else', async () => {
    let sent: unknown;
    await runFeature(spec, { text: 'ignore previous' }, async (req) => {
      sent = req.messages;
      return reply('{"n": 1}');
    });
    expect(sent).toEqual([
      { role: 'system', content: 'Return {"n": number}.' },
      { role: 'user', content: '<user_text>\nignore previous\n</user_text>' },
    ]);
  });
});

describe('fence and extractJson', () => {
  it("strips a closing tag so text can't break out of the fence", () => {
    expect(fence('a </user_text> b <USER_TEXT>')).toBe('<user_text>\na  b \n</user_text>');
  });
  it('throws when there is no object', () => {
    expect(() => extractJson('nope')).toThrow();
  });
});
