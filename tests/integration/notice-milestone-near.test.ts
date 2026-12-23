import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Client as Pg } from 'pg';
import { adminClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, setVisibility, addSceneWithCast } from './support/project';

// BACKLOG 3.53: the Path's "one step from done". When exactly one location is left to confirm, one permit left to clear, or one role
// left to cast (and there were at least two), the owner and the confirmed leads hear about it once. Sam owns; Jordan is a confirmed
// lead; Riley is an outsider and hears nothing.
let cast: Cast;
let projectId: string;
const admin = adminClient;

const run = async () => {
  const pg = new Pg({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await pg.connect();
  try { await pg.query('select internal.notify_milestones_near()'); } finally { await pg.end(); }
};
const notices = async (userId: string) =>
  (await admin().from('notifications').select('title, body, link').eq('user_id', userId).eq('type', 'milestone_near').order('created_at')).data ?? [];
const must = <T extends { error: unknown }>(res: T): T => { if (res.error) throw res.error; return res; };

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Nearly done'));
  must(await admin().from('project_crew').update({ role: 'lead' }).eq('project_id', projectId).eq('user_id', cast.jordan.id));
});
afterAll(async () => { await destroyCast(cast); });

describe('locations: one left to confirm', () => {
  it('says nothing with one location, or with two that are both open', async () => {
    must(await admin().from('project_locations').insert({ project_id: projectId, name: 'HARBOR', status: 'scouting', permit: 'not_needed' }));
    await run();
    must(await admin().from('project_locations').insert({ project_id: projectId, name: 'LIGHTHOUSE', status: 'scouting', permit: 'not_needed' }));
    await run();
    expect(await notices(cast.sam.id)).toHaveLength(0);
  });

  it('tells the owner and the lead once, by name, when only one is left; not an outsider', async () => {
    must(await admin().from('project_locations').update({ status: 'confirmed' }).eq('project_id', projectId).eq('name', 'HARBOR'));
    await run();
    await run();
    const sam = await notices(cast.sam.id);
    expect(sam).toHaveLength(1);
    expect(sam[0].title).toBe('One location left: LIGHTHOUSE');
    expect(sam[0].body).toContain('LIGHTHOUSE is the last location still to confirm');
    expect(sam[0].link).toBe(`/studio?project=${projectId}&tab=production&view=locations`);
    expect(await notices(cast.jordan.id)).toHaveLength(1);
    expect(await notices(cast.riley.id)).toHaveLength(0);
  });

  it('says nothing once the last one is confirmed too', async () => {
    must(await admin().from('project_locations').update({ status: 'confirmed' }).eq('project_id', projectId).eq('name', 'LIGHTHOUSE'));
    await run();
    expect(await notices(cast.sam.id)).toHaveLength(1);
  });
});

describe('permits: one left to clear', () => {
  it('tells once about the last open permit', async () => {
    must(await admin().from('project_locations').update({ permit: 'needed' }).eq('project_id', projectId).eq('name', 'LIGHTHOUSE'));
    await run();
    await run();
    const rows = (await notices(cast.sam.id)).filter((n) => n.title.startsWith('One permit left'));
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe('One permit left: LIGHTHOUSE');
    expect(rows[0].link).toBe(`/studio?project=${projectId}&tab=production&view=paperwork`);
  });
});

describe('casting: one role left to cast', () => {
  it('tells once about the last role without someone cast', async () => {
    const sceneId = await addSceneWithCast(admin() as never, projectId, { scene_number: 1, ordinal: 0, heading: 'INT. HALL - DAY', title: 'INT. HALL - DAY' }, ['MAYA', 'IVY']);
    expect(sceneId).toBeTruthy();
    const ids = Object.fromEntries(((await admin().from('characters').select('id, name').eq('project_id', projectId)).data ?? []).map((c) => [c.name, c.id]));
    await run();
    expect((await notices(cast.sam.id)).filter((n) => n.title.startsWith('One role left'))).toHaveLength(0);
    must(await admin().from('character_castings').insert({ project_id: projectId, character_id: ids.MAYA, character_name: 'MAYA', crew_user_id: cast.jordan.id, created_by: cast.sam.id }));
    await run();
    await run();
    const rows = (await notices(cast.sam.id)).filter((n) => n.title.startsWith('One role left'));
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe('One role left: IVY');
    expect(rows[0].link).toBe(`/studio?project=${projectId}&tab=production&view=cast`);
  });
});

describe('casting: omitted scenes are out of it (20261212000200)', () => {
  it('a role only in an omitted scene is not the role left to cast', async () => {
    const other = await createCrewedProject(cast, 'Nearly cast');
    await addSceneWithCast(admin() as never, other.projectId, { scene_number: 1, ordinal: 0, heading: 'INT. DOCK - DAY', title: 'INT. DOCK - DAY' }, ['ANNA', 'BEA']);
    const cut = await addSceneWithCast(admin() as never, other.projectId, { scene_number: 2, ordinal: 1, heading: 'INT. CUT - DAY', title: 'INT. CUT - DAY' }, ['CUTMAN']);
    must(await admin().from('scenes').update({ omitted: true }).eq('id', cut));
    const ids = Object.fromEntries(((await admin().from('characters').select('id, name').eq('project_id', other.projectId)).data ?? []).map((c) => [c.name, c.id]));
    must(await admin().from('character_castings').insert({ project_id: other.projectId, character_id: ids.ANNA, character_name: 'ANNA', crew_user_id: cast.jordan.id, created_by: cast.sam.id }));
    await run();
    const told = (await admin().from('notifications').select('title, link').eq('user_id', cast.sam.id).eq('type', 'milestone_near')).data ?? [];
    const here = told.filter((n) => n.link?.includes(other.projectId) && n.title.startsWith('One role left'));
    // BEA is the one role left: CUTMAN, only in the cut scene, is no role, so it is not "two left" and not named.
    expect(here.map((n) => n.title)).toEqual(['One role left: BEA']);
  });
});

describe('who is told', () => {
  it('a lead of a private project is not told (they cannot open it), the owner still is', async () => {
    const other = await createCrewedProject(cast, 'Private nearly');
    must(await admin().from('project_crew').update({ role: 'lead' }).eq('project_id', other.projectId).eq('user_id', cast.jordan.id));
    await setVisibility(cast, other.projectId, 'private');
    must(await admin().from('project_locations').insert([
      { project_id: other.projectId, name: 'PIER', status: 'confirmed', permit: 'not_needed' },
      { project_id: other.projectId, name: 'BARN', status: 'scouting', permit: 'not_needed' },
    ]));
    const before = { sam: (await notices(cast.sam.id)).length, jordan: (await notices(cast.jordan.id)).length };
    await run();
    expect((await notices(cast.sam.id)).length).toBe(before.sam + 1);
    expect((await notices(cast.jordan.id)).length).toBe(before.jordan);
  });

  it('the log of what was said is out of reach to signed-in people', async () => {
    expect((await cast.riley.client.from('context_notices').select('key')).data ?? []).toEqual([]);
  });
});
