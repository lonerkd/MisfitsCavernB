// The Cavern's MCP server (BACKLOG 3.88 slice 13; build pack 10-13, 4.2): Streamable HTTP in its stateless form, for
// Claude Code and any MCP client that sends `Authorization: Bearer cav_…`. One POST per request or batch, one JSON
// answer; no session id and no stream. Agents only: a cookie session is ignored. Where the `agents` flag cannot be on,
// the path does not exist (404), like any other unknown path.
import { randomUUID } from 'node:crypto';
import { after, NextResponse, type NextRequest } from 'next/server';
import { asApiError, ApiError } from '@/lib/api/errors';
import { recordBytes } from '@/lib/api/meter';
import { readJsonBody } from '@/lib/api/request';
import { resolveAgent } from '@/lib/api/session';
import { flagEnv, flagOn } from '@/lib/flags';
import { INTERNAL_ERROR, INVALID_REQUEST, rpcError, UNAUTHENTICATED } from '@/lib/mcp/jsonrpc';
import { handle, isSupportedVersion } from '@/lib/mcp/server';
import { callTool } from '@/lib/mcp/tools';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = 'private, no-store';

function json(body: unknown, status: number, requestId: string): NextResponse {
  return NextResponse.json(body, { status, headers: { 'X-Request-Id': requestId, 'Cache-Control': NO_STORE } });
}
const notFound = () => NextResponse.json({ error: 'Not found' }, { status: 404, headers: { 'Cache-Control': NO_STORE } });
const notAllowed = () => new NextResponse(null, { status: 405, headers: { Allow: 'POST', 'Cache-Control': NO_STORE } });

/** Whether the flag can be on for anyone here; production's `admins` is then checked per agent's owner (session.ts). */
function open(): boolean {
  return flagOn('agents', { env: flagEnv(), isAdmin: true });
}

/** A browser page on another site may not drive an agent's token here (DNS rebinding and the like). */
function foreignOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  const own = new Set([req.nextUrl.origin]);
  const app = process.env.NEXT_PUBLIC_APP_URL;
  if (app) { try { own.add(new URL(app).origin); } catch { /* a bad setting adds nothing */ } }
  return !own.has(origin);
}

function acceptsJson(req: NextRequest): boolean {
  const accept = req.headers.get('accept');
  if (!accept) return true;
  return accept.split(',').some((part) => {
    const type = part.split(';')[0].trim().toLowerCase();
    return type === 'application/json' || type === '*/*' || type === 'application/*';
  });
}

export async function POST(req: NextRequest) {
  if (!open()) return notFound();
  const requestId = randomUUID();
  if (foreignOrigin(req)) return json(rpcError(null, INVALID_REQUEST, 'Forbidden origin'), 403, requestId);
  if (!acceptsJson(req)) return json(rpcError(null, INVALID_REQUEST, 'Not acceptable: answers are application/json'), 406, requestId);
  const version = req.headers.get('mcp-protocol-version');
  if (version !== null && !isSupportedVersion(version)) {
    return json(rpcError(null, INVALID_REQUEST, `Unsupported protocol version: ${version}`), 400, requestId);
  }

  const auth = (req.headers.get('authorization') ?? '').trim();
  if (!auth) return json(rpcError(null, UNAUTHENTICATED, 'Unauthenticated', { code: 'unauthenticated', reason: 'no_token' }), 401, requestId);
  let caller: Awaited<ReturnType<typeof resolveAgent>>;
  try {
    caller = await resolveAgent(auth, {}, { 'x-cavern-request': requestId, 'x-cavern-surface': 'mcp' });
  } catch (e) {
    const err = asApiError(e);
    if (err.code === 'unauthenticated') {
      return json(rpcError(null, UNAUTHENTICATED, 'Unauthenticated', { code: 'unauthenticated', reason: err.details.reason }), 401, requestId);
    }
    if (err.code === 'internal') console.error('mcp', requestId, e);
    const res = json(rpcError(null, INTERNAL_ERROR, err.message, err.body().error), err.status, requestId);
    if (err.retryAfter != null) res.headers.set('Retry-After', String(err.retryAfter));
    return res;
  }

  let text: string;
  try {
    text = await readJsonBody(req);
  } catch (e) {
    const err = e instanceof ApiError ? e : asApiError(e);
    return json(rpcError(null, INVALID_REQUEST, err.message, err.body().error), err.status === 413 ? 413 : 400, requestId);
  }

  const { client, principal } = caller;
  const bytes: Array<[string | null, number]> = [];
  const reply = await handle(text, version, {
    callTool: (tool, args) => callTool(client, principal, tool, args, (pid, n) => { bytes.push([pid, n]); }),
  });
  if (bytes.length) after(async () => { for (const [pid, n] of bytes) await recordBytes(client, pid, n); });
  if (reply.status === 202) return new NextResponse(null, { status: 202, headers: { 'X-Request-Id': requestId, 'Cache-Control': NO_STORE } });
  return json(reply.body, 200, requestId);
}

export async function GET() {
  return open() ? notAllowed() : notFound();
}

export async function DELETE() {
  return open() ? notAllowed() : notFound();
}
