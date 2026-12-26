import { createHash } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adminClient, createCast, createPersona, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// Intake as a layer (BACKLOG 3.87 + 3.88, slice 2a; migration 20261226130000_intake_layer): source, meta, state and the
// thing it became. Still a person's own: only they read or change it, only three columns can change, and 500 a day.
let cast: Cast;
let projectId: string;
let otherProject: string;
let db: pg.Client;

const key = (s: string) => `ik1:note:${createHash('sha256').update(s).digest('hex')}`;
async function keep(p: Persona, raw: string, pid = projectId) {
  return p.client.from('intake_items').insert({ project_id: pid, key: key(`${raw} ${Date.now()} ${Math.random()}`), raw }).select('*').single();
}

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Intake layer'));
  const p = await cast.sam.client.from('projects').insert({ title: 'Other', creator_id: cast.sam.id }).select('id').single();
  otherProject = p.data!.id;
});
afterAll(async () => {
  await destroyCast(cast);
  await db.end();
});

describe('the intake layer', () => {
  it('an insert with only the columns Capture sends still works and reads back with the defaults', async () => {
    const r = await keep(cast.sam, 'a jotted thought');
    expect(r.error).toBeNull();
    expect(r.data).toMatchObject({ source: 'capture', state: 'kept', meta: {}, promoted_item: null });
    expect(r.data!.updated_at).toBeTruthy();
  });

  it('the owner changes state and meta', async () => {
    const r = await keep(cast.sam, 'a link to look at');
    const u = await cast.sam.client.from('intake_items').update({ state: 'dismissed', meta: { title: 'Look later' } }).eq('id', r.data!.id).select('state, meta, updated_at').single();
    expect(u.error).toBeNull();
    expect(u.data).toMatchObject({ state: 'dismissed', meta: { title: 'Look later' } });
    expect(Date.parse(u.data!.updated_at)).toBeGreaterThanOrEqual(Date.parse(r.data!.updated_at));
  });

  it('what was typed, its key and its project cannot change', async () => {
    const r = await keep(cast.sam, 'fixed words');
    for (const patch of [{ raw: 'other words' }, { key: key('other') }, { project_id: otherProject }]) {
      const u = await cast.sam.client.from('intake_items').update(patch).eq('id', r.data!.id).select('id');
      expect(u.error, JSON.stringify(patch)).not.toBeNull();
    }
    const back = await cast.sam.client.from('intake_items').select('raw, project_id').eq('id', r.data!.id).single();
    expect(back.data).toEqual({ raw: 'fixed words', project_id: projectId });
  });

  it('crew see none of another person’s intake and cannot change it', async () => {
    const r = await keep(cast.sam, 'Sam only');
    expect((await cast.jordan.client.from('intake_items').select('id').eq('id', r.data!.id)).data).toEqual([]);
    const u = await cast.jordan.client.from('intake_items').update({ state: 'dismissed' }).eq('id', r.data!.id).select('id');
    expect(u.data ?? []).toEqual([]);
  });

  it('an outsider cannot add to the project, and a visitor reaches nothing', async () => {
    expect((await keep(cast.riley, 'sneaky')).error).not.toBeNull();
    const anon = await db.query(`select has_table_privilege('anon', 'public.intake_items', 'select') s`);
    expect(anon.rows[0].s).toBe(false);
  });

  it('a promoted item points at the thing it became; deleting that thing keeps the item', async () => {
    const scene = await cast.sam.client.from('scenes').insert({ project_id: projectId, scene_number: 7, title: 'ROOF' }).select('id').single();
    expect(scene.error).toBeNull();
    const r = await keep(cast.sam, 'became a scene');
    const u = await cast.sam.client.from('intake_items').update({ state: 'promoted', promoted_item: scene.data!.id }).eq('id', r.data!.id).select('promoted_item').single();
    expect(u.error).toBeNull();
    expect(u.data!.promoted_item).toBe(scene.data!.id);
    expect((await cast.sam.client.from('scenes').delete().eq('id', scene.data!.id)).error).toBeNull();
    const back = await cast.sam.client.from('intake_items').select('state, promoted_item').eq('id', r.data!.id).single();
    expect(back.data).toEqual({ state: 'promoted', promoted_item: null });
  });

  it('a promoted item from another project is refused, and so is promoted_item without promoted', async () => {
    const scene = await cast.sam.client.from('scenes').insert({ project_id: otherProject, scene_number: 1, title: 'ELSEWHERE' }).select('id').single();
    const r = await keep(cast.sam, 'cross project');
    expect((await cast.sam.client.from('intake_items').update({ state: 'promoted', promoted_item: scene.data!.id }).eq('id', r.data!.id)).error?.code).toBe('23503');
    const local = await cast.sam.client.from('scenes').insert({ project_id: projectId, scene_number: 8, title: 'HERE' }).select('id').single();
    expect((await cast.sam.client.from('intake_items').update({ promoted_item: local.data!.id }).eq('id', r.data!.id)).error?.code).toBe('23514');
  });

  it('the 501st item in a day is refused with intake_daily_cap', async () => {
    const dana = await createPersona('dana');
    try {
      expect((await adminClient().from('project_crew').insert({ project_id: projectId, user_id: dana.id, status: 'confirmed' })).error).toBeNull();
      await db.query(
        `insert into public.intake_items (user_id, project_id, key, raw)
         select $1, $2, 'ik1:note:' || encode(sha256(('cap ' || g)::bytea), 'hex'), 'item ' || g from generate_series(1, 500) g`,
        [dana.id, projectId]);
      const r = await keep(dana, 'one too many');
      expect(r.error?.code).toBe('P0001');
      expect(r.error?.message).toContain('intake_daily_cap');
    } finally {
      await destroyCast({ dana });
    }
  });

  it('intake is never written to the event log', async () => {
    const r = await keep(cast.sam, 'private spark');
    await cast.sam.client.from('intake_items').update({ state: 'dismissed' }).eq('id', r.data!.id);
    expect((await db.query('select count(*)::int n from public.project_events where row_id = $1', [r.data!.id])).rows[0].n).toBe(0);
  });
});
