// GET /api/v1/me (build pack slice 8, 2.3; slice 10b): who the API sees: a person, or an agent with its owner and grants.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { ApiError, fromPostgres } from '../errors';
import type { Principal } from '../principal';
import { NoQuery, parseQuery } from '../schemas';
import { requireScope } from '../scopes';

export async function getMe(client: SupabaseClient<Database>, principal: Principal, params: URLSearchParams) {
  requireScope(principal, 'me');
  parseQuery(NoQuery, params);
  const r = await client.from('profiles').select('id, username, avatar_url').eq('id', principal.userId).maybeSingle();
  if (r.error) throw fromPostgres(r.error);
  const person = { user_id: principal.userId, username: r.data?.username ?? null, avatar_url: r.data?.avatar_url ?? null };
  if (principal.kind === 'person') return { kind: 'person' as const, ...person };
  const w = await client.rpc('agent_whoami');
  if (w.error) throw fromPostgres(w.error);
  const me = (w.data ?? null) as { id: string; name: string; kind: string; expires_at: string; grants: Array<{ project_id: string; scope: string; apply_mode: string }> } | null;
  if (!me) throw new ApiError('unauthenticated', { reason: 'invalid_token' });
  const { grants, ...agent } = me;
  return { kind: 'agent' as const, ...person, agent, grants };
}
