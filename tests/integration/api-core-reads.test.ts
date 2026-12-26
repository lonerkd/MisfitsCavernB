import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { getMe } from '@/lib/api/handlers/me';
import { listProjects, projectSummary } from '@/lib/api/handlers/projects';
import { getEntity, listEntities, listItems, listLinks } from '@/lib/api/handlers/entities';
import type { Principal } from '@/lib/api/principal';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// The v1 read surface for people (BACKLOG 3.88, build pack slice 8, P8a): each handler run with the persona's own
// client, so RLS and the API's own access check decide what comes back. Jordan is a contributor with the Writer craft
// (no paperwork.read); Riley is an outsider, and pending crew on one project.
let cast: Cast;
let pid: string;
let privatePid: string;
let pendingPid: string;
let db: pg.Client;
const ids: Record<string, string> = {};

const me = (p: Persona): Principal => ({ kind: 'person', userId: p.id });
const q = (s = '') => new URLSearchParams(s);
async function refused(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}
async function one<T>(r: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await r;
  expect(error).toBeNull();
  return data as T;
}

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId: pid } = await createCrewedProject(cast, 'Core reads'));
  expect((await cast.sam.client.from('project_crew').update({ role: 'contributor', craft: 'Writer' }).eq('project_id', pid).eq('user_id', cast.jordan.id)).error).toBeNull();
  privatePid = (await one(cast.sam.client.from('projects').insert({ title: 'Private', creator_id: cast.sam.id, visibility: 'private' }).select('id').single()) as { id: string }).id;
  expect((await cast.sam.client.from('project_crew').insert({ project_id: privatePid, user_id: cast.jordan.id, status: 'confirmed' })).error).toBeNull();
  pendingPid = (await one(cast.sam.client.from('projects').insert({ title: 'Pending', creator_id: cast.sam.id }).select('id').single()) as { id: string }).id;
  expect((await cast.sam.client.from('project_crew').insert({ project_id: pendingPid, user_id: cast.riley.id, status: 'pending' })).error).toBeNull();

  ids.scene = (await one(cast.sam.client.from('scenes').insert({ project_id: pid, scene_number: 1, title: 'KITCHEN', heading: 'INT. KITCHEN - NIGHT' }).select('id').single()) as { id: string }).id;
  ids.character = (await one(cast.sam.client.from('characters').insert({ project_id: pid, name: 'MARA' }).select('id').single()) as { id: string }).id;
  ids.media = (await one(cast.sam.client.from('media').insert({ project_id: pid, kind: 'link', external_url: 'https://example.com/ref', title: 'Hidden ref', created_by: cast.sam.id }).select('id').single()) as { id: string }).id;
  await db.query('update public.media set hidden_at = now() where id = $1', [ids.media]);
  ids.doc = (await one(cast.sam.client.from('project_documents').insert({ project_id: pid, kind: 'release', title: 'Location release', created_by: cast.sam.id }).select('id').single()) as { id: string }).id;
  ids.item = (await one(cast.sam.client.from('project_items').insert({ project_id: pid, kind: 'episode', label: 'Pilot', fields: { logline: 'It starts' }, created_by: cast.sam.id }).select('id').single()) as { id: string }).id;
  for (const [from, to, kind] of [[ids.scene, ids.character, 'appears'], [ids.scene, ids.media, 'reference'], [ids.item, ids.doc, 'needs']]) {
    expect((await cast.sam.client.from('links').insert({ project_id: pid, from_entity: from, to_entity: to, kind, created_by: cast.sam.id })).error).toBeNull();
  }
});
afterAll(async () => {
  await destroyCast(cast);
  await db.end();
});

describe('me and projects', () => {
  it('me returns the person', async () => {
    expect(await getMe(cast.sam.client, me(cast.sam), q())).toEqual({ kind: 'person', user_id: cast.sam.id, username: cast.sam.username, avatar_url: null });
  });

  it('the list has created and confirmed projects only, with each role', async () => {
    const sam = await listProjects(cast.sam.client, me(cast.sam), q('limit=200'));
    expect(sam.items.filter((p) => [pid, privatePid, pendingPid].includes(p.id)).map((p) => p.role)).toEqual(['owner', 'owner', 'owner']);
    const jordan = (await listProjects(cast.jordan.client, me(cast.jordan), q())).items.map((p) => p.id);
    expect(jordan).toContain(pid);
    expect(jordan).not.toContain(privatePid);
    expect((await listProjects(cast.jordan.client, me(cast.jordan), q())).items.find((p) => p.id === pid)).toMatchObject({ role: 'contributor', pack: expect.any(String), stage: { phase: 'development' } });
    expect((await listProjects(cast.riley.client, me(cast.riley), q())).items.map((p) => p.id)).not.toContain(pendingPid);
  });

  it('an archived project is left out unless asked for, and pages carry next', async () => {
    const a = (await one(cast.sam.client.from('projects').insert({ title: 'Archived', creator_id: cast.sam.id, archived_at: new Date().toISOString() }).select('id').single()) as { id: string }).id;
    expect((await listProjects(cast.sam.client, me(cast.sam), q())).items.map((p) => p.id)).not.toContain(a);
    expect((await listProjects(cast.sam.client, me(cast.sam), q('archived=include'))).items.map((p) => p.id)).toContain(a);
    const first = await listProjects(cast.sam.client, me(cast.sam), q('limit=1&archived=include'));
    expect(first.items).toHaveLength(1);
    const second = await listProjects(cast.sam.client, me(cast.sam), q(`limit=1&archived=include&cursor=${first.next}`));
    expect(second.items[0].id).not.toBe(first.items[0].id);
  });

  it('the summary counts what project_state counts, and never returns the share token or settings', async () => {
    const s = await projectSummary(cast.sam.client, me(cast.sam), pid, q());
    const state = await one(cast.sam.client.rpc('project_state', { p_project: pid })) as { graph: Record<string, number> };
    expect(s.counts).toMatchObject({ scenes: state.graph.scenes, characters: state.graph.characters, items: state.graph.items });
    expect(s.counts.scenes).toBe(1);
    expect(s).toMatchObject({ role: 'owner', stage: { phase: 'development', index: 0 }, events: { can_read: true } });
    expect(s.stage.of).toBeGreaterThan(1);
    expect(s.kinds.length).toBeGreaterThan(0);
    expect(JSON.stringify(s)).not.toMatch(/share_token|"settings"/);
  });

  it('a viewer reads the summary with events.can_read false', async () => {
    await cast.sam.client.from('project_crew').update({ role: 'viewer' }).eq('project_id', pid).eq('user_id', cast.jordan.id);
    try {
      expect((await projectSummary(cast.jordan.client, me(cast.jordan), pid, q())).events.can_read).toBe(false);
    } finally {
      await cast.sam.client.from('project_crew').update({ role: 'contributor' }).eq('project_id', pid).eq('user_id', cast.jordan.id);
    }
  });
});

