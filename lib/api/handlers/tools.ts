// The tool reads (build pack slice 8, P8b): scripts, scenes, the Library, the breakdown, one shoot day and the budget.
// Each checks the project first (404 for one the person cannot open), reads fixed columns (lib/api/columns.ts) as the
// person (RLS), and leaves out what the answer does not need (no costs in the breakdown, no emergency contacts on a day).
import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { MEDIA_BUCKET } from '@/lib/studio/api';
import { openProject } from '../access';
import { READ_COLUMNS, TOOL_COLUMNS } from '../columns';
import { ApiError, fromPostgres } from '../errors';
import { afterFilter, PAGE_BYTES, page, readCursor } from '../list';
import type { Principal } from '../principal';
import { BreakdownQuery, LIST_REASONS as LIBRARY_REASONS, LibraryQuery, NoQuery, PageQuery, ScenesQuery, pageSize, parseId, parseQuery } from '../schemas';
import { requireScope } from '../scopes';

type Client = SupabaseClient<Database>;
const EPOCH = '1970-01-01T00:00:00Z';
const MAX_SCENES = 200;
const MAX_ELEMENTS = 2000;
const MAX_BUDGET_LINES = 5000;

export async function listScripts(client: Client, principal: Principal, rawPid: string, params: URLSearchParams) {
  requireScope(principal, 'scripts.list');
  const pid = parseId(rawPid);
  const q = parseQuery(PageQuery, params, LIBRARY_REASONS);
  const limit = pageSize(q.limit);
  const after = readCursor(q.cursor);
  await openProject(client, principal.userId, pid, []);
  let read = client.from('scripts').select(TOOL_COLUMNS.scripts).eq('project_id', pid);
  if (after) read = read.or(afterFilter('updated_at', after));
  const r = await read.order('updated_at', { ascending: false }).order('id', { ascending: false }).limit(limit + 1);
  if (r.error) throw fromPostgres(r.error);
  const raw = r.data ?? [];
  return page(raw, limit, (x) => x.updated_at ?? EPOCH, raw.slice(0, limit), (x) => x.id);
}

export async function getScript(client: Client, principal: Principal, rawPid: string, rawSid: string, params: URLSearchParams) {
  requireScope(principal, 'script.get');
  const pid = parseId(rawPid);
  const sid = parseId(rawSid);
  parseQuery(NoQuery, params);
  await openProject(client, principal.userId, pid, []);
  const r = await client.from('scripts').select(TOOL_COLUMNS.script).eq('project_id', pid).eq('id', sid).maybeSingle();
  if (r.error) throw fromPostgres(r.error);
  if (!r.data) throw new ApiError('not_found');
  const content = r.data.content ?? '';
  if (Buffer.byteLength(content) > PAGE_BYTES) throw new ApiError('too_large', { reason: 'script' });
  return { ...r.data, content, revision: createHash('sha256').update(content).digest('hex') };
}

export async function listScenes(client: Client, principal: Principal, rawPid: string, params: URLSearchParams) {
  requireScope(principal, 'script.scenes');
  const pid = parseId(rawPid);
  const q = parseQuery(ScenesQuery, params, LIBRARY_REASONS);
  const from = q.from === undefined ? null : Number(q.from);
  const to = q.to === undefined ? null : Number(q.to);
  if (from !== null && to !== null && from > to) throw new ApiError('invalid', { reason: 'bad_range', path: 'from' });
  const cap = q.limit === undefined ? MAX_SCENES : pageSize(q.limit);
  await openProject(client, principal.userId, pid, []);
  let read = client.from('scenes').select(READ_COLUMNS.scenes).eq('project_id', pid).is('removed_at', null);
  if (q.script) read = read.eq('script_id', q.script.toLowerCase());
  if (from !== null) read = read.gte('ordinal', from);
  if (to !== null) read = read.lte('ordinal', to);
  const r = await read.order('ordinal', { ascending: true }).order('id', { ascending: true }).limit(cap + 1);
  if (r.error) throw fromPostgres(r.error);
  const scenes = r.data ?? [];
  if (scenes.length > cap) throw new ApiError('too_large', { reason: 'scenes', max: cap });
  const byScene = new Map<string, { id: string; name: string }[]>();
  if (scenes.length) {
    const sc = await client.from('scene_characters').select('scene_id, character_id').eq('project_id', pid).in('scene_id', scenes.map((s) => s.id));
    if (sc.error) throw fromPostgres(sc.error);
    const charIds = [...new Set((sc.data ?? []).map((x) => x.character_id))];
    const names = new Map<string, string>();
    if (charIds.length) {
      const c = await client.from('characters').select('id, name').eq('project_id', pid).in('id', charIds);
      if (c.error) throw fromPostgres(c.error);
      for (const x of c.data ?? []) names.set(x.id, x.name);
    }
    for (const x of sc.data ?? []) {
      if (!names.has(x.character_id)) continue;
      if (!byScene.has(x.scene_id)) byScene.set(x.scene_id, []);
      byScene.get(x.scene_id)!.push({ id: x.character_id, name: names.get(x.character_id)! });
    }
  }
  return { items: scenes.map((s) => ({ ...s, characters: (byScene.get(s.id) ?? []).sort((a, b) => a.name.localeCompare(b.name)) })) };
}

