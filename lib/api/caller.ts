// Who is calling a product-API route, and the client that acts as them (BACKLOG 3.88 slice 10b). One function for both
// route frames (lib/api/route.ts and lib/api/request.ts). A bearer header means an agent and wins over a session cookie
// sent with it; no header means the signed-in person from the cookie. Either client sends the request's id to the
// database as x-cavern-request, so the event log names the request behind a change.
import type { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { routeSession } from '@/lib/supabase/route-session';
import { ApiError, fromPostgres } from './errors';
import { principalFrom, type Principal } from './principal';
import { ENDPOINT_SCOPES, PERSON_ONLY, type Endpoint } from './scopes';
import { resolveAgent } from './session';

type Client = SupabaseClient<Database>;

export interface Caller {
  principal: Principal;
  client: Client;
  /** Pass every response through: a person's refreshed session cookies reach the browser. */
  finish<T extends NextResponse>(res: T): T;
}

const keep = <T,>(r: T) => r;

export async function resolveCaller(req: NextRequest, requestId: string): Promise<Caller> {
  const auth = (req.headers.get('authorization') ?? '').trim();
  if (auth) {
    const surface = req.headers.get('x-cavern-surface');
    const headers: Record<string, string> = { 'x-cavern-request': requestId };
    if (surface) headers['x-cavern-surface'] = surface;
    const { principal, client } = await resolveAgent(auth, {}, headers);
    return { principal, client, finish: keep };
  }
  const session = await routeSession(req, { requestId });
  const principal = principalFrom(req.headers, session.userId);
  if (!session.client) throw new Error('Supabase is not configured');
  return { principal, client: session.client, finish: session.finish };
}

/**
 * The early check for an agent on a project route (build pack 10-13, 1.4). The database's own rules already narrow what an
 * agent reads and writes (the per-table agent layer); this answers before any read, so an agent learns nothing about a
 * project it holds no grant on (404) and is told which scope it lacks on one it does (403 missing_scope).
 */
export async function agentGate(client: Client, principal: Principal, name: string, projectId: string | null): Promise<void> {
  if (principal.kind !== 'agent') return;
  const endpoint = (name === 'events' ? 'events.list' : name) as Endpoint;
  if (PERSON_ONLY.has(endpoint)) throw new ApiError('forbidden', { reason: 'people_only' });
  const scope = ENDPOINT_SCOPES[endpoint];
  if (!scope || !projectId || !/^[0-9a-f-]{36}$/i.test(projectId)) return;
  const ok = await client.rpc('agent_can', { p_project: projectId, p_scope: scope });
  if (ok.error) throw fromPostgres(ok.error);
  if (ok.data) return;
  const me = await client.rpc('agent_whoami');
  if (me.error) throw fromPostgres(me.error);
  const grants = ((me.data as { grants?: Array<{ project_id: string }> } | null)?.grants ?? []);
  if (!grants.some((g) => g.project_id === projectId.toLowerCase())) throw new ApiError('not_found');
  throw new ApiError('forbidden', { reason: 'missing_scope', scope });
}
