import { createHash, randomBytes, randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { forgetSigningKey } from '@/lib/api/session';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// The MCP server end to end (BACKLOG 3.88 slice 13; build pack 10-13, 4.4): real agent tokens signed with the local
// stack's development secret, sent to the route itself. Sam owns the project and makes the agents.
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: (fn: () => unknown) => { void fn(); } }));

const SECRET = process.env.SUPABASE_TEST_JWT_SECRET || 'super-secret-jwt-token-with-at-least-32-characters-long';
const ALPHA = 'abcdefghijklmnopqrstuvwxyz0123456789';
let cast: Cast;
let pid: string;
let db: pg.Client;
let POST: (req: NextRequest) => Promise<Response>;
let GET: () => Promise<Response>;
const saved: Record<string, string | undefined> = {};

async function tokenFor(owner: Persona, name: string, scopes: string[], mode: 'review' | 'direct' = 'review') {
  const prefix = `cav_${Array.from(randomBytes(8), (b) => ALPHA[b % 36]).join('')}`;
  const token = `${prefix}_${randomBytes(32).toString('base64url')}`;
  const hash = createHash('sha256').update(token, 'utf8').digest('hex');
  const r = await owner.client.rpc('agent_register', { p_name: name, p_kind: 'mcp', p_prefix: prefix, p_hash: hash, p_days: 30 });
  expect(r.error).toBeNull();
  for (const scope of scopes) {
    const g = await owner.client.rpc('agent_grant', { p_agent: r.data as string, p_project: pid, p_scope: scope, p_apply_mode: mode });
    expect(g.error).toBeNull();
  }
  return { token, agentId: r.data as string };
}

let next = 1;
function rpc(token: string | null, method: string, params?: unknown, headers: Record<string, string> = {}) {
  const h: Record<string, string> = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers };
  if (token) h.authorization = `Bearer ${token}`;
  return POST(new NextRequest('http://localhost:3000/api/mcp', { method: 'POST', headers: h, body: JSON.stringify({ jsonrpc: '2.0', id: next++, method, params }) }));
}
async function call(token: string, name: string, args: unknown = {}) {
  const res = await rpc(token, 'tools/call', { name, arguments: args });
  expect(res.status).toBe(200);
  return (await res.json()).result as { isError: boolean; structuredContent: Record<string, any> };
}

beforeAll(async () => {
  for (const k of ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_JWT_SECRET', 'VERCEL_ENV', 'NEXT_PUBLIC_VERCEL_ENV']) saved[k] = process.env[k];
  process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.SUPABASE_TEST_URL;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY;
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_TEST_SERVICE_KEY;
  process.env.SUPABASE_JWT_SECRET = SECRET;
  delete process.env.VERCEL_ENV; delete process.env.NEXT_PUBLIC_VERCEL_ENV;
  forgetSigningKey();
  ({ POST, GET } = await import('@/app/api/mcp/route'));
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId: pid } = await createCrewedProject(cast, 'MCP server'));
});
afterAll(async () => {
  await db.query(`update public.sandboxes set state = 'abandoned' where project_id = $1 and state in ('open', 'in_review')`, [pid]);
  await db.query(`delete from internal.api_meter where principal like 'a:%'`);
  await destroyCast(cast);
  await db.end();
  for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  forgetSigningKey();
});