describe('things, links and items', () => {
  it('entities page with next and filter by label', async () => {
    const first = await listEntities(cast.sam.client, me(cast.sam), pid, q('limit=2'));
    expect(first.items).toHaveLength(2);
    expect(first.next).not.toBeNull();
    const rest = await listEntities(cast.sam.client, me(cast.sam), pid, q(`limit=50&cursor=${first.next}`));
    expect(new Set([...first.items, ...rest.items].map((e) => e.id)).size).toBe(first.items.length + rest.items.length);
    expect((await listEntities(cast.sam.client, me(cast.sam), pid, q('q=kitch'))).items.map((e) => e.id)).toEqual([ids.scene]);
    expect((await listEntities(cast.sam.client, me(cast.sam), pid, q('q=%25'))).items).toEqual([]);
  });

  it('a hidden file and a paperwork document are left out for crew, kept for the owner', async () => {
    const sam = (await listEntities(cast.sam.client, me(cast.sam), pid, q('limit=200'))).items.map((e) => e.id);
    expect(sam).toEqual(expect.arrayContaining([ids.media, ids.doc]));
    const jordan = (await listEntities(cast.jordan.client, me(cast.jordan), pid, q('limit=200'))).items.map((e) => e.id);
    expect(jordan).toEqual(expect.arrayContaining([ids.scene, ids.character, ids.item]));
    expect(jordan).not.toContain(ids.media);
    expect(jordan).not.toContain(ids.doc);
  });

  it('one thing comes with its row and its visible links', async () => {
    const sam = await getEntity(cast.sam.client, me(cast.sam), pid, ids.scene, q());
    expect(sam.entity).toMatchObject({ id: ids.scene, kind: 'scene' });
    expect(sam.row).toMatchObject({ id: ids.scene, heading: 'INT. KITCHEN - NIGHT' });
    expect(sam.links.map((l) => l.to).sort()).toEqual([ids.character, ids.media].sort());
    const jordan = await getEntity(cast.jordan.client, me(cast.jordan), pid, ids.scene, q());
    expect(jordan.links.map((l) => l.to)).toEqual([ids.character]);
    expect((await refused(getEntity(cast.jordan.client, me(cast.jordan), pid, ids.media, q()))).status).toBe(404);
    expect((await refused(getEntity(cast.jordan.client, me(cast.jordan), pid, ids.doc, q()))).status).toBe(404);
  });

  it('links to a thing the reader cannot see are dropped', async () => {
    expect((await listLinks(cast.sam.client, me(cast.sam), pid, q())).items).toHaveLength(3);
    const jordan = await listLinks(cast.jordan.client, me(cast.jordan), pid, q());
    expect(jordan.items.map((l) => l.kind)).toEqual(['appears']);
    expect((await listLinks(cast.sam.client, me(cast.sam), pid, q(`entity=${ids.item}`))).items.map((l) => l.kind)).toEqual(['needs']);
  });

  it('items filter by kind', async () => {
    expect((await listItems(cast.jordan.client, me(cast.jordan), pid, q('kind=episode'))).items).toMatchObject([{ id: ids.item, label: 'Pilot', fields: { logline: 'It starts' } }]);
    expect((await listItems(cast.jordan.client, me(cast.jordan), pid, q('kind=season'))).items).toEqual([]);
  });
});

describe('who gets nothing', () => {
  it('an outsider, pending crew and crew on a private project get 404 on every project route', async () => {
    for (const [who, project] of [[cast.riley, pid], [cast.riley, pendingPid], [cast.jordan, privatePid]] as const) {
      for (const call of [
        () => projectSummary(who.client, me(who), project, q()),
        () => listEntities(who.client, me(who), project, q()),
        () => getEntity(who.client, me(who), project, ids.scene, q()),
        () => listLinks(who.client, me(who), project, q()),
        () => listItems(who.client, me(who), project, q()),
      ]) expect((await refused(call())).status).toBe(404);
    }
  });

  it('a bad cursor, kind or unknown field is a 400 that names it', async () => {
    expect((await refused(listEntities(cast.sam.client, me(cast.sam), pid, q('cursor=abc')))).details).toMatchObject({ reason: 'bad_cursor' });
    expect((await refused(listItems(cast.sam.client, me(cast.sam), pid, q('kind=Bad-Kind')))).details).toMatchObject({ reason: 'bad_kind' });
    expect((await refused(listLinks(cast.sam.client, me(cast.sam), pid, q('since=1')))).details).toMatchObject({ reason: 'unknown_field' });
  });
});
