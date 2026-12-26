// One way to answer a product API request (build pack slice 2, 2.3): who is asking, the person's own client, the
// handler, and one response shape for success and failure, with X-Request-Id and no caching on every answer.
import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { routeSession } from '@/lib/supabase/route-session';
import { asApiError } from './errors';
import { principalFrom, type Principal } from './principal';

export interface ApiContext { client: SupabaseClient<Database>; principal: Principal; params: URLSearchParams }

type Params = Record<string, string>;

export function apiRoute<P extends Params>(name: string, fn: (ctx: ApiContext, path: P) => Promise<unknown>) {
  return async (req: NextRequest, route: { params: Promise<P> }) => {
    const requestId = randomUUID();
    const session = await routeSession(req);
    const headers: Record<string, string> = { 'X-Request-Id': requestId, 'Cache-Control': 'private, no-store' };
    try {
      const principal = principalFrom(req.headers, session.userId);
      if (!session.client) throw new Error('Supabase is not configured');
      const body = await fn({ client: session.client, principal, params: req.nextUrl.searchParams }, await route.params);
      return session.finish(NextResponse.json(body, { headers }));
    } catch (e) {
      const err = asApiError(e);
      if (err.code === 'internal') console.error('api', name, requestId, e);
      if (err.retryAfter != null) headers['Retry-After'] = String(err.retryAfter);
      return session.finish(NextResponse.json(err.body(), { status: err.status, headers }));
    }
  };
}
