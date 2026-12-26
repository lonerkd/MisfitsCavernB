import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { agentGate, endpointOf } from './caller';
import { ApiError } from './errors';
import { requireScope } from './scopes';

const agent = { kind: 'agent' as const, userId: 'owner', agentId: 'agent' };
const client = (rpc = vi.fn()) => ({ rpc }) as unknown as Parameters<typeof agentGate>[0];
async function refused(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}
function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? routeFiles(p) : f === 'route.ts' ? [p] : [];
  });
}

describe('the early check for agents', () => {
  it('every product-API route names an endpoint the scope table knows', () => {
    const names = routeFiles(path.join(process.cwd(), 'app/api/v1')).flatMap((f) =>
      [...readFileSync(f, 'utf8').matchAll(/api(?:Route(?:<[^>]*>)?\(|Request\(req, )'([^']+)'/g)].map((m) => m[1]));
    expect(names.length).toBeGreaterThan(15);
    for (const n of names) expect(endpointOf(n), n).not.toBeNull();
  });

  it('an endpoint the table does not name is closed to agents, before any database call', async () => {
    const rpc = vi.fn();
    const e = await refused(agentGate(client(rpc), agent, 'something.new', null));
    expect([e.status, e.details.reason]).toEqual([403, 'missing_scope']);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('a person-only endpoint is refused before any database call', async () => {
    const rpc = vi.fn();
    for (const n of ['intake.promote', 'intake.state']) expect((await refused(agentGate(client(rpc), agent, n, null))).details.reason).toBe('people_only');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('a minted token the database refuses is 503 signing_rejected', async () => {
    const rpc = vi.fn(async () => ({ data: null, error: { code: 'PGRST301', message: 'JWSError' } }));
    const e = await refused(agentGate(client(rpc), agent, 'me', null));
    expect([e.status, e.details.reason]).toEqual([503, 'signing_rejected']);
  });

  it('a person passes without a database call', async () => {
    const rpc = vi.fn();
    await agentGate(client(rpc), { kind: 'person', userId: 'u' }, 'something.new', 'x');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('requireScope lets an agent through only where the gate decides, never on a person-only endpoint', () => {
    expect(() => requireScope(agent, 'items.list')).not.toThrow();
    expect(() => requireScope(agent, 'intake.promote')).toThrow(ApiError);
    expect(() => requireScope({ kind: 'agent' }, 'items.list')).toThrow(ApiError);
  });
});
