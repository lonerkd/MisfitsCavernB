import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { asApiError } from '@/lib/api/errors';
import { listEvents } from '@/lib/api/handlers/events';
import { principalFrom } from '@/lib/api/principal';
import { routeSession } from '@/lib/supabase/route-session';

// The project event log for its shapers (BACKLOG 3.88, slice 3). People only, under their own session; see
// lib/api/handlers/events.ts for the two modes and .cavern-intelligence/tools-and-access.md "The product API (v1)".
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, ctx: { params: Promise<{ pid: string }> }) {
  const requestId = randomUUID();
  const session = await routeSession(req);
  try {
    const principal = principalFrom(req.headers, session.userId);
    if (!session.client) throw new Error('Supabase is not configured');
    const body = await listEvents(session.client, principal, (await ctx.params).pid, req.nextUrl.searchParams);
    return session.finish(NextResponse.json(body, { headers: { 'X-Request-Id': requestId, 'Cache-Control': 'private, no-store' } }));
  } catch (e) {
    const err = asApiError(e);
    if (err.code === 'internal') console.error('api events', requestId, e);
    const headers: Record<string, string> = { 'X-Request-Id': requestId, 'Cache-Control': 'private, no-store' };
    if (err.retryAfter != null) headers['Retry-After'] = String(err.retryAfter);
    return session.finish(NextResponse.json(err.body(), { status: err.status, headers }));
  }
}
