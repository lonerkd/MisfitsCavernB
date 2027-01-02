// The sandbox endpoints (BACKLOG 3.88 slice 12; build pack 10-13, 3.2): an agent or a person opens a sandbox on a
// project, stages changes in it, and submits it to be applied or reviewed; a person who shapes the project applies or
// turns down one in review. Every call runs as the caller under their own row security, through the sandbox_* functions
// (20261228000600, 20261228000700), which check each table, column, scope and state; this layer only keeps the shapes,
// the meter and the error words. Never the service role.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/lib/supabase/database.types';
import { ApiError, fromPostgres, fromSandbox } from '../errors';
import { afterFilter, page, readCursor } from '../list';
import { take, takeWrites } from '../meter';
import { rowScopedTables } from '../registry';
import type { Principal } from '../principal';
import {
  MAX_STAGED_PER_CALL, pageSize, parseBody, parseId, parseQuery, SANDBOXES_REASONS, SandboxDecideBody, SandboxesQuery,
  SandboxOpenBody, SandboxShareBody, SandboxStageBody, SandboxSubmitBody, SandboxVersionsBody,
} from '../schemas';
import { requireScope } from '../scopes';

type Client = SupabaseClient<Database>;
type SandboxRow = Database['public']['Tables']['sandboxes']['Row'];
type ChangeRow = Database['public']['Tables']['sandbox_changes']['Row'];

/** The tools a sandbox is opened for when the request names none: the one registered so far. */
export const DEFAULT_TOOLS = ['things'];
/**
 * Tables whose readers are narrowed row by row (Π18: the Library and boards) come from the registry (`rowScopedTables`):
 * the values a change read from them are not shown to a reviewer who may not read that row, only the field names.
 */
const NONE: ReadonlySet<string> = new Set<string>();
/** A row-scoped change's patch as its column names with no values. */
function namesOnly(patch: Json): Json {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return patch;
  return Object.fromEntries(Object.keys(patch).map((k) => [k, null]));
}

const SANDBOX_COLUMNS = 'id, project_id, owner_id, agent_id, name, tools, state, shared, base_event, created_at, updated_at, expires_at, submitted_at, decided_at, decision_note';
const CHANGE_COLUMNS = 'id, sandbox_id, table_name, row_id, op, base_event, base, patch, status, conflict, created_at, updated_at';

export interface ChangeCounts { staged: number; conflict: number; applied: number }
export interface ApiSandbox {
  id: string; project_id: string; owner_id: string; name: string; tools: string[]; state: string; shared: boolean; agent_id: string | null;
  base_event: number; created_at: string; updated_at: string; expires_at: string;
  submitted_at: string | null; decided_at: string | null; decision_note: string | null;
}
export interface ApiSandboxItem extends ApiSandbox { counts: ChangeCounts }
export interface ApiChange {
  id: number; table: string; row_id: string; op: string; base_event: number | null; status: string;
  conflict: Json | null; patch: Json; base?: Json | null; row_scoped: boolean;
}
/** What submitting or deciding answered: applied (with the rows written and the log's cursor), in review, or turned down. */
export interface Receipt { ok: true; sandbox_id: string; state: string; applied?: Array<{ change_id: number; table: string; op: string; row_id: string }>; cursor?: unknown }
interface Conflicted { ok: false; sandbox_id: string; conflicts: unknown[] }

function toSandbox(r: Pick<SandboxRow, keyof ApiSandbox>): ApiSandbox {
  return {
    id: r.id, project_id: r.project_id, owner_id: r.owner_id, name: r.name, tools: r.tools, state: r.state, shared: r.shared, agent_id: r.agent_id,
    base_event: r.base_event, created_at: r.created_at, updated_at: r.updated_at, expires_at: r.expires_at,
    submitted_at: r.submitted_at, decided_at: r.decided_at, decision_note: r.decision_note,
  };
}

