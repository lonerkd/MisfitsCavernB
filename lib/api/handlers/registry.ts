// GET /api/v1/projects/{pid}/registry (BACKLOG 3.88 slice 14b): what the caller may change on a project through a
// sandbox, from the registry. A person sees every registered table (their own row security still decides each row); an
// agent sees only the tables whose write scope it holds on this project. Labels and flags only, never project data.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { openProject } from '../access';
import { fromPostgres } from '../errors';
import { take } from '../meter';
import type { Principal } from '../principal';
import { getRegistry, type RegistryTable } from '../registry';
import { NoQuery, parseId, parseQuery } from '../schemas';
import { requireScope } from '../scopes';

type Client = SupabaseClient<Database>;

export interface WritableTable {
  table: string; tool: string; label: string | null; ops: string[]; always_review: boolean; row_scoped: boolean;
  columns: Array<{ name: string; label: string | null; insertable: boolean; updatable: boolean; allowed: string[] | null }>;
}

/** The registry rows a caller may write: all of them for a person, the granted write scopes for an agent. */
export function writableFor(registry: readonly RegistryTable[], scopes: ReadonlySet<string> | null): WritableTable[] {
  return registry
    .filter((t) => !t.propose_only && (scopes === null || scopes.has(t.write_scope)))
    .map((t) => ({
      table: t.table, tool: t.tool, label: t.label, ops: t.ops, always_review: t.always_review, row_scoped: t.row_scoped,
      columns: t.columns.filter((c) => c.insertable || c.updatable)
        .map((c) => ({ name: c.name, label: c.label, insertable: c.insertable, updatable: c.updatable, allowed: c.allowed })),
    }));
}

export async function getWritable(client: Client, principal: Principal, rawPid: string, params: URLSearchParams): Promise<{ tables: WritableTable[] }> {
  requireScope(principal, 'registry.get');
  const pid = parseId(rawPid);
  parseQuery(NoQuery, params);
  await take(client, pid, 'registry.get');
  await openProject(client, principal.userId, pid, []);
  let scopes: Set<string> | null = null;
  if (principal.kind === 'agent') {
    const w = await client.rpc('agent_whoami');
    if (w.error) throw fromPostgres(w.error);
    const grants = ((w.data ?? null) as { grants?: Array<{ project_id: string; scope: string }> } | null)?.grants ?? [];
    scopes = new Set(grants.filter((g) => g.project_id === pid).map((g) => g.scope));
  }
  return { tables: writableFor(await getRegistry(client), scopes) };
}
