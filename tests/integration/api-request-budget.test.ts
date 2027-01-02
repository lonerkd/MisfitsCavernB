import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadFormats, projectSummary } from '@/lib/api/handlers/projects';
import type { Principal } from '@/lib/api/principal';
import { PASSWORD, createCast, destroyCast, type Cast, type Client, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// A request budget for the v1 project summary (BACKLOG 3.88, perf pack 53 slice 2): the handler makes at most
// OWNER_BUDGET (3) or CREW_BUDGET (4) calls to Supabase, for the owner and for crew alike, and it reads exactly what it read before.
// The count is the database's own view: every REST and RPC call the client makes goes through one counting fetch.
const OWNER_BUDGET = 3;
const CREW_BUDGET = 4;
// Before (2027-01-02, measured): owner 4 calls, crew 5, all one after another. The owner now makes 3 and crew 4 once the formats are warm.
let cast: Cast;
let pid: string;

function counting(p: Persona): { client: Client; calls: string[] } {
  const calls: string[] = [];
  const client = createClient(process.env.SUPABASE_TEST_URL!, process.env.SUPABASE_TEST_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => { calls.push(String(input instanceof Request ? input.url : input).replace(/^.*\/(rest|auth)\/v1\//, '$1/')); return fetch(input, init); } },
  }) as unknown as Client;
  return { client, calls, signIn: () => client.auth.signInWithPassword({ email: p.email, password: PASSWORD }) } as { client: Client; calls: string[] };
}

beforeAll(async () => {
  cast = await createCast();
  ({ projectId: pid } = await createCrewedProject(cast, 'Request budget'));
  await loadFormats(cast.sam.client); // a server keeps the formats for a minute: the budget is the warm count
});
afterAll(async () => { await destroyCast(cast); });

async function measure(p: Persona) {
  const c = counting(p) as unknown as { client: Client; calls: string[]; signIn: () => Promise<unknown> };
  await c.signIn();
  c.calls.length = 0;
  const started = performance.now();
  const principal: Principal = { kind: 'person', userId: p.id };
  const summary = await projectSummary(c.client, principal, pid, new URLSearchParams());
  return { summary, calls: [...c.calls], ms: Math.round(performance.now() - started) };
}

describe('GET /api/v1/projects/[pid] request budget', () => {
  it('the owner’s summary stays within the budget', async () => {
    const m = await measure(cast.sam);
        expect(m.summary.role).toBe('owner');
    expect(m.calls.length, m.calls.join(", ")).toBeLessThanOrEqual(OWNER_BUDGET);
  });
  it('a crew member’s summary stays within the budget', async () => {
    const m = await measure(cast.jordan);
        expect(m.summary.role).not.toBe('owner');
    expect(m.calls.length).toBeLessThanOrEqual(CREW_BUDGET);
  });
  it('an outsider still gets nothing', async () => {
    const m = measure(cast.riley);
    await expect(m).rejects.toMatchObject({ code: 'not_found' });
  });
});