/** A change as the API shows it. The values read from a row-scoped table stay back; the names of its fields do not. */
export function toChange(r: Pick<ChangeRow, 'id' | 'table_name' | 'row_id' | 'op' | 'base_event' | 'base' | 'patch' | 'status' | 'conflict'>, scoped: ReadonlySet<string> = NONE): ApiChange {
  const out: ApiChange = {
    id: r.id, table: r.table_name, row_id: r.row_id, op: r.op, base_event: r.base_event, status: r.status,
    conflict: redactConflict(r.table_name, r.conflict, scoped) as Json | null, patch: scoped.has(r.table_name) ? namesOnly(r.patch) : r.patch,
    row_scoped: scoped.has(r.table_name),
  };
  if (!scoped.has(r.table_name)) out.base = r.base;
  else if (r.base && typeof r.base === 'object' && !Array.isArray(r.base)) out.base = Object.fromEntries(Object.keys(r.base).map((k) => [k, null]));
  return out;
}

export function countChanges(rows: ReadonlyArray<{ sandbox_id: string; status: string }>): Map<string, ChangeCounts> {
  const out = new Map<string, ChangeCounts>();
  for (const r of rows) {
    const c = out.get(r.sandbox_id) ?? { staged: 0, conflict: 0, applied: 0 };
    if (r.status === 'staged') c.staged++;
    else if (r.status === 'conflict') c.conflict++;
    else if (r.status === 'applied') c.applied++;
    out.set(r.sandbox_id, c);
  }
  return out;
}

/** The project of a sandbox the caller can read; not found otherwise (an outsider learns nothing). */
async function sandboxOf(client: Client, sid: string): Promise<Pick<SandboxRow, 'id' | 'project_id'>> {
  const r = await client.from('sandboxes').select('id, project_id').eq('id', sid).maybeSingle();
  if (r.error) throw fromPostgres(r.error);
  if (!r.data) throw new ApiError('not_found');
  return r.data;
}

/** The project of a sandbox, for the route frame: checks an agent's grant there before any handler runs (404 unseen). */
export async function sandboxProject(client: Client, rawSid: string): Promise<string> {
  return (await sandboxOf(client, parseId(rawSid))).project_id;
}

/** A conflict on a row-scoped table keeps its column names and drops the values (the reviewer may not read the row). */
function redactConflict(table: string, conflict: unknown, scoped: ReadonlySet<string>): unknown {
  if (!scoped.has(table) || !conflict || typeof conflict !== 'object' || Array.isArray(conflict)) return conflict;
  const c = conflict as { columns?: Array<{ name: string }> };
  return { ...c, columns: (c.columns ?? []).map((col) => ({ name: col.name, base: null, current: null, yours: null })) };
}

/** A receipt, or the conflict as the database stored it (409, `details.conflicts`). */
function receiptOf(data: unknown, scoped: ReadonlySet<string> = NONE): Receipt {
  const out = data as Receipt | Conflicted | null;
  if (!out || typeof out !== 'object') throw new ApiError('internal');
  if (out.ok === false) {
    const conflicts = (out.conflicts ?? []).map((c) => {
      const x = c as { table?: string; table_name?: string };
      const table = x.table ?? x.table_name ?? '';
      return redactConflict(table, c, scoped);
    });
    throw new ApiError('conflict', { reason: 'conflict', sandbox_id: out.sandbox_id, conflicts });
  }
  return out;
}

/** GET /api/v1/projects/{pid}/sandboxes: the sandboxes the caller may read on the project, newest change first. */
export async function listSandboxes(client: Client, principal: Principal, rawPid: string, params: URLSearchParams): Promise<{ items: ApiSandboxItem[]; next: string | null }> {
  requireScope(principal, 'sandboxes.list');
  const pid = parseId(rawPid);
  const q = parseQuery(SandboxesQuery, params, SANDBOXES_REASONS);
  const limit = pageSize(q.limit);
  const cursor = readCursor(q.cursor);
  await take(client, pid, 'sandboxes.list');
  let read = client.from('sandboxes').select(SANDBOX_COLUMNS).eq('project_id', pid);
  if (q.state) read = read.eq('state', q.state);
  if (cursor) read = read.or(afterFilter('updated_at', cursor));
  const rows = await read.order('updated_at', { ascending: false }).order('id', { ascending: false }).limit(limit + 1);
  if (rows.error) throw fromPostgres(rows.error);
  const raw = rows.data ?? [];
  const ids = raw.slice(0, limit).map((r) => r.id);
  const changes = ids.length
    ? await client.from('sandbox_changes').select('sandbox_id, status').in('sandbox_id', ids)
    : { data: [], error: null };
  if (changes.error) throw fromPostgres(changes.error);
  const counts = countChanges(changes.data ?? []);
  const items = raw.slice(0, limit).map((r) => ({ ...toSandbox(r), counts: counts.get(r.id) ?? { staged: 0, conflict: 0, applied: 0 } }));
  return page(raw, limit, (r) => r.updated_at, items, (o) => o.id);
}

