// GET /api/v1/me (build pack slice 8, 2.3): who the API sees. People only until agents exist (slice 10 adds them).
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { fromPostgres } from '../errors';
import type { Principal } from '../principal';
import { NoQuery, parseQuery } from '../schemas';
import { requireScope } from '../scopes';

export async function getMe(client: SupabaseClient<Database>, principal: Principal, params: URLSearchParams) {
  requireScope(principal, 'me');
  parseQuery(NoQuery, params);
  const r = await client.from('profiles').select('id, username, avatar_url').eq('id', principal.userId).maybeSingle();
  if (r.error) throw fromPostgres(r.error);
  return { kind: 'person' as const, user_id: principal.userId, username: r.data?.username ?? null, avatar_url: r.data?.avatar_url ?? null };
}
