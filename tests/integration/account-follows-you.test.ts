import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, anonClient, type Cast } from './support/personas';

// What follows a person from device to device (migration 20261212200100): the new ui_prefs keys, private to their owner,
// and the two things kept with a script for every member (script_metadata.warning_dismissals and scene_marks).
let cast: Cast;
let projectId: string;
let scriptId: string;

beforeAll(async () => {
  cast = await createCast();
  const project = await cast.sam.client.from('projects').insert({ title: 'Follows You', creator_id: cast.sam.id }).select('id').single();
  if (project.error) throw project.error;
  projectId = project.data.id;
  const crew = await cast.sam.client.from('project_crew').insert({ project_id: projectId, user_id: cast.jordan.id, craft: 'Writer', status: 'confirmed' });
  if (crew.error) throw crew.error;
  const script = await cast.sam.client.from('scripts')
    .insert({ title: 'Draft One', content: 'INT. CAVE - NIGHT', created_by: cast.sam.id, last_edited_by: cast.sam.id, project_id: projectId, status: 'draft' })
    .select('id').single();
  if (script.error) throw script.error;
  scriptId = script.data.id;
});
afterAll(async () => { await destroyCast(cast); });

const set = (who: Cast['sam'], patch: Record<string, unknown>) => who.client.rpc('set_my_ui_prefs', { p_patch: patch as never });
const get = async (who: Cast['sam']) => (await who.client.rpc('get_my_ui_prefs')).data as Record<string, unknown>;

describe('ui_prefs that follow you', () => {
  it('keeps guidance, the island, breakdown mode, pairs, offers and seen phases', async () => {
    const patch = {
      guidance: { off: true, mutedProjects: [projectId] },
      island: { live: false, context: true, activity: true, caps: false, typing: true },
      breakdown_mode: true,
      pairs: [{ project: projectId, path: '/studio?tab=library' }],
      pair_offers: [projectId],
      seen_phases: [{ project: projectId, phase: 3 }],
    };
    const { error } = await set(cast.sam, patch);
    expect(error).toBeNull();
    expect(await get(cast.sam)).toMatchObject(patch);
  });

  it('are private: another person reads only their own', async () => {
    const theirs = await get(cast.jordan);
    expect(theirs.island ?? null).toBeNull();
    expect(theirs.pairs ?? null).toBeNull();
  });

  it('refuses a malformed value of each', async () => {
    for (const bad of [
      { guidance: { off: 'yes', mutedProjects: [] } },
      { guidance: { off: false, mutedProjects: ['not-a-uuid'] } },
      { island: { live: 'no' } },
      { island: { volume: true } },
      { breakdown_mode: 'on' },
      { pairs: [{ project: projectId, path: 'https://example.com' }] },
      { pairs: [{ project: 'x', path: '/studio' }] },
      { pair_offers: ['x'] },
      { seen_phases: [{ project: projectId, phase: 99 }] },
      { seen_phases: [{ project: projectId, phase: 1.5 }] },
    ]) expect((await set(cast.sam, bad)).error, JSON.stringify(bad)).not.toBeNull();
  });

  it('a signed-out caller saves nothing', async () => {
    expect((await anonClient().rpc('set_my_ui_prefs', { p_patch: { breakdown_mode: true } as never })).error).not.toBeNull();
  });
});

describe('kept with a script for every member', () => {
  it('the owner keeps dismissals and scene marks; a co-writer reads and changes them', async () => {
    const write = await cast.sam.client.from('script_metadata').upsert({ script_id: scriptId, warning_dismissals: ['w1'], scene_marks: { notes: { 'INT. CAVE - NIGHT': 'Darker' }, colors: {}, reads: {} } }, { onConflict: 'script_id' });
    expect(write.error).toBeNull();
    const read = await cast.jordan.client.from('script_metadata').select('warning_dismissals, scene_marks').eq('script_id', scriptId).single();
    expect(read.data?.warning_dismissals).toEqual(['w1']);
    const change = await cast.jordan.client.from('script_metadata').upsert({ script_id: scriptId, warning_dismissals: ['w1', 'w2'] }, { onConflict: 'script_id' });
    expect(change.error).toBeNull();
    const after = await cast.sam.client.from('script_metadata').select('warning_dismissals, scene_marks').eq('script_id', scriptId).single();
    expect(after.data?.warning_dismissals).toEqual(['w1', 'w2']);
    expect(after.data?.scene_marks).toMatchObject({ notes: { 'INT. CAVE - NIGHT': 'Darker' } });
  });

  it('an outsider reads and writes nothing', async () => {
    expect((await cast.riley.client.from('script_metadata').select('warning_dismissals').eq('script_id', scriptId)).data).toEqual([]);
    await cast.riley.client.from('script_metadata').update({ warning_dismissals: ['hijacked'] }).eq('script_id', scriptId);
    const still = await cast.sam.client.from('script_metadata').select('warning_dismissals').eq('script_id', scriptId).single();
    expect(still.data?.warning_dismissals).toEqual(['w1', 'w2']);
  });

  it('keeps the shapes: a list of dismissals, an object of marks', async () => {
    expect((await cast.sam.client.from('script_metadata').update({ warning_dismissals: { a: 1 } }).eq('script_id', scriptId)).error).not.toBeNull();
    expect((await cast.sam.client.from('script_metadata').update({ scene_marks: ['x'] }).eq('script_id', scriptId)).error).not.toBeNull();
  });
});
