// GET /api/v1/projects/{pid}/entities, …/entities/{eid}, …/links and …/items (build pack slice 8, 2.3): the project's
// things, one thing with its row and links, the links between things, and the open kinds' items. Read as the person
// (RLS); a thing whose row the person cannot select now (a hidden file, a paperwork document) is left out (Λ14).
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { openProject } from '../access';
import { READ_COLUMNS } from '../columns';
import { entityTable } from '../entity-tables';
import { ApiError, fromPostgres } from '../errors';
import { afterFilter, page, readCursor } from '../list';
import type { Principal } from '../principal';
import { EntitiesQuery, ItemsQuery, LIST_REASONS, LinksQuery, NoQuery, likePattern, pageSize, parseId, parseQuery } from '../schemas';
import { requireScope } from '../scopes';

type Client = SupabaseClient<Database>;
type Entity = { id: string; kind: string; label: string; updated_at: string };
const EPOCH = '1970-01-01T00:00:00Z';

/**
 * The tables whose read policy is narrower than the entities policy already is: a hidden file, a paperwork document, an
 * ad reference (shapers only). The entities policy itself covers brand rules, margin notes and hidden Library rows, but a
 * row read here is the same answer, so they are checked too.
 */
const NARROW_TABLES = new Set(['media', 'project_documents', 'ad_references', 'brand_rules', 'script_annotations']);

/** Of these entities, the ones whose row the person can select now, with a Library row's own kind (for its tier). */
export async function readableEntities<E extends { id: string; kind: string }>(client: Client, ents: readonly E[]): Promise<Map<string, { mediaKind: string | null }>> {
  const want = new Map<string, string[]>();
  for (const e of ents) {
    const t = entityTable(e.kind);
    if (t && NARROW_TABLES.has(t)) want.set(t, [...(want.get(t) ?? []), e.id]);
  }
  const seen = new Map<string, string | null>();
  for (const [table, ids] of want) {
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200);
      const r = table === 'media'
        ? await client.from('media').select('id, kind').in('id', chunk)
        : await client.from(table as 'project_documents').select('id').in('id', chunk);
      if (r.error) throw fromPostgres(r.error);
      for (const row of (r.data ?? []) as Array<{ id: string; kind?: string }>) seen.set(row.id, row.kind ?? null);
    }
  }
  const out = new Map<string, { mediaKind: string | null }>();
  for (const e of ents) {
    const t = entityTable(e.kind);
    if (t && NARROW_TABLES.has(t)) { if (seen.has(e.id)) out.set(e.id, { mediaKind: seen.get(e.id) ?? null }); }
    else out.set(e.id, { mediaKind: null });
  }
  return out;
}

/** The entities among these that the person can see the row behind. */
export async function visibleEntities<E extends { id: string; kind: string }>(client: Client, ents: readonly E[]): Promise<E[]> {
  const ok = await readableEntities(client, ents);
  return ents.filter((e) => ok.has(e.id));
}

export async function listEntities(client: Client, principal: Principal, rawPid: string, params: URLSearchParams) {
  requireScope(principal, 'entities.list');
  const pid = parseId(rawPid);
  const q = parseQuery(EntitiesQuery, params, LIST_REASONS);
  const limit = pageSize(q.limit);
  const after = readCursor(q.cursor);
  await openProject(client, principal.userId, pid, []);
  let read = client.from('entities').select('id, kind, label, updated_at').eq('project_id', pid);
  if (q.kind) read = read.eq('kind', q.kind);
  if (q.q) read = read.ilike('label', likePattern(q.q));
  if (after) read = read.or(afterFilter('updated_at', after));
  const r = await read.order('updated_at', { ascending: false }).order('id', { ascending: false }).limit(limit + 1);
  if (r.error) throw fromPostgres(r.error);
  const raw = (r.data ?? []) as Entity[];
  const kept = await visibleEntities(client, raw.slice(0, limit));
  return page(raw, limit, (e) => e.updated_at ?? EPOCH, kept, (e) => e.id);
}

