// One AI request, start to finish, with every outside dependency passed in so it can be tested:
// validate input → fixed prompt (user text fenced as data) → model → parse JSON → validate
// output → one retry → give up. The model has no tools and cannot do anything but answer.
import type { z } from 'zod';

export type ChatMessage = { role: 'system' | 'user'; content: string };

export type ChatRequest = {
  model: string;
  messages: ChatMessage[];
  maxOutputTokens: number;
  timeoutMs: number;
};

export type ChatReply = { text: string; tokensIn: number; tokensOut: number; costUsd: number };

export type ChatFn = (request: ChatRequest) => Promise<ChatReply>;

/** Thrown by a ChatFn: the provider failed or ran out of time. */
export class ChatError extends Error {
  readonly code: 'timeout' | 'provider_error';
  constructor(code: 'timeout' | 'provider_error', message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

/** Everything the server decides about one feature; the phone never sees or sets any of it. */
export type FeatureSpec<I extends z.ZodType = z.ZodType, O extends z.ZodType = z.ZodType> = {
  /** Allow-listed OpenRouter model id. */
  model: string;
  maxOutputTokens: number;
  timeoutMs: number;
  input: I;
  output: O;
  /** Fixed instructions. Must never include user text. */
  system: string;
  /** The user message, built from validated input; free text goes through `fence`. */
  user: (input: z.infer<I>) => string;
};

export type Usage = { tokensIn: number; tokensOut: number; costUsd: number; latencyMs: number };

export type PipelineResult =
  | { ok: true; data: unknown; usage: Usage }
  | { ok: false; code: 'invalid_input' | 'failed'; error: string; usage: Usage };

const MAX_ATTEMPTS = 2; // the first try and one retry

/** Wraps typed or spoken text so the model reads it as data; strips anything that could close the fence. */
export function fence(text: string): string {
  const clean = text.replace(/<\/?user_text>/gi, '');
  return `<user_text>\n${clean}\n</user_text>`;
}

/** Pulls the JSON object out of a reply, tolerating a ```json fence or a sentence around it. */
export function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('no JSON object in reply');
  return JSON.parse(text.slice(start, end + 1));
}

export async function runFeature(
  spec: FeatureSpec,
  rawInput: unknown,
  chat: ChatFn,
  clock: () => number = Date.now,
): Promise<PipelineResult> {
  const usage: Usage = { tokensIn: 0, tokensOut: 0, costUsd: 0, latencyMs: 0 };
  const parsed = spec.input.safeParse(rawInput);
  if (!parsed.success) return { ok: false, code: 'invalid_input', error: 'invalid_input', usage };

  const messages: ChatMessage[] = [
    { role: 'system', content: spec.system },
    { role: 'user', content: spec.user(parsed.data) },
  ];
  const started = clock();
  let error = 'failed';

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const reply = await chat({
        model: spec.model,
        messages,
        maxOutputTokens: spec.maxOutputTokens,
        timeoutMs: spec.timeoutMs,
      });
      usage.tokensIn += reply.tokensIn;
      usage.tokensOut += reply.tokensOut;
      usage.costUsd += reply.costUsd;
      const checked = spec.output.safeParse(safeExtract(reply.text));
      if (checked.success) {
        usage.latencyMs = clock() - started;
        return { ok: true, data: checked.data, usage };
      }
      error = 'invalid_output';
    } catch (e) {
      error = e instanceof ChatError ? e.code : 'provider_error';
    }
  }
  usage.latencyMs = clock() - started;
  return { ok: false, code: 'failed', error, usage };
}

function safeExtract(text: string): unknown {
  try {
    return extractJson(text);
  } catch {
    return undefined;
  }
}