export async function listLibrary(client: Client, principal: Principal, rawPid: string, params: URLSearchParams) {
  requireScope(principal, 'library.list');
  const pid = parseId(rawPid);
  const q = parseQuery(LibraryQuery, params, LIBRARY_REASONS);
  const limit = pageSize(q.limit);
  const after = readCursor(q.cursor);
  await openProject(client, principal.userId, pid, []);
  let read = client.from('media').select(READ_COLUMNS.media).eq('project_id', pid);
  if (q.kind) read = read.eq('kind', q.kind);
  if (q.board) read = read.eq('board', q.board);
  if (after) read = read.or(afterFilter('created_at', after));
  const r = await read.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit + 1);
  if (r.error) throw fromPostgres(r.error);
  const raw = r.data ?? [];
  return page(raw, limit, (x) => x.created_at ?? EPOCH, raw.slice(0, limit), (x) => x.id);
}

export async function getLibraryItem(client: Client, principal: Principal, rawPid: string, rawMid: string, params: URLSearchParams) {
  requireScope(principal, 'library.get');
  const pid = parseId(rawPid);
  const mid = parseId(rawMid);
  parseQuery(NoQuery, params);
  await openProject(client, principal.userId, pid, []);
  const r = await client.from('media').select(`${READ_COLUMNS.media}, storage_path`).eq('project_id', pid).eq('id', mid).maybeSingle();
  if (r.error) throw fromPostgres(r.error);
  if (!r.data) throw new ApiError('not_found');
  const { storage_path: path, ...item } = r.data;
  let signed_url: string | null = null;
  let signed_url_expires_at: string | null = null;
  if (path) {
    const s = await client.storage.from(MEDIA_BUCKET).createSignedUrl(path, 300);
    if (s.error || !s.data) throw new ApiError('internal');
    signed_url = s.data.signedUrl;
    signed_url_expires_at = new Date(Date.now() + 300_000).toISOString();
  }
  return { ...item, signed_url, signed_url_expires_at };
}

export async function getBreakdown(client: Client, principal: Principal, rawPid: string, params: URLSearchParams) {
  requireScope(principal, 'breakdown.list');
  const pid = parseId(rawPid);
  const q = parseQuery(BreakdownQuery, params, LIBRARY_REASONS);
  await openProject(client, principal.userId, pid, []);
  const cats = await client.from('breakdown_categories').select(TOOL_COLUMNS.breakdown_categories).eq('project_id', pid).order('position').order('id');
  if (cats.error) throw fromPostgres(cats.error);
  let only: string[] | null = null;
  if (q.scene) {
    const se = await client.from('scene_elements').select('element_id').eq('project_id', pid).eq('scene_id', q.scene.toLowerCase()).limit(MAX_ELEMENTS);
    if (se.error) throw fromPostgres(se.error);
    only = [...new Set((se.data ?? []).map((x) => x.element_id))];
  }
  let elements: { id: string; name: string; category_id: string | null; status: string | null; notes: string | null; assigned_to: string | null; updated_at: string | null }[] = [];
  if (!only || only.length) {
    let read = client.from('breakdown_elements').select(TOOL_COLUMNS.breakdown_elements).eq('project_id', pid);
    if (only) read = read.in('id', only);
    const e = await read.order('category_id').order('name').order('id').limit(MAX_ELEMENTS + 1);
    if (e.error) throw fromPostgres(e.error);
    elements = e.data ?? [];
  }
  if (elements.length > MAX_ELEMENTS) throw new ApiError('too_large', { reason: 'breakdown', max: MAX_ELEMENTS });
  const scenesOf = new Map<string, string[]>();
  if (elements.length) {
    const ids = elements.map((x) => x.id);
    for (let i = 0; i < ids.length; i += 200) {
      const se = await client.from('scene_elements').select('element_id, scene_id').eq('project_id', pid).in('element_id', ids.slice(i, i + 200));
      if (se.error) throw fromPostgres(se.error);
      for (const x of se.data ?? []) { if (!scenesOf.has(x.element_id)) scenesOf.set(x.element_id, []); scenesOf.get(x.element_id)!.push(x.scene_id); }
    }
  }
  return { categories: cats.data ?? [], elements: elements.map((x) => ({ ...x, scene_ids: (scenesOf.get(x.id) ?? []).sort() })) };
}

