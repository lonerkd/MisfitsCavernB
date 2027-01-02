// JSON-RPC 2.0 for the MCP server (BACKLOG 3.88 slice 13; build pack 10-13, 4.2). Pure: parse a request body into one
// message or a batch, check each message's shape, and build results and error objects. The transport
// (app/api/mcp/route.ts) and the method dispatch (lib/mcp/server.ts) sit on top.

export type RpcId = string | number;

export interface RpcRequest { jsonrpc: '2.0'; id?: RpcId; method: string; params?: Record<string, unknown> }
export interface RpcError { code: number; message: string; data?: unknown }
export type RpcResponse =
  | { jsonrpc: '2.0'; id: RpcId | null; result: unknown }
  | { jsonrpc: '2.0'; id: RpcId | null; error: RpcError };

export const PARSE_ERROR = -32700;
export const INVALID_REQUEST = -32600;
export const METHOD_NOT_FOUND = -32601;
export const INVALID_PARAMS = -32602;
export const INTERNAL_ERROR = -32603;
/** The server's own code for a caller who is not signed in (no token, a bad one, tokens off). */
export const UNAUTHENTICATED = -32001;

export function rpcResult(id: RpcId | null, result: unknown): RpcResponse {
  return { jsonrpc: '2.0', id, result };
}

export function rpcError(id: RpcId | null, code: number, message: string, data?: unknown): RpcResponse {
  return { jsonrpc: '2.0', id, error: data === undefined ? { code, message } : { code, message, data } };
}

/** A notification carries no id and gets no answer. */
export function isNotification(m: RpcRequest): boolean {
  return m.id === undefined;
}

/** One message checked: a request (or notification), or the error to answer with and the id it carried if any. */
export type Checked = { ok: true; message: RpcRequest } | { ok: false; response: RpcResponse };

const isId = (v: unknown): v is RpcId => typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v));

export function checkMessage(raw: unknown): Checked {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, response: rpcError(null, INVALID_REQUEST, 'Invalid request') };
  const m = raw as Record<string, unknown>;
  const id = 'id' in m ? m.id : undefined;
  if (id !== undefined && !isId(id)) return { ok: false, response: rpcError(null, INVALID_REQUEST, 'Invalid request: id must be a string or a number') };
  const answerId = id === undefined ? null : id;
  if (m.jsonrpc !== '2.0') return { ok: false, response: rpcError(answerId, INVALID_REQUEST, 'Invalid request: jsonrpc must be "2.0"') };
  if (typeof m.method !== 'string' || !m.method) return { ok: false, response: rpcError(answerId, INVALID_REQUEST, 'Invalid request: method is missing') };
  if (m.params !== undefined && (typeof m.params !== 'object' || m.params === null || Array.isArray(m.params))) {
    return { ok: false, response: rpcError(answerId, INVALID_PARAMS, 'Invalid params: params must be an object') };
  }
  const message: RpcRequest = { jsonrpc: '2.0', method: m.method };
  if (id !== undefined) message.id = id;
  if (m.params !== undefined) message.params = m.params as Record<string, unknown>;
  return { ok: true, message };
}

/** A body read as JSON: one message, a batch (an array, possibly empty), or a parse error. */
export type Parsed = { kind: 'single'; raw: unknown } | { kind: 'batch'; raw: unknown[] } | { kind: 'error'; response: RpcResponse };

export function parseBody(text: string): Parsed {
  let json: unknown;
  try { json = JSON.parse(text); } catch { return { kind: 'error', response: rpcError(null, PARSE_ERROR, 'Parse error') }; }
  if (Array.isArray(json)) return { kind: 'batch', raw: json };
  return { kind: 'single', raw: json };
}
