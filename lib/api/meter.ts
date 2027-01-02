// The API meter, client side (build pack slice 2, 2.2): one call to public.api_take per request, as the person asking,
// so it can spend only their own allowance. A refusal becomes the API's 429 or 503; a meter that cannot be read is a 500.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { ApiError } from './errors';
import { METER } from './limits';

type Client = SupabaseClient<Database>;
interface Take { allowed: boolean; reason: string | null; retry_after: number | null }

export async function take(client: Client, projectId: string | null, endpoint: keyof typeof METER): Promise<void> {
  return spend(client, projectId, METER[endpoint]);
}

/** One call, no writes: for a read the MCP server makes through a handler that does not take from the meter itself. */
export async function takeCall(client: Client, projectId: string | null): Promise<void> {
  return spend(client, projectId, { calls: 1, writes: 0 });
}

async function spend(client: Client, projectId: string | null, w: { calls: number; writes: number }): Promise<void> {
  const { data, error } = await client.rpc('api_take', { p_project: projectId as string, p_calls: w.calls, p_bytes: 0, p_writes: w.writes });
  if (error) throw new ApiError('internal');
  const t = data as unknown as Take | null;
  if (t?.allowed) return;
  if (t?.reason === 'paused') throw new ApiError('paused');
  if (t?.reason === 'unauthenticated') throw new ApiError('unauthenticated', { reason: 'no_session' });
  if (t?.reason) {
    throw new ApiError('rate_limited', { reason: t.reason }, {
      retryAfter: t.retry_after ?? null,
      message: t.reason === 'minute' ? 'Too many requests this minute.' : t.reason === 'day' ? 'Too many requests today.' : undefined,
    });
  }
  throw new ApiError('internal');
}

/** Record the bytes a response sent. Never refused and never throws: it runs after the answer has gone. */
export async function recordBytes(client: Client, projectId: string | null, bytes: number): Promise<void> {
  if (!(bytes > 0)) return;
  try {
    await client.rpc('api_take', { p_project: projectId as string, p_calls: 0, p_bytes: Math.min(Math.round(bytes), 536870912), p_writes: 0 });
  } catch { /* a lost bytes record is not worth failing anything for */ }
}

/** More writes after the fact: an applied sandbox counts each row it wrote (the first was taken with the call). */
// Taken in takes of at most 100 (the meter's bound per take). A take past the minute's or the day's limit is refused and
// records nothing: the rows are already written, so the next call is the one that waits.
export async function takeWrites(client: Client, projectId: string | null, writes: number): Promise<void> {
  let left = Math.max(0, Math.floor(writes));
  while (left > 0) {
    const n = Math.min(100, left);
    left -= n;
    try {
      const r = await client.rpc('api_take', { p_project: projectId as string, p_calls: 0, p_bytes: 0, p_writes: n });
      if (r.error || (r.data as { allowed?: boolean } | null)?.allowed === false) return;
    } catch { return; /* a lost count is not worth failing the answer for */ }
  }
}