/** POST /api/v1/projects/{pid}/sandboxes: open one; 201 with its id, the log position it starts from and when it expires. */
export async function openSandbox(client: Client, principal: Principal, rawPid: string, bodyText: string): Promise<{ id: string; base_event: number; expires_at: string; tools: string[] }> {
  requireScope(principal, 'sandboxes.open');
  const pid = parseId(rawPid);
  const body = parseBody(SandboxOpenBody, bodyText, { name: 'bad_name', tools: 'bad_tool' });
  await take(client, pid, 'sandboxes.open');
  const r = await client.rpc('sandbox_open', { p_project: pid, p_name: body.name, p_tools: body.tools ?? DEFAULT_TOOLS });
  if (r.error) throw fromSandbox(r.error);
  const s = r.data as unknown as SandboxRow;
  return { id: s.id, base_event: s.base_event, expires_at: s.expires_at, tools: s.tools };
}

/** GET /api/v1/sandboxes/{sid}: the sandbox and each change in it. */
export async function getSandbox(client: Client, principal: Principal, rawSid: string): Promise<ApiSandbox & { changes: ApiChange[] }> {
  requireScope(principal, 'sandbox.get');
  const sid = parseId(rawSid);
  const s = await client.from('sandboxes').select(SANDBOX_COLUMNS).eq('id', sid).maybeSingle();
  if (s.error) throw fromPostgres(s.error);
  if (!s.data) throw new ApiError('not_found');
  await take(client, s.data.project_id, 'sandbox.get');
  const c = await client.from('sandbox_changes').select(CHANGE_COLUMNS).eq('sandbox_id', sid).order('id', { ascending: true });
  if (c.error) throw fromPostgres(c.error);
  const scoped = await rowScopedTables(client);
  return { ...toSandbox(s.data), changes: (c.data ?? []).map((x) => toChange(x, scoped)) };
}

/** POST /api/v1/sandboxes/{sid}/versions: the log position each named row was last changed at, to stage against. */
export async function sandboxVersions(client: Client, principal: Principal, rawSid: string, bodyText: string): Promise<{ items: Array<{ table: string; id: string; version: number }> }> {
  requireScope(principal, 'sandbox.versions');
  const sid = parseId(rawSid);
  const body = parseBody(SandboxVersionsBody, bodyText, { rows: 'bad_rows' });
  const s = await sandboxOf(client, sid);
  await take(client, s.project_id, 'sandbox.versions');
  const items: Array<{ table: string; id: string; version: number }> = [];
  for (const row of body.rows) {
    if (!row.ids.length) continue;
    const r = await client.rpc('sandbox_versions', { p_sandbox: sid, p_table: row.table, p_ids: row.ids });
    if (r.error) throw fromSandbox(r.error);
    for (const v of (r.data ?? []) as Array<{ row_id: string; version: number }>) items.push({ table: row.table, id: v.row_id, version: v.version });
  }
  return { items };
}

/** The change list a stage call takes, in the function's own words. Over 100 is 413 before any call. */
export function stagedChanges(body: SandboxStageBody): Json {
  if (body.changes.length > MAX_STAGED_PER_CALL) throw new ApiError('too_large', { reason: 'too_many_changes', max: MAX_STAGED_PER_CALL });
  return body.changes.map((c) => {
    const out: Record<string, unknown> = { table: c.table, row_id: c.row_id.toLowerCase(), op: c.op, patch: c.patch };
    if (c.base_event !== undefined) out.base_event = c.base_event;
    if (c.base !== undefined) out.base = c.base;
    return out;
  }) as Json;
}

function parseStage(bodyText: string): SandboxStageBody {
  return parseBody(SandboxStageBody, bodyText, { changes: 'bad_op' });
}