const MAX_DAYS = 400;
/** GET /api/v1/projects/{pid}/schedule/days: the project's shoot days in order, each with its number and date. */
export async function listScheduleDays(client: Client, principal: Principal, rawPid: string, params: URLSearchParams) {
  requireScope(principal, 'schedule.days');
  const pid = parseId(rawPid);
  parseQuery(NoQuery, params);
  await openProject(client, principal.userId, pid, []);
  const d = await client.from('shoot_days').select(READ_COLUMNS.shoot_days).eq('project_id', pid)
    .order('day_number').order('id').limit(MAX_DAYS + 1);
  if (d.error) throw fromPostgres(d.error);
  const items = d.data ?? [];
  if (items.length > MAX_DAYS) throw new ApiError('too_large', { reason: 'days', max: MAX_DAYS });
  return { items };
}

export async function getScheduleDay(client: Client, principal: Principal, rawPid: string, rawN: string, params: URLSearchParams) {
  requireScope(principal, 'schedule.day');
  const pid = parseId(rawPid);
  parseQuery(NoQuery, params);
  if (!/^\d{1,3}$/.test(rawN) || Number(rawN) < 1) throw new ApiError('invalid', { reason: 'bad_day', path: 'n' });
  await openProject(client, principal.userId, pid, []);
  const d = await client.from('shoot_days').select('id, day_number, shoot_date').eq('project_id', pid).eq('day_number', Number(rawN)).maybeSingle();
  if (d.error) throw fromPostgres(d.error);
  if (!d.data) throw new ApiError('not_found');
  const s = await client.from('scenes').select('id, scene_number, heading, est_duration, location_id').eq('project_id', pid).eq('shoot_day_id', d.data.id).is('removed_at', null).order('ordinal').order('id');
  if (s.error) throw fromPostgres(s.error);
  const placeIds = [...new Set((s.data ?? []).map((x) => x.location_id).filter((x): x is string => !!x))];
  let places: { id: string; name: string; address: string | null }[] = [];
  if (placeIds.length) {
    const p = await client.from('project_locations').select('id, name, address').eq('project_id', pid).in('id', placeIds).order('name');
    if (p.error) throw fromPostgres(p.error);
    places = p.data ?? [];
  }
  const c = await client.from('call_sheets').select(TOOL_COLUMNS.call_sheets).eq('project_id', pid).eq('shoot_day_id', d.data.id)
    .order('issued', { ascending: false }).order('version', { ascending: false }).order('updated_at', { ascending: false }).limit(1);
  if (c.error) throw fromPostgres(c.error);
  return { day: d.data, scenes: s.data ?? [], places, call: c.data?.[0] ?? null };
}

type Line = { id: string; category: string | null; description: string | null; kind: string | null; above_the_line: boolean | null; amount: number | null; fringe_amount: number | null; actual_cost: number | null; currency: string | null };
type Totals = Record<string, { amount: number; fringe: number; actual: number }>;

function add(t: Totals, l: Line, fallback: string) {
  const cur = l.currency || fallback;
  const x = (t[cur] ??= { amount: 0, fringe: 0, actual: 0 });
  x.amount += Number(l.amount ?? 0);
  x.fringe += Number(l.fringe_amount ?? 0);
  x.actual += Number(l.actual_cost ?? 0);
}

export async function getBudget(client: Client, principal: Principal, rawPid: string, params: URLSearchParams) {
  requireScope(principal, 'budget.summary');
  const pid = parseId(rawPid);
  parseQuery(NoQuery, params);
  const { project } = await openProject(client, principal.userId, pid, ['currency', 'budget_approved_at'] as const);
  const caps = await client.rpc('my_capabilities', { pid });
  if (caps.error) throw fromPostgres(caps.error);
  if (!(caps.data ?? []).includes('budget.read')) throw new ApiError('forbidden', { reason: 'missing_capability', capability: 'budget.read' });
  const r = await client.from('budget_items').select(TOOL_COLUMNS.budget_items).eq('project_id', pid).order('category').order('id').limit(MAX_BUDGET_LINES + 1);
  if (r.error) throw fromPostgres(r.error);
  const lines = (r.data ?? []) as Line[];
  if (lines.length > MAX_BUDGET_LINES) throw new ApiError('too_large', { reason: 'budget', max: MAX_BUDGET_LINES });
  const currency = project.currency || 'USD';
  const groups = new Map<string, { category: string; above_the_line: boolean; lines: Line[]; totals: Totals }>();
  const totals: Totals = {};
  for (const l of lines) {
    const category = l.category ?? '';
    const atl = !!l.above_the_line;
    const key = `${atl ? 1 : 0}|${category}`;
    if (!groups.has(key)) groups.set(key, { category, above_the_line: atl, lines: [], totals: {} });
    const g = groups.get(key)!;
    g.lines.push(l);
    add(g.totals, l, currency);
    add(totals, l, currency);
  }
  return { currency, approved_at: project.budget_approved_at, categories: [...groups.values()], totals };
}
