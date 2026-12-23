import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { Client as Pg } from 'pg';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// BACKLOG 3.57: a guide tick is the project's, shared by everyone who can open it. Sam owns; Jordan is confirmed crew (first a viewer,
// then made a contributor); Riley is an outsider. Anyone who can open the project reads the ticks; those who shape
// it tick and untick; nobody edits a row; an outsider sees and writes nothing.
let cast: Cast;
let projectId: string;
const ticks = (client: { from: (t: string) => any }, pid = projectId) => client.from('project_guide_ticks').select('step_key, ticked_by').eq('project_id', pid).order('step_key');

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Ticks'));
});
afterAll(async () => { await destroyCast(cast); });

describe('project_guide_ticks', () => {
  it('Sam ticks a step, credited to him; Jordan and Sam both read it; Riley and a visitor see nothing', async () => {
    const r = await cast.sam.client.from('project_guide_ticks').insert({ project_id: projectId, step_key: 'brief', ticked_by: cast.sam.id });
    expect(r.error).toBeNull();
    expect((await ticks(cast.sam.client)).data).toEqual([{ step_key: 'brief', ticked_by: cast.sam.id }]);
    expect((await ticks(cast.jordan.client)).data).toEqual([{ step_key: 'brief', ticked_by: cast.sam.id }]);
    expect((await ticks(cast.riley.client)).data).toEqual([]);
    expect((await ticks(anonClient())).data ?? []).toEqual([]);
  });

  it('a tick cannot be credited to someone else, and the same step is one row', async () => {
    const forged = await cast.sam.client.from('project_guide_ticks').insert({ project_id: projectId, step_key: 'scope', ticked_by: cast.jordan.id });
    expect(forged.error).not.toBeNull();
    const again = await cast.sam.client.from('project_guide_ticks').insert({ project_id: projectId, step_key: 'brief', ticked_by: cast.sam.id });
    expect(again.error?.code).toBe('23505');
  });

  it('a viewer reads but cannot tick or untick; a contributor can', async () => {
    expect((await adminClient().from('project_crew').update({ role: 'viewer' }).eq('project_id', projectId).eq('user_id', cast.jordan.id)).error).toBeNull();
    const no = await cast.jordan.client.from('project_guide_ticks').insert({ project_id: projectId, step_key: 'scope', ticked_by: cast.jordan.id });
    expect(no.error).not.toBeNull();
    await cast.jordan.client.from('project_guide_ticks').delete().eq('project_id', projectId).eq('step_key', 'brief');
    expect((await ticks(adminClient())).data?.map((t: { step_key: string }) => t.step_key)).toEqual(['brief']);

    expect((await adminClient().from('project_crew').update({ role: 'contributor' }).eq('project_id', projectId).eq('user_id', cast.jordan.id)).error).toBeNull();
    expect((await cast.jordan.client.from('project_guide_ticks').insert({ project_id: projectId, step_key: 'scope', ticked_by: cast.jordan.id })).error).toBeNull();
    expect((await ticks(cast.sam.client)).data).toEqual([{ step_key: 'brief', ticked_by: cast.sam.id }, { step_key: 'scope', ticked_by: cast.jordan.id }]);
    await cast.jordan.client.from('project_guide_ticks').delete().eq('project_id', projectId).eq('step_key', 'scope');
    expect((await ticks(cast.sam.client)).data).toEqual([{ step_key: 'brief', ticked_by: cast.sam.id }]);
  });

  it('Riley can neither tick nor untick on a project that is not theirs', async () => {
    expect((await cast.riley.client.from('project_guide_ticks').insert({ project_id: projectId, step_key: 'riley', ticked_by: cast.riley.id })).error).not.toBeNull();
    await cast.riley.client.from('project_guide_ticks').delete().eq('project_id', projectId);
    expect((await ticks(adminClient())).data).toHaveLength(1);
  });

  it('a row is never edited, and a step key must be plain', async () => {
    await cast.sam.client.from('project_guide_ticks').update({ ticked_by: cast.jordan.id }).eq('project_id', projectId).eq('step_key', 'brief');
    expect((await ticks(adminClient())).data).toEqual([{ step_key: 'brief', ticked_by: cast.sam.id }]);
    for (const bad of ['', 'has space', 'x'.repeat(81), 'Drop;Table']) {
      expect((await cast.sam.client.from('project_guide_ticks').insert({ project_id: projectId, step_key: bad, ticked_by: cast.sam.id })).error).not.toBeNull();
    }
  });

  it('deleting the project takes its ticks with it', async () => {
    const other = await createCrewedProject(cast, 'Ticks gone');
    await cast.sam.client.from('project_guide_ticks').insert({ project_id: other.projectId, step_key: 'brief', ticked_by: cast.sam.id });
    await adminClient().from('projects').delete().eq('id', other.projectId);
    expect((await ticks(adminClient(), other.projectId)).data).toEqual([]);
  });

  it('the migration carries over the ticks people already made: once per step, credited to who made it, odd keys left out', async () => {
    const old = await createCrewedProject(cast, 'Old ticks');
    expect((await adminClient().from('guide_progress').insert([
      { user_id: cast.sam.id, project_id: old.projectId, done: ['a', 'b', 'bad key'] },
      { user_id: cast.jordan.id, project_id: old.projectId, done: ['b', 'c'] },
    ])).error).toBeNull();
    // The copy statement from the migration file itself, run again (it is safe to repeat).
    const sql = readFileSync('supabase/migrations/20261206000700_project_guide_ticks.sql', 'utf8');
    const copy = sql.slice(sql.indexOf('INSERT INTO public.project_guide_ticks'));
    const pg = new Pg({ connectionString: process.env.SUPABASE_TEST_DB_URL });
    await pg.connect();
    try { await pg.query(copy); await pg.query(copy); } finally { await pg.end(); }
    const rows = (await ticks(adminClient(), old.projectId)).data as { step_key: string; ticked_by: string }[];
    expect(rows.map((r) => r.step_key)).toEqual(['a', 'b', 'c']);
    expect(rows.find((r) => r.step_key === 'c')?.ticked_by).toBe(cast.jordan.id);
  });
});