describe('the transport', () => {
  it('answers no token with 401 and -32001', async () => {
    const res = await rpc(null, 'initialize', { protocolVersion: '2025-06-18' });
    expect(res.status).toBe(401);
    expect((await res.json()).error).toMatchObject({ code: -32001, data: { code: 'unauthenticated', reason: 'no_token' } });
    const bad = await rpc('cav_aaaaaaaa_' + 'x'.repeat(43), 'ping');
    expect(bad.status).toBe(401);
  });

  it('refuses a page on another site with 403, GET with 405 and an unknown protocol header with 400', async () => {
    const { token } = await tokenFor(cast.sam, 'Transport bot', ['project.read']);
    expect((await rpc(token, 'ping', undefined, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await rpc(token, 'ping', undefined, { origin: 'http://localhost:3000' })).status).toBe(200);
    const get = await GET();
    expect([get.status, get.headers.get('allow')]).toEqual([405, 'POST']);
    expect((await rpc(token, 'ping', undefined, { 'mcp-protocol-version': '1999-01-01' })).status).toBe(400);
  });

  it('initializes and lists its tools', async () => {
    const { token } = await tokenFor(cast.sam, 'List bot', ['project.read']);
    const init = await (await rpc(token, 'initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 't', version: '1' } })).json();
    expect(init.result).toMatchObject({ protocolVersion: '2025-11-25', serverInfo: { name: 'the-cavern' } });
    const list = await (await rpc(token, 'tools/list')).json();
    expect(list.result.tools.length).toBeGreaterThan(20);
  });
});

describe('the tools', () => {
  it('reach their handlers for the reads the agent holds', async () => {
    const { token } = await tokenFor(cast.sam, 'Reader', ['project.read', 'items.read', 'events.read', 'script.read']);
    const me = await call(token, 'cavern_whoami');
    expect(me).toMatchObject({ isError: false, structuredContent: { kind: 'agent' } });
    expect((await call(token, 'cavern_project_summary', { project_id: pid })).isError).toBe(false);
    expect((await call(token, 'cavern_list_things', { project_id: pid })).structuredContent.items).toBeDefined();
    expect((await call(token, 'cavern_list_items', { project_id: pid })).isError).toBe(false);
    expect((await call(token, 'cavern_changes_since', { project_id: pid })).isError).toBe(false);
    expect((await call(token, 'cavern_list_scripts', { project_id: pid })).isError).toBe(false);
  });

  it('reading the log costs the agent exactly one call, and a malformed read costs none', async () => {
    const { token, agentId } = await tokenFor(cast.sam, 'Log reader', ['project.read', 'events.read']);
    const spent = async () => Number((await db.query(`select coalesce(sum(calls), 0) as n from internal.api_meter where principal = $1`, [`a:${agentId}`])).rows[0].n);
    expect((await call(token, 'cavern_changes_since', { project_id: pid })).isError).toBe(false);
    expect(await spent()).toBe(1);
    expect((await call(token, 'cavern_changes_since', { project_id: pid, after: 'nonsense' })).isError).toBe(true);
    expect(await spent()).toBe(1);
  });

  it('answers a missing scope as a tool error with 403, and a project it holds nothing on as 404', async () => {
    const { token } = await tokenFor(cast.sam, 'Narrow', ['project.read']);
    const budget = await call(token, 'cavern_budget', { project_id: pid });
    expect(budget).toMatchObject({ isError: true, structuredContent: { error: { code: 'forbidden', details: { reason: 'missing_scope' } } } });
    const other = await call(token, 'cavern_project_summary', { project_id: randomUUID() });
    expect(other.structuredContent.error.code).toBe('not_found');
  });

  it('runs the whole sandbox loop, and the change waits in review for Sam', async () => {
    const { token } = await tokenFor(cast.sam, 'Loop bot', ['items.read', 'items.write']);
    const row = await cast.sam.client.from('project_items').insert({ project_id: pid, kind: 'idea', label: 'Old label', fields: {} }).select('id').single();
    const id = row.data!.id as string;
    const opened = await call(token, 'cavern_sandbox_open', { project_id: pid, name: 'Rename it' });
    expect(opened.isError).toBe(false);
    const sid = opened.structuredContent.id as string;
    const v = await call(token, 'cavern_sandbox_versions', { sandbox_id: sid, rows: [{ table: 'project_items', ids: [id] }] });
    const version = v.structuredContent.items[0].version as number;
    const staged = await call(token, 'cavern_sandbox_stage', { sandbox_id: sid, changes: [
      { table: 'project_items', op: 'update', row_id: id, base_event: version, base: { label: 'Old label' }, patch: { label: 'New label' } },
    ] });
    expect(staged.isError).toBe(false);
    expect((await call(token, 'cavern_sandbox_status', { sandbox_id: sid })).structuredContent.changes).toHaveLength(1);
    expect((await call(token, 'cavern_sandbox_submit', { sandbox_id: sid })).structuredContent.state).toBe('in_review');
    const waiting = await cast.sam.client.from('sandboxes').select('id, state').eq('id', sid).single();
    expect(waiting.data?.state).toBe('in_review');
    const label = await db.query(`select label from public.project_items where id = $1`, [id]);
    expect(label.rows[0].label).toBe('Old label');
  });

  it('logs an applied submit as coming from MCP, and meters each call', async () => {
    const { token, agentId } = await tokenFor(cast.sam, 'Direct bot', ['items.read', 'items.write'], 'direct');
    const calls = async () => Number((await db.query(`select coalesce(sum(calls), 0) as n from internal.api_meter where principal = $1`, [`a:${agentId}`])).rows[0].n);
    const before = await calls();
    const sid = (await call(token, 'cavern_sandbox_open', { project_id: pid, name: 'Direct' })).structuredContent.id as string;
    await call(token, 'cavern_sandbox_stage', { sandbox_id: sid, changes: [
      { table: 'project_items', op: 'insert', row_id: randomUUID(), patch: { kind: 'idea', label: 'From MCP', fields: {} } },
    ] });
    const applied = await call(token, 'cavern_sandbox_submit', { sandbox_id: sid, mode: 'apply' });
    expect(applied.structuredContent).toMatchObject({ ok: true, state: 'merged' });
    const log = await db.query(`select source from public.project_events where sandbox_id = $1`, [sid]);
    expect(log.rows.map((r) => r.source)).toContain('mcp');
    expect(await calls()).toBeGreaterThanOrEqual(before + 3);
  });

  it('keeps intake with its source as MCP', async () => {
    const { token } = await tokenFor(cast.sam, 'Keeper', ['project.read', 'intake.read', 'intake.write']);
    const kept = await call(token, 'cavern_intake_add', { project_id: pid, items: ['https://example.com/mcp-kept'] });
    expect(kept.structuredContent).not.toHaveProperty('error');
    const row = await db.query(`select source from public.intake_items where project_id = $1 and raw = $2`, [pid, 'https://example.com/mcp-kept']);
    expect(row.rows.map((r) => r.source)).toEqual(['mcp']);
  });

  it('answers a wrong input as a tool error naming the field', async () => {
    const { token } = await tokenFor(cast.sam, 'Sloppy', ['project.read']);
    const r = await call(token, 'cavern_project_summary', { project_id: 'not-a-uuid' });
    expect(r).toMatchObject({ isError: true, structuredContent: { error: { code: 'invalid', details: { path: 'project_id' } } } });
  });
});

describe('the flag', () => {
  it('is 404 where agents cannot be on', async () => {
    process.env.VERCEL_ENV = 'preview';
    try {
      expect((await rpc(null, 'ping')).status).toBe(404);
      expect((await GET()).status).toBe(404);
    } finally { delete process.env.VERCEL_ENV; }
  });
});