export async function getEntity(client: Client, principal: Principal, rawPid: string, rawEid: string, params: URLSearchParams) {
  requireScope(principal, 'entities.get');
  const pid = parseId(rawPid);
  const eid = parseId(rawEid);
  parseQuery(NoQuery, params);
  await openProject(client, principal.userId, pid, []);
  const e = await client.from('entities').select('id, kind, label, updated_at').eq('project_id', pid).eq('id', eid).maybeSingle();
  if (e.error) throw fromPostgres(e.error);
  if (!e.data || !(await visibleEntities(client, [e.data])).length) throw new ApiError('not_found');
  const table = entityTable(e.data.kind);
  let row: Record<string, unknown> | null = null;
  if (table) {
    let read = client.from(table).select(READ_COLUMNS[table]).eq('project_id', pid).eq('id', eid);
    if (table === 'scenes') read = read.is('removed_at', null);
    const r = await read.maybeSingle();
    if (r.error) throw fromPostgres(r.error);
    if (!r.data) throw new ApiError('not_found');
    row = r.data as unknown as Record<string, unknown>;
  }
  const l = await client.from('links').select('id, from_entity, to_entity, kind, created_at').eq('project_id', pid)
    .or(`from_entity.eq.${eid},to_entity.eq.${eid}`).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(200);
  if (l.error) throw fromPostgres(l.error);
  const ok = await endpointsVisible(client, pid, l.data ?? []);
  const links = (l.data ?? []).filter((x) => ok.has(x.from_entity) && ok.has(x.to_entity))
    .map((x) => ({ id: x.id, from: x.from_entity, to: x.to_entity, kind: x.kind, created_at: x.created_at }));
  return { entity: e.data, row, links };
}

/** The ids, among both ends of these links, whose entity the person can see. */
async function endpointsVisible(client: Client, pid: string, links: readonly { from_entity: string; to_entity: string }[]): Promise<Set<string>> {
  const ids = [...new Set(links.flatMap((x) => [x.from_entity, x.to_entity]))];
  if (!ids.length) return new Set();
  const out = new Set<string>();
  for (let i = 0; i < ids.length; i += 200) {
    const r = await client.from('entities').select('id, kind').eq('project_id', pid).in('id', ids.slice(i, i + 200));
    if (r.error) throw fromPostgres(r.error);
    for (const x of await visibleEntities(client, r.data ?? [])) out.add(x.id);
  }
  return out;
}

export async function listLinks(client: Client, principal: Principal, rawPid: string, params: URLSearchParams) {
  requireScope(principal, 'links.list');
  const pid = parseId(rawPid);
  const q = parseQuery(LinksQuery, params, LIST_REASONS);
  const limit = pageSize(q.limit);
  const after = readCursor(q.cursor);
  await openProject(client, principal.userId, pid, []);
  let read = client.from('links').select('id, from_entity, to_entity, kind, created_by, created_at').eq('project_id', pid);
  if (q.entity) read = read.or(`from_entity.eq.${q.entity.toLowerCase()},to_entity.eq.${q.entity.toLowerCase()}`);
  if (q.kind) read = read.eq('kind', q.kind);
  if (after) read = read.or(afterFilter('created_at', after));
  const r = await read.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit + 1);
  if (r.error) throw fromPostgres(r.error);
  const raw = r.data ?? [];
  const ok = await endpointsVisible(client, pid, raw.slice(0, limit));
  const kept = raw.slice(0, limit).filter((x) => ok.has(x.from_entity) && ok.has(x.to_entity))
    .map((x) => ({ id: x.id, from: x.from_entity, to: x.to_entity, kind: x.kind, created_by: x.created_by, created_at: x.created_at }));
  return page(raw, limit, (x) => x.created_at ?? EPOCH, kept, (x) => x.id);
}

export async function listItems(client: Client, principal: Principal, rawPid: string, params: URLSearchParams) {
  requireScope(principal, 'items.list');
  const pid = parseId(rawPid);
  const q = parseQuery(ItemsQuery, params, LIST_REASONS);
  const limit = pageSize(q.limit);
  const after = readCursor(q.cursor);
  await openProject(client, principal.userId, pid, []);
  let read = client.from('project_items').select(READ_COLUMNS.project_items).eq('project_id', pid);
  if (q.kind) read = read.eq('kind', q.kind);
  if (after) read = read.or(afterFilter('created_at', after));
  const r = await read.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit + 1);
  if (r.error) throw fromPostgres(r.error);
  const raw = r.data ?? [];
  return page(raw, limit, (x) => x.created_at ?? EPOCH, raw.slice(0, limit), (x) => x.id);
}
