import type { NextRequest } from 'next/server';
import { ApiError } from '@/lib/api/errors';
import { unfurlIntake } from '@/lib/api/handlers/unfurl';
import { apiRequest } from '@/lib/api/request';
import { linkDetails } from '@/lib/integrations/link-details';
import { fetchPublicPage } from '@/lib/integrations/safe-fetch';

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

/** The body is optional: nothing, or `{}`. */
async function readBody(req: NextRequest): Promise<unknown> {
  const text = await req.text();
  if (text.length > MAX_BODY) throw new ApiError('too_large', { reason: 'body', max: MAX_BODY });
  if (!text.trim()) return {};
  try { return JSON.parse(text); } catch { throw new ApiError('invalid', { reason: 'bad_json', path: 'body' }); }
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ pid: string; id: string }> }) {
  const { pid, id } = await ctx.params;
  return apiRequest(req, 'intake.unfurl', pid, async (client, principal) => ({
    body: await unfurlIntake(client, principal, pid, id, await readBody(req), {
      linkDetails: (url) => linkDetails(url, { fetchText, fetchPage: (u) => fetchPublicPage(u, { userAgent: UA }) }),
    }),
  }));
}
