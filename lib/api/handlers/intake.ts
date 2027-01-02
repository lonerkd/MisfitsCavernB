// The intake endpoints (BACKLOG 3.87 + 3.88, build pack slice 2c): add a batch, list what I keep, take one back. People
// only, under their own session (RLS keeps every row the person's own); never the service role. See 2.3 of the pack for
// the order of checks and .cavern-intelligence/tools-and-access.md "The product API (v1)".
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { intakeKey, type IntakeKey } from '@/lib/intake/keys';
import { ApiError, fromPostgres } from '../errors';
import { afterFilter, page, readCursor } from '../list';
import { take } from '../meter';
import type { Principal } from '../principal';
import { effectiveState } from '@/lib/intake/visible';
import { IntakeListQuery, parseId, parseIntakeBody, parseIntakePatch, parseQuery } from '../schemas';
import { requireScope } from '../scopes';

type Client = SupabaseClient<Database>;
type Row = Database['public']['Tables']['intake_items']['Row'];

/** The table's `char_length(raw)` ceiling, in code points (as `lib/supabase/intake.ts`, which is the browser's module). */
const INTAKE_MAX_CHARS = 20000;

/** The intake trigger's own ceiling: items a person may keep in 24 hours, across projects. */
export const INTAKE_DAILY_CAP = 500;

export interface Kept { index: number; id: string; key: string; kept_at: string }
export interface AddResult {
  added: Kept[];
  repeats: Kept[];
  too_long: { index: number }[];
  skipped: { index: number; reason: 'empty' }[];
}

export interface ApiIntakeItem {
  id: string; key: string; kind: 'url' | 'note'; raw: string; source: string; state: string;
  meta: Record<string, unknown>; promoted_item: string | null; flags: string[]; created_at: string; updated_at: string;
  /** The state as read (lib/intake/visible.ts): promoted with its thing gone reads kept, and was_promoted says so. */
  effective_state: string; was_promoted: boolean;
}
export interface ListResult { items: ApiIntakeItem[]; next: string | null }

async function visibleProject(client: Client, pid: string): Promise<void> {
  const project = await client.from('projects').select('id').eq('id', pid).maybeSingle();
  if (project.error) throw fromPostgres(project.error);
  if (!project.data) throw new ApiError('not_found');
}

const LIST_COLUMNS = 'id, key, raw, source, state, meta, promoted_item, flags, created_at, updated_at';

