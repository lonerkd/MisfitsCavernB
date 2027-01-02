// The Drafts page's data (BACKLOG 3.88 slice 17): a person's drafts are sandboxes they open themselves, read and
// changed only through the product API with their own session (lib/api/handlers/sandboxes.ts). Nothing here writes a
// table directly. Each call answers { status, body } or throws DraftError with the API's code and reason.

export interface DraftItem {
  id: string; owner_id: string; agent_id: string | null; name: string; tools: string[]; state: string; shared: boolean;
  expires_at: string; submitted_at: string | null; updated_at: string; counts: { staged: number; conflict: number; applied: number };
}
export interface DraftChange {
  id: number; table: string; row_id: string; op: string; base_event: number | null; status: string;
  patch: Record<string, unknown>; base?: Record<string, unknown> | null; conflict: unknown; row_scoped?: boolean;
}
export interface RegistryColumn { name: string; label: string | null; insertable: boolean; updatable: boolean; allowed: string[] | null }
export interface RegistryTable { table: string; tool: string; label: string | null; ops: string[]; always_review: boolean; row_scoped: boolean; columns: RegistryColumn[] }

export class DraftError extends Error {
  constructor(readonly status: number, readonly code: string, readonly reason: string | null, readonly details: Record<string, unknown> = {}) {
    super(`${status} ${code}${reason ? ` ${reason}` : ''}`);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const e = (body?.error ?? {}) as { code?: string; details?: Record<string, unknown> };
    throw new DraftError(res.status, e.code ?? 'error', (e.details?.reason as string | undefined) ?? null, e.details ?? {});
  }
  return body as T;
}
const pj = (id: string) => `/api/v1/projects/${encodeURIComponent(id)}`;
const sb = (id: string) => `/api/v1/sandboxes/${encodeURIComponent(id)}`;
const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

/** The live sandboxes (open, or waiting for review) the person can see on the project, newest first. Closed ones are
 *  left out, so the quick change's spent sandboxes never push an open draft off the list. */
export async function listDrafts(projectId: string): Promise<DraftItem[]> {
  const out: DraftItem[] = [];
  for (const state of ['open', 'in_review'] as const) {
    let cursor: string | null = null;
    for (let page = 0; page < 10; page += 1) {
      const r: { items: DraftItem[]; next: string | null } = await call(`${pj(projectId)}/sandboxes?state=${state}&limit=200${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
      out.push(...r.items);
      cursor = r.next;
      if (!cursor) break;
    }
  }
  return out.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}
export const startDraft = (projectId: string, name: string, tools: string[]) =>
  call<{ id: string }>(`${pj(projectId)}/sandboxes`, post({ name, tools }));
export const readDraft = (sid: string) => call<DraftItem & { changes: DraftChange[] }>(sb(sid));
export const versions = (sid: string, table: string, ids: string[]) =>
  call<{ items: Array<{ table: string; id: string; version: number }> }>(`${sb(sid)}/versions`, post({ rows: [{ table, ids }] }));
export const stage = (sid: string, changes: unknown[]) =>
  call<{ items: DraftChange[] }>(`${sb(sid)}/changes`, { method: 'PUT', body: JSON.stringify({ changes }) });
export const unstage = (sid: string, cid: number) => call<null>(`${sb(sid)}/changes/${cid}`, { method: 'DELETE' });
export const share = (sid: string, shared: boolean) => call<{ shared: boolean }>(`${sb(sid)}/share`, post({ shared }));
export const submit = (sid: string, mode: 'review' | 'apply') => call<{ ok: boolean; state: string; applied?: unknown[] }>(`${sb(sid)}/submit`, post({ mode }));
export const rebase = (sid: string) => call<{ moved: number; merged?: number; cleared?: number; conflicts: unknown[] }>(`${sb(sid)}/rebase`, post({}));
export const abandon = (sid: string) => call<{ state: string }>(`${sb(sid)}/abandon`, post({}));
export const registry = (projectId: string) => call<{ tables: RegistryTable[] }>(`${pj(projectId)}/registry`);

/** The rows a person picks from when they add a change: things and scenes, with a readable label each. */
export async function things(projectId: string): Promise<Array<{ id: string; label: string }>> {
  const r = await call<{ items: Array<{ id: string; label: string | null; kind: string }> }>(`${pj(projectId)}/items?limit=200`);
  return r.items.map((x) => ({ id: x.id, label: x.label?.trim() || x.kind }));
}
export async function shootDays(projectId: string): Promise<Array<{ id: string; label: string; day: number; date: string | null }>> {
  const r = await call<{ items: Array<{ id: string; day_number: number; shoot_date: string | null }> }>(`${pj(projectId)}/schedule/days`);
  return r.items.map((x) => ({ id: x.id, day: x.day_number, date: x.shoot_date, label: `Day ${x.day_number}${x.shoot_date ? `, ${x.shoot_date}` : ''}` }));
}
export interface BreakdownRead {
  categories: Array<{ id: string; label: string }>;
  elements: Array<{ id: string; label: string; status: string | null }>;
}
export async function breakdown(projectId: string): Promise<BreakdownRead> {
  const r = await call<{ categories: Array<{ id: string; label: string }>; elements: Array<{ id: string; name: string; status: string | null }> }>(`${pj(projectId)}/breakdown`);
  return { categories: r.categories.map((c) => ({ id: c.id, label: c.label })), elements: r.elements.map((e) => ({ id: e.id, label: e.name, status: e.status })) };
}
export async function scenes(projectId: string): Promise<Array<{ id: string; label: string; note: string | null }>> {
  const r = await call<{ items: Array<{ id: string; scene_number: number | null; heading: string | null; note: string | null }> }>(`${pj(projectId)}/scenes?limit=200`);
  return r.items.map((x) => ({ id: x.id, label: [x.scene_number, x.heading].filter((v) => v !== null && v !== '').join('. ') || 'Scene', note: x.note }));
}
