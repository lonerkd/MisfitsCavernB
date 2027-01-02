import { describe, expect, it, vi } from 'vitest';
import { handle, MAX_BATCH, NEWEST_VERSION } from './server';
import { CONTENT_LINE, TOOLS, listed, type ToolResult } from './tools';
import { INVALID_PARAMS, INVALID_REQUEST, METHOD_NOT_FOUND, PARSE_ERROR } from './jsonrpc';

const ok: ToolResult = { content: [{ type: 'text', text: '{}' }], structuredContent: {}, isError: false };
const ctx = (call = vi.fn(async () => ok)) => ({ callTool: call });
const req = (method: string, params?: unknown, id: number | string = 1) =>
  JSON.stringify({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) });
const note = (method: string) => JSON.stringify({ jsonrpc: '2.0', method });
const body = (r: Awaited<ReturnType<typeof handle>>) => (r.status === 200 ? r.body : null) as any;

describe('the MCP server', () => {
  it('answers initialize with the version the client asked for when it is supported', async () => {
    const r = body(await handle(req('initialize', { protocolVersion: '2025-06-18' }), null, ctx()));
    expect(r.result.protocolVersion).toBe('2025-06-18');
    expect(r.result.capabilities).toEqual({ tools: { listChanged: false } });
    expect(r.result.serverInfo.name).toBe('the-cavern');
    expect(r.result.instructions).toBe(CONTENT_LINE);
  });

  it('falls back to the newest version it knows', async () => {
    expect(body(await handle(req('initialize', { protocolVersion: '2024-01-01' }), null, ctx())).result.protocolVersion).toBe(NEWEST_VERSION);
  });

  it('answers a notification with 202 and no body', async () => {
    expect(await handle(note('notifications/initialized'), null, ctx())).toEqual({ status: 202 });
  });

  it('answers an unknown method with -32601 and unreadable JSON with -32700', async () => {
    expect(body(await handle(req('resources/list'), null, ctx())).error.code).toBe(METHOD_NOT_FOUND);
    expect(body(await handle('{not json', null, ctx())).error.code).toBe(PARSE_ERROR);
    expect(body(await handle(JSON.stringify({ jsonrpc: '1.0', id: 1, method: 'ping' }), null, ctx())).error.code).toBe(INVALID_REQUEST);
  });

  it('refuses a batch outside 2025-03-26 and answers each call in one on 2025-03-26', async () => {
    const batch = `[${req('ping', undefined, 1)},${req('ping', undefined, 2)},${note('notifications/initialized')}]`;
    const refused = body(await handle(batch, '2025-06-18', ctx()));
    expect(refused.error).toMatchObject({ code: INVALID_REQUEST, message: 'batching is not supported in this version' });
    const answered = body(await handle(batch, '2025-03-26', ctx()));
    expect(answered.map((x: { id: number }) => x.id)).toEqual([1, 2]);
  });

  it('takes a batch with no version header as 2025-03-26, and refuses one over the cap', async () => {
    const two = `[${req('ping', undefined, 1)},${req('ping', undefined, 2)}]`;
    expect(body(await handle(two, null, ctx())).map((x: { id: number }) => x.id)).toEqual([1, 2]);
    const many = `[${Array.from({ length: MAX_BATCH + 1 }, (_, i) => req('ping', undefined, i)).join(',')}]`;
    expect(body(await handle(many, '2025-03-26', ctx())).error.code).toBe(INVALID_REQUEST);
  });

  it('answers a response from the client, and a broken notification, with 202 and nothing', async () => {
    expect(await handle(JSON.stringify({ jsonrpc: '2.0', id: 5, result: {} }), null, ctx())).toEqual({ status: 202 });
    expect(await handle(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/x', params: [] }), null, ctx())).toEqual({ status: 202 });
  });

  it('calls a known tool with its arguments and refuses an unknown one with -32602', async () => {
    const call = vi.fn(async () => ok);
    const r = body(await handle(req('tools/call', { name: 'cavern_whoami', arguments: {} }), null, ctx(call)));
    expect(r.result).toEqual(ok);
    expect(call).toHaveBeenCalledWith(TOOLS.find((t) => t.name === 'cavern_whoami'), {});
    expect(body(await handle(req('tools/call', { name: 'cavern_grant_agent' }), null, ctx())).error.code).toBe(INVALID_PARAMS);
  });

  it('lists every tool with its schema and annotations', async () => {
    const r = body(await handle(req('tools/list'), null, ctx()));
    expect(r.result.tools).toHaveLength(TOOLS.length);
    for (const t of r.result.tools) {
      expect(t.inputSchema.type).toBe('object');
      expect(t.inputSchema.$schema).toBeUndefined();
      expect(typeof t.annotations.readOnlyHint).toBe('boolean');
    }
    expect(r.result.tools).toEqual(TOOLS.map(listed));
  });
});
