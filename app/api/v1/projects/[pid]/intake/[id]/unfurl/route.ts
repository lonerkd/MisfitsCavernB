import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { asApiError, ApiError } from '@/lib/api/errors';
import { unfurlIntake } from '@/lib/api/handlers/unfurl';
import { principalFrom } from '@/lib/api/principal';
import { linkDetails } from '@/lib/integrations/link-details';
import { fetchPublicPage } from '@/lib/integrations/safe-fetch';
import { routeSession } from '@/lib/supabase/route-session';

// A kept link's details, fetched once (BACKLOG 3.88, slice 6). People only, under their own session; see lib/api/handlers/unfurl.ts.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UA = 'MisfitsCavern/1.0 (link-details; +https://misfitscavern.com)';
const MAX_BODY = 4096;
const MAX_TEXT = 2_000_000;

async function fetchText(url: string, accept: string): Promise<string | null> {
  try {
    const res = await fetch(url, { headers: { Accept: accept, 'User-Agent': 'MisfitsCavern/1.0 (link-details)' }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const text = await res.text();
    return text.length > MAX_TEXT ? null : text;
  } catch {
    return null;
  }
}

async function readBody(req: NextRequest): Promise<unknown> {
  const text = await req.text();
  if (text.length > MAX_BODY) throw new ApiError('too_large');
  if (!text.trim()) return {};
  try { return JSON.parse(text); } catch { throw new ApiError('invalid', { reason: 'bad_json', path: 'body' }); }
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ pid: string; id: string }> }) {
  const requestId = randomUUID();
  const session = await routeSession(req);
  const headers: Record<string, string> = { 'X-Request-Id': requestId, 'Cache-Control': 'private, no-store' };
  try {
    const principal = principalFrom(req.headers, session.userId);
    if (!session.client) throw new Error('Supabase is not configured');
    const { pid, id } = await ctx.params;
    const body = await unfurlIntake(session.client, principal, pid, id, await readBody(req), {
      linkDetails: (url) => linkDetails(url, { fetchText, fetchPage: (u) => fetchPublicPage(u, { userAgent: UA }) }),
    });
    return session.finish(NextResponse.json(body, { headers }));
  } catch (e) {
    const err = asApiError(e);
    if (err.code === 'internal') console.error('api unfurl', requestId, e);
    if (err.retryAfter != null) headers['Retry-After'] = String(err.retryAfter);
    return session.finish(NextResponse.json(err.body(), { status: err.status, headers }));
  }
}