/** PUT /api/v1/sandboxes/{sid}/changes: stage up to 100 changes; a second change to the same row folds into the first. */
export async function stageChanges(client: Client, principal: Principal, rawSid: string, bodyText: string): Promise<{ items: ApiChange[] }> {
  requireScope(principal, 'sandbox.stage');
  const sid = parseId(rawSid);
  const changes = stagedChanges(parseStage(bodyText));
  const s = await sandboxOf(client, sid);
  await take(client, s.project_id, 'sandbox.stage');
  const r = await client.rpc('sandbox_stage', { p_sandbox: sid, p_changes: changes });
  if (r.error) throw fromSandbox(r.error);
  const scoped = await rowScopedTables(client);
  return { items: ((r.data ?? []) as unknown as ChangeRow[]).map((x) => toChange(x, scoped)) };
}

/** DELETE /api/v1/sandboxes/{sid}/changes/{cid}: take one staged change back out. */
export async function unstageChange(client: Client, principal: Principal, rawSid: string, rawCid: string): Promise<void> {
  requireScope(principal, 'sandbox.unstage');
  const sid = parseId(rawSid);
  if (!/^\d{1,15}$/.test(rawCid)) throw new ApiError('invalid', { reason: 'bad_id', path: 'cid' });
  const s = await sandboxOf(client, sid);
  const ch = await client.from('sandbox_changes').select('id').eq('id', Number(rawCid)).eq('sandbox_id', sid).maybeSingle();
  if (ch.error) throw fromPostgres(ch.error);
  if (!ch.data) throw new ApiError('not_found');
  await take(client, s.project_id, 'sandbox.unstage');
  const r = await client.rpc('sandbox_unstage', { p_change: ch.data.id });
  if (r.error) throw fromSandbox(r.error);
}

/** POST /api/v1/sandboxes/{sid}/share: let the people who shape the project read an open draft, or stop. People only. */
export async function shareSandbox(client: Client, principal: Principal, rawSid: string, bodyText: string): Promise<{ state: string; shared: boolean }> {
  requireScope(principal, 'sandbox.share');
  const sid = parseId(rawSid);
  const body = parseBody(SandboxShareBody, bodyText, { shared: 'bad_shared' });
  const s = await sandboxOf(client, sid);
  await take(client, s.project_id, 'sandbox.share');
  const r = await client.rpc('sandbox_share', { p_sandbox: sid, p_shared: body.shared });
  if (r.error) throw fromSandbox(r.error);
  return { state: 'open', shared: body.shared };
}

/** POST /api/v1/sandboxes/{sid}/submit: send it for review (the default), or apply it where the caller may write it all. */
export async function submitSandbox(client: Client, principal: Principal, rawSid: string, bodyText: string, source: 'api' | 'mcp' = 'api'): Promise<Receipt> {
  requireScope(principal, 'sandbox.submit');
  const sid = parseId(rawSid);
  const body = parseBody(SandboxSubmitBody, bodyText || '{}', { mode: 'bad_mode' });
  const s = await sandboxOf(client, sid);
  await take(client, s.project_id, 'sandbox.submit');
  const scoped = await rowScopedTables(client);   // read before the write, so a failed read never follows an applied one
  const r = await client.rpc('sandbox_submit', { p_sandbox: sid, p_mode: body.mode, p_source: source });
  if (r.error) throw fromSandbox(r.error);
  const receipt = receiptOf(r.data, scoped);
  await takeWrites(client, s.project_id, (receipt.applied?.length ?? 0) - 1);
  return receipt;
}

/** POST /api/v1/sandboxes/{sid}/decide: a person who shapes the project applies it as themselves, or turns it down. */
export async function decideSandbox(client: Client, principal: Principal, rawSid: string, bodyText: string): Promise<Receipt> {
  requireScope(principal, 'sandbox.decide');
  const sid = parseId(rawSid);
  const body = parseBody(SandboxDecideBody, bodyText, { decision: 'bad_decision', note: 'bad_note' });
  const s = await sandboxOf(client, sid);
  await take(client, s.project_id, 'sandbox.decide');
  const note = body.note?.trim() ? body.note.trim() : null;
  const scoped = await rowScopedTables(client);
  const r = await client.rpc('sandbox_decide', { p_sandbox: sid, p_decision: body.decision, ...(note ? { p_note: note } : {}) });
  if (r.error) throw fromSandbox(r.error);
  const receipt = receiptOf(r.data, scoped);
  await takeWrites(client, s.project_id, (receipt.applied?.length ?? 0) - 1);
  return receipt;
}

