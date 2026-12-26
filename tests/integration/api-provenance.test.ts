import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { addItems } from '@/lib/api/handlers/intake';
import { promoteIntake } from '@/lib/api/handlers/promote';
import { getProvenance } from '@/lib/api/handlers/provenance';
import { type Principal } from '@/lib/api/principal';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// Where a thing came from (BACKLOG 3.88, build pack slice 5, 2.4): the walk over the four reserved link kinds, read with
// each persona's own client, so RLS and the per-row check decide which nodes show.
let cast: Cast;
let projectId: string;
let db: pg.Client;

const me = (p: Persona): Principal => ({ kind: 'person', userId: p.id });
const walk = (p: Persona, eid: string, params = '') => getProvenance(p.client, me(p), projectId, eid, new URLSearchParams(params));
async function refused(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}
let n = 0;
/** An open-kind thing (its entity is made by the item's trigger). */
async function item(label: string, kind = 'idea') {
  const r = await cast.sam.client.from('project_items').insert({ project_id: projectId, kind, label: `${label} ${++n}`, fields: {} }).select('id').single();
  expect(r.error).toBeNull();
  return r.data!.id;
}
async function scene(title: string) {
  const r = await cast.sam.client.from('scenes').insert({ project_id: projectId, scene_number: 100 + ++n, title }).select('id').single();
  expect(r.error).toBeNull();
  return r.data!.id;
}
async function link(from: string, to: string, kind: string, by: Persona = cast.sam) {
  const r = await by.client.from('links').insert({ project_id: projectId, from_entity: from, to_entity: to, kind, created_by: by.id });
  expect(r.error).toBeNull();
}
async function media(by: Persona, hidden: boolean) {
  const r = await by.client.from('media').insert({ project_id: projectId, kind: 'link', title: `ref ${++n}`, external_url: `https://example.com/p/${n}`, created_by: by.id }).select('id').single();
  expect(r.error).toBeNull();
  if (hidden) await db.query('update public.media set hidden_at = now() where id = $1', [r.data!.id]);
  return r.data!.id;
}

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Provenance'));
});
afterEach(async () => {
  await db.query(`delete from internal.api_meter where principal = any($1)`, [[cast.sam, cast.jordan, cast.riley].map((p) => `u:${p.id}`)]);
});
afterAll(async () => {
  await destroyCast(cast);
  await db.end();
});

describe('the walk', () => {
  it('walk_follows_the_four_kinds_both_ways', async () => {
    const root = await item('root');
    const a = await item('a'), b = await item('b'), c = await item('c'), d = await item('d');
    await link(root, a, 'derived_from');
    await link(b, root, 'informed_by');
    await link(root, c, 'constrained_by');
    await link(d, root, 'released_as');
    const r = await walk(cast.sam, root, 'depth=1');
    expect(new Set(r.nodes.map((x) => x.id))).toEqual(new Set([root, a, b, c, d]));
    expect(r.edges).toHaveLength(4);
    expect(r.kept_from).toBeNull();
  });

  it('about_and_mention_links_are_ignored', async () => {
    const root = await item('root'), a = await item('a'), b = await item('b');
    await link(root, a, 'about');
    await link(root, b, 'mention');
    const r = await walk(cast.sam, root);
    expect(r.nodes.map((x) => x.id)).toEqual([root]);
    expect(r.edges).toEqual([]);
  });

  it('depth_caps_the_walk', async () => {
    const ids = [await item('d0'), await item('d1'), await item('d2'), await item('d3')];
    for (let i = 0; i < 3; i++) await link(ids[i], ids[i + 1], 'derived_from');
    expect((await walk(cast.sam, ids[0], 'depth=1')).nodes).toHaveLength(2);
    expect((await walk(cast.sam, ids[0], 'depth=2')).nodes).toHaveLength(3);
    expect((await walk(cast.sam, ids[0])).nodes).toHaveLength(4);
    expect((await refused(walk(cast.sam, ids[0], 'depth=7'))).details.reason).toBe('bad_depth');
  });

  it('two_hundred_nodes_sets_truncated', async () => {
    const root = await item('wide');
    const rows = Array.from({ length: 205 }, (_, i) => ({ project_id: projectId, kind: 'idea', label: `leaf ${i} ${++n}`, fields: {} }));
    const ins = await cast.sam.client.from('project_items').insert(rows).select('id');
    expect(ins.error).toBeNull();
    const links = ins.data!.map((x) => ({ project_id: projectId, from_entity: x.id, to_entity: root, kind: 'derived_from', created_by: cast.sam.id }));
    expect((await cast.sam.client.from('links').insert(links)).error).toBeNull();
    const r = await walk(cast.sam, root, 'depth=1');
    expect(r.nodes).toHaveLength(200);
    expect(r.truncated).toBe(true);
  });

  it('backwards_flag_on_a_scene_derived_from_a_later_deliverable', async () => {
    const s = await scene('backwards');
    const d = (await db.query(`insert into public.entities (id, project_id, kind, label) values (gen_random_uuid(), $1, 'deliverable', 'The trailer') returning id`, [projectId])).rows[0].id;
    await link(s, d, 'derived_from');
    const r = await walk(cast.sam, s);
    expect(r.nodes.find((x) => x.id === s)?.tier).toBe('craft');
    expect(r.nodes.find((x) => x.id === d)?.tier).toBe('release');
    expect(r.edges).toEqual([{ from: s, to: d, kind: 'derived_from', backwards: true }]);
  });
});

