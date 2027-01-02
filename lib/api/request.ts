// The shared frame of a product-API route (build pack slice 2, 2.3 steps 1, 2 and 8): a request id on every answer, the
// person from the session (a bearer token is refused first), the one error shape, and the bytes sent recorded on the
// meter after the answer has gone. Handlers stay pure functions of (client, principal, input).
import { randomUUID } from 'node:crypto';
import { after, NextResponse, type NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { ApiError, asApiError } from './errors';
import { MAX_BODY_BYTES } from './limits';
import { recordBytes } from './meter';
import { agentGate, finishOf, resolveCaller } from './caller';
import type { Principal } from './principal';

type Client = SupabaseClient<Database>;
const NO_STORE = 'private, no-store';

/** Read a JSON body as text, refusing another content type (400) or more than 256 KB (413) before parsing. */
export async function readJsonBody(req: NextRequest): Promise<string> {
  const type = (req.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw new ApiError('invalid', { reason: 'content_type' });
  const declared = Number(req.headers.get('content-length') ?? '');
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) throw new ApiError('too_large', { reason: 'body', max: MAX_BODY_BYTES });
  const text = await req.text();
  if (Buffer.byteLength(text, 'utf8') > MAX_BODY_BYTES) throw new ApiError('too_large', { reason: 'body', max: MAX_BODY_BYTES });
  return text;
}

export async function apiRequest(
  req: NextRequest,
  name: string,
  // A route keyed by another id (a sandbox) names its project with a resolver, so the agent's grant on that project is
  // checked and the bytes sent are filed under it.
  projectOf: string | null | ((client: Client) => Promise<string>),
  fn: (client: Client, principal: Principal) => Promise<{ status?: number; body?: unknown }>,
): Promise<NextResponse> {
  const requestId = randomUUID();
  let finish: <T extends NextResponse>(res: T) => T = (r) => r;
  try {
    const caller = await resolveCaller(req, requestId);
    finish = caller.finish;
    const { client, principal } = caller;
    const projectId = typeof projectOf === 'function' ? await projectOf(client) : projectOf;
    await agentGate(client, principal, name, projectId);
    const out = await fn(client, principal);
    const headers = { 'X-Request-Id': requestId, 'Cache-Control': NO_STORE };
    if (out.body === undefined) return finish(new NextResponse(null, { status: out.status ?? 204, headers }));
    const text = JSON.stringify(out.body);
    after(() => recordBytes(client, projectId, Buffer.byteLength(text, 'utf8')));
    return finish(new NextResponse(text, { status: out.status ?? 200, headers: { ...headers, 'Content-Type': 'application/json' } }));
  } catch (e) {
    finish = finishOf(e) ?? finish;
    const err = asApiError(e);
    if (err.code === 'internal') console.error('api', name, requestId, e);
    const headers: Record<string, string> = { 'X-Request-Id': requestId, 'Cache-Control': NO_STORE };
    if (err.retryAfter != null) headers['Retry-After'] = String(err.retryAfter);
    return finish(NextResponse.json(err.body(), { status: err.status, headers }));
  }
}