/** What bringing a sandbox up to date did: how many changes moved forward, and the conflicts it left (values held back
 *  on row-scoped tables). */
export interface Rebased { sandbox_id: string; state: 'open'; moved: number; merged: number; cleared: number; conflicts: unknown[] }

/** POST /api/v1/sandboxes/{sid}/rebase: bring an open sandbox up to date with the project. A change whose row moved
 *  only in other columns moves forward; a real conflict is marked and returned, never applied. */
export async function rebaseSandbox(client: Client, principal: Principal, rawSid: string): Promise<Rebased> {
  requireScope(principal, 'sandbox.rebase');
  const sid = parseId(rawSid);
  const s = await sandboxOf(client, sid);
  await take(client, s.project_id, 'sandbox.rebase');
  const scoped = await rowScopedTables(client);
  const r = await client.rpc('sandbox_rebase', { p_sandbox: sid });
  if (r.error) throw fromSandbox(r.error);
  const out = r.data as { ok?: boolean; moved?: number; merged?: number; cleared?: number; conflicts?: unknown[] } | null;
  if (!out || out.ok !== true) throw new ApiError('internal');
  const conflicts = (out.conflicts ?? []).map((c) => redactConflict((c as { table?: string }).table ?? '', c, scoped));
  return { sandbox_id: sid, state: 'open', moved: out.moved ?? 0, merged: out.merged ?? 0, cleared: out.cleared ?? 0, conflicts };
}

/** POST /api/v1/sandboxes/{sid}/abandon: give it up; nothing in it reaches the project. */
export async function abandonSandbox(client: Client, principal: Principal, rawSid: string): Promise<{ state: 'abandoned' }> {
  requireScope(principal, 'sandbox.abandon');
  const sid = parseId(rawSid);
  const s = await sandboxOf(client, sid);
  await take(client, s.project_id, 'sandbox.abandon');
  const r = await client.rpc('sandbox_abandon', { p_sandbox: sid });
  if (r.error) throw fromSandbox(r.error);
  return { state: 'abandoned' };
}

/**
 * POST /api/v1/projects/{pid}/changes: a person's one-press change. Opens a sandbox named `quick`, stages the changes and
 * applies them. A refused stage or apply abandons it, and so does a conflict (409 with the conflicts), so a run of
 * conflicted quick changes never fills the person's open-sandbox cap. People only.
 */
export async function quickChange(client: Client, principal: Principal, rawPid: string, bodyText: string): Promise<Receipt> {
  requireScope(principal, 'changes.quick');
  const pid = parseId(rawPid);
  const changes = stagedChanges(parseStage(bodyText));
  await take(client, pid, 'changes.quick');
  const scoped = await rowScopedTables(client);
  const opened = await client.rpc('sandbox_open', { p_project: pid, p_name: 'quick', p_tools: DEFAULT_TOOLS });
  if (opened.error) throw fromSandbox(opened.error);
  const sid = (opened.data as unknown as SandboxRow).id;
  const giveUp = async () => { await client.rpc('sandbox_abandon', { p_sandbox: sid }); };
  const staged = await client.rpc('sandbox_stage', { p_sandbox: sid, p_changes: changes });
  if (staged.error) { await giveUp(); throw fromSandbox(staged.error); }
  const r = await client.rpc('sandbox_submit', { p_sandbox: sid, p_mode: 'apply', p_source: 'api' });
  if (r.error) { await giveUp(); throw fromSandbox(r.error); }
  let receipt: Receipt;
  try { receipt = receiptOf(r.data, scoped); } catch (e) {
    await giveUp();
    if (e instanceof ApiError && e.code === 'conflict') {
      const d = (e.details ?? {}) as { conflicts?: unknown };
      throw new ApiError('conflict', { reason: 'conflict', conflicts: d.conflicts });
    }
    throw e;
  }
  await takeWrites(client, pid, (receipt.applied?.length ?? 0) - 1);
  return receipt;
}
