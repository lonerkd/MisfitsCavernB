// The sandbox registry as the API reads it (BACKLOG 3.88 slice 14): which tables a sandbox may write, what each takes,
// and which are seen row by row, from public.api_registry(). Read once per request (cached on the caller's client), so
// the routes never keep their own copy of what the database decides.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { fromPostgres } from './errors';

type Client = SupabaseClient<Database>;

export interface RegistryColumn { name: string; label: string | null; insertable: boolean; updatable: boolean; allowed: string[] | null }
export interface RegistryTable {
  table: string; tool: string; label: string | null; read_scope: string; write_scope: string; ops: string[];
  always_review: boolean; row_scoped: boolean; propose_only: boolean; columns: RegistryColumn[];
}

const cache = new WeakMap<object, Promise<RegistryTable[]>>();

export function getRegistry(client: Client): Promise<RegistryTable[]> {
  let p = cache.get(client);
  if (!p) {
    p = (async () => {
      const r = await client.rpc('api_registry');
      if (r.error) throw fromPostgres(r.error);
      return (r.data ?? []) as unknown as RegistryTable[];
    })();
    p.catch(() => cache.delete(client));
    cache.set(client, p);
  }
  return p;
}

/** The tables whose values a reviewer is not shown (their rows are seen one by one): field names only. */
export async function rowScopedTables(client: Client): Promise<ReadonlySet<string>> {
  return new Set((await getRegistry(client)).filter((t) => t.row_scoped).map((t) => t.table));
}
