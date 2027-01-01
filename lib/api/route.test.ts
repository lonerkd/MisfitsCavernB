import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ agentGate: vi.fn(async () => undefined) }));
vi.mock('./caller', () => ({
  resolveCaller: vi.fn(async () => ({ client: {}, principal: { kind: 'person', userId: 'u1' }, finish: (r: unknown) => r })),
  agentGate: mocks.agentGate,
  finishOf: () => null,
}));

import { apiRoute } from './route';

describe('apiRoute', () => {
  it('passes an empty path for a collection route (Next sends no params)', async () => {
    const fn = vi.fn(async (_ctx: unknown, path: Record<string, never>) => ({ path, ok: true }));
    const GET = apiRoute<Record<string, never>>('projects.list', fn);
    const res = await (GET as unknown as (req: NextRequest) => Promise<Response>)(new NextRequest('http://localhost/api/v1/projects?limit=200'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ path: {}, ok: true });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(mocks.agentGate).toHaveBeenCalledWith(expect.anything(), { kind: 'person', userId: 'u1' }, 'projects.list', null);
  });

  it('passes the dynamic params through and hands the project id to the agent gate', async () => {
    const fn = vi.fn(async (_ctx: unknown, path: { pid: string }) => ({ path }));
    const GET = apiRoute<{ pid: string }>('project.summary', fn);
    const res = await (GET as unknown as (req: NextRequest, route: { params: Promise<{ pid: string }> }) => Promise<Response>)(
      new NextRequest('http://localhost/api/v1/projects/p1'),
      { params: Promise.resolve({ pid: 'p1' }) },
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ path: { pid: 'p1' } });
    expect(mocks.agentGate).toHaveBeenLastCalledWith(expect.anything(), { kind: 'person', userId: 'u1' }, 'project.summary', 'p1');
  });
});
