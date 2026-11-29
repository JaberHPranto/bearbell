import { type PingResponse, pingRequest, pingResponse } from '@shared/contracts/ping.ts';
import { supabase } from './supabase';

/** M0 spike: calls the `hello` Edge Function. Input and output are checked with the same contract. */
export async function ping(message: string): Promise<PingResponse> {
  const body = pingRequest.parse({ message });
  const { data, error } = await supabase.functions.invoke('hello', { body });
  if (error) throw error;
  return pingResponse.parse(data);
}