describe('what each person sees', () => {
  it('hidden_media_node_is_dropped_for_a_contributor_kept_for_its_uploader', async () => {
    const root = await item('with refs');
    const samsHidden = await media(cast.sam, true);
    const jordansHidden = await media(cast.jordan, true);
    await link(root, samsHidden, 'informed_by');
    await link(root, jordansHidden, 'informed_by');
    const asJordan = new Set((await walk(cast.jordan, root)).nodes.map((x) => x.id));
    expect(asJordan.has(samsHidden)).toBe(false);
    expect(asJordan.has(jordansHidden)).toBe(true);
    const asSam = await walk(cast.sam, root);
    expect(asSam.nodes.find((x) => x.id === samsHidden)?.tier).toBe('reference');
    expect(asSam.edges.filter((e) => e.from === root)).toHaveLength(2);
  });

  it('brand_rule_node_is_dropped_for_plain_crew', async () => {
    // A contributor shapes the project; a viewer is plain crew.
    expect((await cast.sam.client.from('project_crew').update({ role: 'viewer' }).eq('project_id', projectId).eq('user_id', cast.jordan.id)).error).toBeNull();
    try { await brandRuleCase(); } finally {
      expect((await cast.sam.client.from('project_crew').update({ role: 'contributor' }).eq('project_id', projectId).eq('user_id', cast.jordan.id)).error).toBeNull();
    }
  });
  async function brandRuleCase() {
    const root = await item('on brand');
    const rule = await cast.sam.client.from('brand_rules').insert({ project_id: projectId, kind: 'tone_note', text: `Warm, never smug ${++n}` }).select('id').single();
    expect(rule.error).toBeNull();
    await link(root, rule.data!.id, 'constrained_by');
    expect((await walk(cast.sam, root)).nodes.find((x) => x.id === rule.data!.id)?.tier).toBe('constraint');
    expect((await walk(cast.jordan, root)).nodes.map((x) => x.id)).toEqual([root]);
  }

  it('hidden_root_is_404', async () => {
    const hidden = await media(cast.sam, true);
    expect((await refused(walk(cast.jordan, hidden))).status).toBe(404);
    expect((await walk(cast.sam, hidden)).root).toBe(hidden);
  });

  it('outsider_is_404', async () => {
    const root = await item('private');
    expect((await refused(walk(cast.riley, root))).status).toBe(404);
  });

  it('kept_from_only_for_the_promoter', async () => {
    const kept = await addItems(cast.sam.client, me(cast.sam), projectId, JSON.stringify({ items: [`kept first ${Date.now()}`] }));
    const p = await promoteIntake(cast.sam.client, me(cast.sam), projectId, kept.added[0].id, JSON.stringify({ as: 'spark' }));
    const asSam = await walk(cast.sam, p.entity.id);
    expect(asSam.kept_from?.kept_at).toBe(kept.added[0].kept_at);
    expect(asSam.nodes[0].tier).toBe('spark');
    expect((await walk(cast.jordan, p.entity.id)).kept_from).toBeNull();
  });
});
