import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';

// Scene numbers that hold: scenes.scene_label (the number a locked script holds) and scenes.omitted (cut from a locked
// script). sync_script_scenes writes both; the scenes row policies decide who sees them (owner and crew yes, outsider no).
let cast: Cast;
let projectId: string;
let scriptId: string;

const ids = { a: crypto.randomUUID(), b: crypto.randomUUID(), c: crypto.randomUUID() };
const sync = (client: Cast['sam']['client'], base: string[], scenes: Array<{ id: string; heading: string; scene_label?: string | null }>) =>
  client.rpc('sync_script_scenes', { p_script_id: scriptId, p_base_ids: base, p_scenes: scenes });
const rows = async (client: Cast['sam']['client']) =>
  (await client.from('scenes').select('id, scene_number, scene_label, omitted, removed_at').eq('script_id', scriptId).order('ordinal')).data ?? [];

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Numbers'));
  scriptId = await createScript(cast, projectId, 'INT. A - DAY\n');
  await cast.sam.client.from('scenes').delete().eq('script_id', scriptId);
});

afterAll(async () => {
  await destroyCast(cast);
});

describe('scene labels and OMITTED', () => {
  it('stores the number a locked script holds, apart from the position', async () => {
    const { error } = await sync(cast.sam.client, [], [
      { id: ids.a, heading: 'INT. A - DAY', scene_label: '12' },
      { id: ids.b, heading: 'INT. B - DAY', scene_label: '12A' },
      { id: ids.c, heading: 'INT. C - DAY' },
    ]);
    expect(error).toBeNull();
    expect(await rows(cast.sam.client)).toMatchObject([
      { id: ids.a, scene_number: 1, scene_label: '12', omitted: false },
      { id: ids.b, scene_number: 2, scene_label: '12A', omitted: false },
      { id: ids.c, scene_number: 3, scene_label: null, omitted: false },
    ]);
  });

  it('a numbered scene cut from the text is omitted and keeps its number; an unnumbered one is removed', async () => {
    const { error } = await sync(cast.sam.client, [ids.a, ids.b, ids.c], [{ id: ids.a, heading: 'INT. A - DAY', scene_label: '12' }]);
    expect(error).toBeNull();
    const all = await rows(cast.sam.client);
    expect(all.find((r) => r.id === ids.b)).toMatchObject({ omitted: true, scene_label: '12A', removed_at: null });
    expect(all.find((r) => r.id === ids.c)).toMatchObject({ omitted: false });
    expect(all.find((r) => r.id === ids.c)!.removed_at).not.toBeNull();
    expect(all.find((r) => r.id === ids.a)).toMatchObject({ omitted: false, scene_label: '12' });
  });

  it('the index check ignores omitted scenes: the active ids alone are the base', async () => {
    const stale = await sync(cast.sam.client, [ids.a, ids.b], [{ id: ids.a, heading: 'INT. A - DAY', scene_label: '12' }]);
    expect(stale.error?.code).toBe('40001');
    const ok = await sync(cast.sam.client, [ids.a], [{ id: ids.a, heading: 'INT. A - DAY', scene_label: '12' }]);
    expect(ok.error).toBeNull();
  });

  it('crew reads the omitted scene; an outsider sees nothing of the script’s scenes', async () => {
    expect((await rows(cast.jordan.client)).find((r) => r.id === ids.b)).toMatchObject({ omitted: true, scene_label: '12A' });
    expect(await rows(cast.riley.client)).toEqual([]);
  });

  it('a scene that comes back (its id is in the plan again) is no longer omitted', async () => {
    const { error } = await sync(cast.sam.client, [ids.a], [
      { id: ids.a, heading: 'INT. A - DAY', scene_label: '12' },
      { id: ids.b, heading: 'INT. B - DAY', scene_label: '12A' },
    ]);
    expect(error).toBeNull();
    expect((await rows(cast.sam.client)).find((r) => r.id === ids.b)).toMatchObject({ omitted: false, scene_label: '12A', scene_number: 2 });
  });

  it('unlocking clears the labels', async () => {
    const { error } = await sync(cast.sam.client, [ids.a, ids.b], [{ id: ids.a, heading: 'INT. A - DAY' }, { id: ids.b, heading: 'INT. B - DAY' }]);
    expect(error).toBeNull();
    expect((await rows(cast.sam.client)).filter((r) => !r.removed_at).map((r) => r.scene_label)).toEqual([null, null]);
  });

  it('the database refuses a label that is not a scene number', async () => {
    for (const bad of ['12 A', 'x'.repeat(13), '#12#', '']) {
      const { error } = await cast.sam.client.from('scenes').update({ scene_label: bad }).eq('id', ids.a);
      expect(error?.message, bad).toMatch(/scenes_scene_label_check/);
    }
  });
});