/** POST /api/v1/projects/{pid}/intake. `bodyText` is the request body, already checked for type and size. */
export async function addItems(client: Client, principal: Principal, rawPid: string, bodyText: string, via: 'api' | 'mcp' = 'api'): Promise<AddResult> {
  requireScope(principal, 'intake.add');
  const pid = parseId(rawPid);
  const body = parseIntakeBody(bodyText);
  await take(client, pid, 'intake.add');
  await visibleProject(client, pid);

  const keyed = await Promise.all(body.items.map((raw) => intakeKey(raw)));
  const result: AddResult = { added: [], repeats: [], too_long: [], skipped: [] };
  // The first index of each key in this batch; later ones are repeats of it.
  const first = new Map<string, number>();
  const fresh: { index: number; entry: IntakeKey }[] = [];
  keyed.forEach((entry, index) => {
    if (!entry) { result.skipped.push({ index, reason: 'empty' }); return; }
    if ([...entry.raw].length > INTAKE_MAX_CHARS) { result.too_long.push({ index }); return; }
    if (!first.has(entry.key)) { first.set(entry.key, index); fresh.push({ index, entry }); }
  });

  const keys = [...first.keys()];
  const known = new Map<string, { id: string; created_at: string }>();
  if (keys.length) {
    const have = await client.from('intake_items').select('id, key, created_at')
      .eq('project_id', pid).eq('user_id', principal.userId).in('key', keys);
    if (have.error) throw fromPostgres(have.error);
    for (const r of have.data ?? []) known.set(r.key, { id: r.id, created_at: r.created_at });
  }
  const toInsert = fresh.filter((f) => !known.has(f.entry.key));

  if (toInsert.length) {
    // All or nothing against the daily cap, so the person knows exactly what was kept.
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const today = await client.from('intake_items').select('id', { count: 'exact', head: true })
      .eq('user_id', principal.userId).gt('created_at', since);
    if (today.error) throw fromPostgres(today.error);
    const used = today.count ?? 0;
    if (used + toInsert.length > INTAKE_DAILY_CAP) {
      throw new ApiError('rate_limited', { reason: 'daily_cap', cap: INTAKE_DAILY_CAP, remaining_today: Math.max(0, INTAKE_DAILY_CAP - used) },
        { message: 'That is more than you can keep today.' });
    }
  }

  const source = body.source ?? via;
  const row = (e: IntakeKey) => ({ project_id: pid, user_id: principal.userId, key: e.key, raw: e.raw, flags: e.flags, source });
  const stored = new Map<string, { id: string; created_at: string }>();
  if (toInsert.length) {
    const all = await client.from('intake_items').insert(toInsert.map((f) => row(f.entry))).select('id, key, created_at');
    if (!all.error) {
      for (const r of all.data ?? []) stored.set(r.key, { id: r.id, created_at: r.created_at });
    } else if (all.error.code === '23505') {
      // A race with another request: keep what is new, one by one; the rest are repeats.
      for (const f of toInsert) {
        const one = await client.from('intake_items').insert(row(f.entry)).select('id, key, created_at').single();
        if (!one.error) stored.set(one.data.key, { id: one.data.id, created_at: one.data.created_at });
        else if (one.error.code !== '23505') throw fromPostgres(one.error);
      }
      const missing = toInsert.filter((f) => !stored.has(f.entry.key)).map((f) => f.entry.key);
      if (missing.length) {
        const again = await client.from('intake_items').select('id, key, created_at')
          .eq('project_id', pid).eq('user_id', principal.userId).in('key', missing);
        if (again.error) throw fromPostgres(again.error);
        for (const r of again.data ?? []) known.set(r.key, { id: r.id, created_at: r.created_at });
      }
    } else {
      throw fromPostgres(all.error);
    }
  }

  keyed.forEach((entry, index) => {
    if (!entry || [...entry.raw].length > INTAKE_MAX_CHARS) return;
    const isFirst = first.get(entry.key) === index;
    const s = stored.get(entry.key);
    const k = known.get(entry.key);
    if (isFirst && s) result.added.push({ index, id: s.id, key: entry.key, kept_at: s.created_at });
    else {
      const was = k ?? s;
      if (!was) throw new ApiError('internal');
      result.repeats.push({ index, id: was.id, key: entry.key, kept_at: was.created_at });
    }
  });
  return result;
}

function shape(r: Pick<Row, 'id' | 'key' | 'raw' | 'source' | 'state' | 'meta' | 'promoted_item' | 'flags' | 'created_at' | 'updated_at'>): ApiIntakeItem {
  return {
    id: r.id, key: r.key, kind: r.key.startsWith('ik1:url:') ? 'url' : 'note', raw: r.raw, source: r.source, state: r.state,
    meta: (r.meta ?? {}) as Record<string, unknown>, promoted_item: r.promoted_item, flags: r.flags ?? [],
    created_at: r.created_at, updated_at: r.updated_at,
    ...(({ state, was_promoted }) => ({ effective_state: state, was_promoted }))(effectiveState(r)),
  };
}

// When the source default became 'capture' (intake_gate, 20261227010000). It never changes once written, so one read
// per server instance; null where the gate is not there yet, which leaves no older row out.
let legacyBefore: Promise<string | null> | null = null;
function readLegacyBefore(client: Client): Promise<string | null> {
  legacyBefore ??= (async () => {
    const r = await client.from('intake_gate').select('legacy_before').maybeSingle();
    if (r.error) { legacyBefore = null; throw fromPostgres(r.error); }
    return r.data?.legacy_before ?? null;
  })();
  return legacyBefore;
}
/** For tests: forget the cached gate moment. */
export function forgetLegacyBefore(): void { legacyBefore = null; }

