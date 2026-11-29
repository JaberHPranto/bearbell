import { describe, expect, it } from 'vitest';
import { pingRequest, pingResponse } from './ping.ts';

describe('ping contract', () => {
  it('trims and bounds the message', () => {
    expect(pingRequest.parse({ message: '  hi  ' })).toEqual({ message: 'hi' });
    expect(pingRequest.safeParse({ message: '   ' }).success).toBe(false);
    expect(pingRequest.safeParse({ message: 'x'.repeat(101) }).success).toBe(false);
  });

  it('requires an ISO timestamp in the reply', () => {
    expect(pingResponse.safeParse({ reply: 'pong', at: 'yesterday' }).success).toBe(false);
    expect(pingResponse.safeParse({ reply: 'pong', at: '2026-12-01T10:00:00Z' }).success).toBe(
      true,
    );
  });
});
