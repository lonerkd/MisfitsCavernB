// The MCP server's methods (BACKLOG 3.88 slice 13; build pack 10-13, 4.2): initialize, ping, tools/list, tools/call and
// notifications, over one request or a batch. Stateless: no session id, no stream; every answer is one JSON body. The
// caller is already an agent when this runs (app/api/mcp/route.ts resolves the token first).
import pkg from '@/package.json';
import {
  checkMessage, INVALID_PARAMS, INVALID_REQUEST, isNotification, METHOD_NOT_FOUND, parseBody, rpcError, rpcResult,
  type RpcRequest, type RpcResponse,
} from './jsonrpc';
import { CONTENT_LINE, listed, TOOLS, toolNamed, type Tool, type ToolResult } from './tools';

/** Newest first. A client asking for one of these gets it; any other gets the newest. */
export const SUPPORTED_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'] as const;
export const NEWEST_VERSION = SUPPORTED_VERSIONS[0];
/** The one version in which a JSON-RPC batch is allowed (it was taken out of the protocol after it). */
export const BATCH_VERSION = '2025-03-26';
/** The most messages one batch may hold: each is a database round trip or more, all under one minute-long session. */
export const MAX_BATCH = 20;

export const SERVER_INFO = { name: 'the-cavern', version: (pkg as { version: string }).version };
export const INSTRUCTIONS = CONTENT_LINE;

export interface McpContext {
  /** Calls one tool as the caller (lib/mcp/tools callTool bound to the agent's client). */
  callTool(tool: Tool, args: unknown): Promise<ToolResult>;
}

export function isSupportedVersion(v: string): boolean {
  return (SUPPORTED_VERSIONS as readonly string[]).includes(v);
}

async function answer(m: RpcRequest, ctx: McpContext): Promise<RpcResponse | null> {
  if (isNotification(m)) return null; // notifications/initialized, notifications/cancelled and any other: no answer
  const id = m.id ?? null;
  const params = m.params ?? {};
  switch (m.method) {
    case 'initialize': {
      const asked = typeof params.protocolVersion === 'string' ? params.protocolVersion : '';
      return rpcResult(id, {
        protocolVersion: isSupportedVersion(asked) ? asked : NEWEST_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
    }
    case 'ping':
      return rpcResult(id, {});
    case 'tools/list':
      return rpcResult(id, { tools: TOOLS.map(listed) });
    case 'tools/call': {
      const name = typeof params.name === 'string' ? params.name : '';
      const tool = toolNamed(name);
      if (!tool) return rpcError(id, INVALID_PARAMS, `Unknown tool: ${name || '(none)'}`);
      return rpcResult(id, await ctx.callTool(tool, params.arguments));
    }
    default:
      return rpcError(id, METHOD_NOT_FOUND, `Method not found: ${m.method}`);
  }
}

/** A response from the client, or a notification (no id) too broken to read: neither gets an answer. */
function silent(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const m = raw as Record<string, unknown>;
  if (!('method' in m) && ('result' in m || 'error' in m)) return true;
  return !('id' in m) && !checkMessage(raw).ok;
}

/** What the transport sends: a JSON body, or nothing (202) when every message was a notification. */
export type McpReply = { status: 200; body: RpcResponse | RpcResponse[] } | { status: 202 };

/** Handle one request body. `version` is the MCP-Protocol-Version header, already checked, or null. */
export async function handle(text: string, version: string | null, ctx: McpContext): Promise<McpReply> {
  const parsed = parseBody(text);
  if (parsed.kind === 'error') return { status: 200, body: parsed.response };
  if (parsed.kind === 'single') {
    if (silent(parsed.raw)) return { status: 202 };
    const c = checkMessage(parsed.raw);
    if (!c.ok) return { status: 200, body: c.response };
    const out = await answer(c.message, ctx);
    return out ? { status: 200, body: out } : { status: 202 };
  }
  // A client that sends no version header speaks 2025-03-26 (the header came after it), the one version with batches.
  if ((version ?? BATCH_VERSION) !== BATCH_VERSION) return { status: 200, body: rpcError(null, INVALID_REQUEST, 'batching is not supported in this version') };
  if (!parsed.raw.length) return { status: 200, body: rpcError(null, INVALID_REQUEST, 'Invalid request: empty batch') };
  if (parsed.raw.length > MAX_BATCH) return { status: 200, body: rpcError(null, INVALID_REQUEST, `Invalid request: a batch holds at most ${MAX_BATCH} messages`) };
  const out: RpcResponse[] = [];
  for (const raw of parsed.raw) {
    if (silent(raw)) continue;
    const c = checkMessage(raw);
    if (!c.ok) { out.push(c.response); continue; }
    const r = await answer(c.message, ctx); // one at a time: each call is metered on its own
    if (r) out.push(r);
  }
  return out.length ? { status: 200, body: out } : { status: 202 };
}
