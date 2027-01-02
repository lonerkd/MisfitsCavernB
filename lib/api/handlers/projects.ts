// GET /api/v1/projects and GET /api/v1/projects/{pid} (build pack slice 8, 2.3): the projects a person can open, and
// one project's shape: its format and pack, the kinds of thing it keeps, where it is on the Path, and its counts.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { findFormat, formatKindsOf, toProjectFormat, type ProjectFormat } from '@/lib/formats/core';
import { kindsFor, packOf } from '@/lib/os/kinds';
import { toPacks } from '@/lib/os/packs';
import { mapStatusToPhase, phaseIndexIn, phasesFor } from '@/lib/os/phases';
import { openProject } from '../access';
import { encodeListCursor } from '../cursor';
import { fromPostgres } from '../errors';
import { readCursor } from '../list';
import type { Principal } from '../principal';
import { LIST_REASONS, NoQuery, pageSize, parseId, parseQuery, ProjectsQuery } from '../schemas';
import { requireScope } from '../scopes';

type Client = SupabaseClient<Database>;
const LIST_COLS = 'id, title, project_type, status, visibility, is_sample, archived_at, updated_at';
const READ_CAP = 1000;
/** A project with no updated_at sorts last. */
const EPOCH = '1970-01-01T00:00:00Z';

type ListRow = Pick<Database['public']['Tables']['projects']['Row'], 'id' | 'title' | 'project_type' | 'status' | 'visibility' | 'is_sample' | 'archived_at' | 'updated_at'>;

function stageOf(status: string | null, format: ProjectFormat | null) {
  const phase = mapStatusToPhase(status ?? undefined);
  const phases = phasesFor(format?.rules);
  const index = phaseIndexIn(format?.rules, phase);
  return { phase: phases[index]?.id ?? phase, label: phases[index]?.label ?? phase, index, of: phases.length };
}

const FORMATS_TTL_MS = 60_000;
let formatsCache: { at: number; rows: Promise<ProjectFormat[]> } | null = null;
/** For tests: forget the formats a server kept. */
export function resetFormatsCache() { formatsCache = null; }

/**
 * Every project format, in order (read by any signed-in person). The table is the same for everyone who can read it and
 * changes only when an admin edits a format, so a server keeps it for a minute instead of asking on every request: the
 * request-count budget (tests/integration/api-request-budget.test.ts) counts on it. A failed read is never kept.
 */
export async function loadFormats(client: Client): Promise<ProjectFormat[]> {
  if (formatsCache && Date.now() - formatsCache.at < FORMATS_TTL_MS) return formatsCache.rows;
  const rows = (async () => {
    const r = await client.from('project_formats').select('*').order('position');
    if (r.error) throw fromPostgres(r.error);
    return (r.data ?? []).map((row) => toProjectFormat(row as unknown as Parameters<typeof toProjectFormat>[0]));
  })();
  const entry = { at: Date.now(), rows };
  formatsCache = entry;
  rows.catch(() => { if (formatsCache === entry) formatsCache = null; });
  return rows;
}

export async function listProjects(client: Client, principal: Principal, params: URLSearchParams) {
  requireScope(principal, 'projects.list');
  const q = parseQuery(ProjectsQuery, params, LIST_REASONS);
  const limit = pageSize(q.limit);
  const after = readCursor(q.cursor);
  const me = principal.userId;

  const own = await client.from('projects').select(LIST_COLS).eq('creator_id', me).limit(READ_CAP);
  if (own.error) throw fromPostgres(own.error);
  const crew = await client.from('project_crew').select('project_id, role, status').eq('user_id', me).limit(READ_CAP);
  if (crew.error) throw fromPostgres(crew.error);
  const roles = new Map<string, string>();
  for (const c of crew.data ?? []) if ((c.status ?? 'confirmed') === 'confirmed') roles.set(c.project_id, c.role || 'crew');
  const ownIds = new Set((own.data ?? []).map((p) => p.id));
  const crewIds = [...roles.keys()].filter((id) => !ownIds.has(id));
  let joined: ListRow[] = [];
  if (crewIds.length) {
    const r = await client.from('projects').select(LIST_COLS).in('id', crewIds).neq('visibility', 'private').limit(READ_CAP);
    if (r.error) throw fromPostgres(r.error);
    joined = r.data ?? [];
  }

  const fmts = await loadFormats(client);
  const at = (p: ListRow) => p.updated_at ?? EPOCH;
  const rows = [...(own.data ?? []), ...joined]
    .filter((p) => q.archived === 'include' || !p.archived_at)
    .sort((a, b) => (at(a) === at(b) ? (a.id < b.id ? 1 : -1) : at(a) < at(b) ? 1 : -1))
    .filter((p) => !after || at(p) < after.sort || (at(p) === after.sort && p.id < after.id));
  const pageRows = rows.slice(0, limit);
  const items = pageRows.map((p) => ({
    id: p.id,
    title: p.title,
    format: p.project_type,
    pack: packOf(p.project_type),
    role: ownIds.has(p.id) ? 'owner' : roles.get(p.id) ?? 'crew',
    stage: (({ phase, label }) => ({ phase, label }))(stageOf(p.status, findFormat(fmts, p.project_type))),
    visibility: p.visibility,
    sample: p.is_sample,
    archived_at: p.archived_at,
    updated_at: p.updated_at,
  }));
  const last = pageRows[pageRows.length - 1];
  return { items, next: rows.length > limit && last ? encodeListCursor({ sort: at(last), id: last.id }) : null };
}

export async function projectSummary(client: Client, principal: Principal, rawPid: string, params: URLSearchParams) {
  requireScope(principal, 'project.summary');
  const pid = parseId(rawPid);
  parseQuery(NoQuery, params);
  const { project, role } = await openProject(client, principal.userId, pid, ['title', 'description', 'project_type', 'status', 'settings', 'updated_at'] as const);
  // The three reads below do not depend on each other: ask together.
  const [fmts, state, access] = await Promise.all([
    loadFormats(client),
    client.rpc('project_state', { p_project: pid }),
    client.rpc('project_event_access', { p_project: pid }),
  ]);
  const format = findFormat(fmts, project.project_type);
  const s = (project.settings && typeof project.settings === 'object' ? project.settings : {}) as { kinds?: unknown; packs?: unknown };
  const kinds = kindsFor(project.project_type, s.kinds, toPacks(s.packs, project.project_type), formatKindsOf(fmts))
    .map((k) => ({ kind: k.kind, label: k.label, plural: k.plural }));

  if (state.error) throw fromPostgres(state.error);
  const graph = ((state.data ?? {}) as { graph?: Record<string, unknown> }).graph ?? {};
  const counts: Record<string, number> = {};
  for (const key of ['scenes', 'characters', 'locations', 'shoot_days', 'shots', 'elements', 'items']) counts[key] = Number(graph[key] ?? 0);

  if (access.error) throw fromPostgres(access.error);

  return {
    id: project.id,
    title: project.title,
    description: project.description,
    format: project.project_type,
    pack: packOf(project.project_type),
    kinds,
    stage: stageOf(project.status, format),
    visibility: project.visibility,
    role,
    counts,
    events: { can_read: !!access.data?.[0]?.can_read },
    updated_at: project.updated_at,
  };
}