/** The Sparks view's rules as one PostgREST logic term each (the same rules as isSpark and effectiveState). */
function sparkTerms(legacy: string | null, state: 'kept' | 'promoted' | 'dismissed' | 'all'): string[] {
  const terms = ['source.neq.capture'];
  if (legacy) terms.push(`or(source.neq.paste,created_at.gte."${legacy}")`);
  if (state === 'kept') terms.push('or(state.eq.kept,and(state.eq.promoted,promoted_item.is.null))');
  else if (state === 'promoted') terms.push('state.eq.promoted', 'promoted_item.not.is.null');
  else if (state === 'dismissed') terms.push('state.eq.dismissed');
  return terms;
}

/** GET /api/v1/projects/{pid}/intake: the caller's own items, newest first, a page at a time (512 KB at most). */
export async function listItems(client: Client, principal: Principal, rawPid: string, params: URLSearchParams): Promise<ListResult> {
  requireScope(principal, 'intake.list');
  const pid = parseId(rawPid);
  const q = parseQuery(IntakeListQuery, params, { state: 'bad_state', limit: 'bad_limit', cursor: 'bad_cursor' });
  const limit = q.limit === undefined ? 50 : Number(q.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw new ApiError('invalid', { reason: 'bad_limit', path: 'limit' });
  const cursor = readCursor(q.cursor);
  await take(client, pid, 'intake.list');
  await visibleProject(client, pid);

  let query = client.from('intake_items').select(LIST_COLUMNS).eq('project_id', pid).eq('user_id', principal.userId);
  const state = q.state ?? 'kept';
  if (q.view === 'sparks') {
    // One logic tree, so the view's rules and the page cursor are ANDed in a single filter.
    const terms = sparkTerms(await readLegacyBefore(client), state);
    if (cursor) terms.push(`or(${afterFilter('created_at', cursor)})`);
    query = query.or(`and(${terms.join(',')})`);
  } else {
    if (state !== 'all') query = query.eq('state', state);
    if (cursor) query = query.or(afterFilter('created_at', cursor));
  }
  const res = await query.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit + 1);
  if (res.error) throw fromPostgres(res.error);
  const rows = (res.data ?? []) as Row[];
  return page(rows, limit, (r) => r.created_at, rows.slice(0, limit).map(shape), (i) => i.id);
}

/** DELETE /api/v1/projects/{pid}/intake/{id}: true when one of the caller's rows on that project went. */
export async function removeItem(client: Client, principal: Principal, rawPid: string, rawId: string): Promise<void> {
  requireScope(principal, 'intake.remove');
  const pid = parseId(rawPid);
  const id = parseId(rawId);
  await take(client, pid, 'intake.remove');
  const res = await client.from('intake_items').delete().eq('project_id', pid).eq('user_id', principal.userId).eq('id', id).select('id');
  if (res.error) throw fromPostgres(res.error);
  if (!res.data?.length) throw new ApiError('not_found');
}

/**
 * PATCH /api/v1/projects/{pid}/intake/{id}: dismiss one of the caller's items, or restore it to kept. Setting the state it
 * already reads writes nothing; an item whose thing is still in the project cannot be restored from here (remove the thing
 * there first); promotion has its own route.
 */
export async function setItemState(client: Client, principal: Principal, rawPid: string, rawId: string, bodyText: string): Promise<ApiIntakeItem> {
  requireScope(principal, 'intake.state');
  const pid = parseId(rawPid);
  const id = parseId(rawId);
  const { state } = parseIntakePatch(bodyText);
  await take(client, pid, 'intake.state');
  const cur = await client.from('intake_items').select(LIST_COLUMNS)
    .eq('project_id', pid).eq('user_id', principal.userId).eq('id', id).maybeSingle();
  if (cur.error) throw fromPostgres(cur.error);
  if (!cur.data) throw new ApiError('not_found');
  const row = cur.data as Row;
  if (effectiveState(row).state === state) return shape(row);
  if (row.state === 'promoted' && row.promoted_item) throw new ApiError('invalid', { reason: 'promoted', path: 'state' });
  const res = await client.from('intake_items').update({ state })
    .eq('project_id', pid).eq('user_id', principal.userId).eq('id', id).select(LIST_COLUMNS).maybeSingle();
  if (res.error) throw fromPostgres(res.error);
  if (!res.data) throw new ApiError('not_found');
  return shape(res.data as Row);
}
