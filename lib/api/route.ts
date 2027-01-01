// One way to answer a product API request (build pack slice 2, 2.3): who is asking, the person's own client, the
// handler, and one response shape for success and failure, with X-Request-Id and no caching on every answer.
import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { asApiError } from './errors';
import { agentGate, finishOf, resolveCaller } from './caller';
import type { Principal } from './principal';

export interface ApiContext { client: SupabaseClient<Database>; principal: Principal; params: URLSearchParams }

type Params = Record<string, string>;

export function apiRoute<P extends Params>(name: string, fn: (ctx: ApiContext, path: P) => Promise<unknown>) {
  return async (req: NextRequest, route: { params: Promise<P> }) => {
    const requestId = randomUUID();
    const headers: Record<string, string> = { 'X-Request-Id': requestId, 'Cache-Control': 'private, no-store' };
    let finish: <T extends NextResponse>(res: T) => T = (r) => r;
    try {
      const caller = await resolveCaller(req, requestId);
      finish = caller.finish;
      // A collection route (/api/v1/projects, /api/v1/me) gets no dynamic segments, so Next passes no params at all.
      const path = ((await route?.params) ?? {}) as P;
      await agentGate(caller.client, caller.principal, name, (path as Params).pid ?? null);
      const body = await fn({ client: caller.client, principal: caller.principal, params: req.nextUrl.searchParams }, path);
      return finish(NextResponse.json(body, { headers }));
    } catch (e) {
      finish = finishOf(e) ?? finish;
      const err = asApiError(e);
      if (err.code === 'internal') console.error('api', name, requestId, e);
      if (err.retryAfter != null) headers['Retry-After'] = String(err.retryAfter);
      return finish(NextResponse.json(err.body(), { status: err.status, headers }));
    }
  };
}
