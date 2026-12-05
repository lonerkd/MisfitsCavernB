import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// Crew save in their own department's tools (owner decision 2026-12-05; migration 20261205000600). Sam owns the project,
// Jordan is crew whose craft changes per test, Riley is outside. Which department owns a kind is data
// (`production_record_departments`), and `my_record_kinds` tells the interface what the caller may write.
let cast: Cast;
let projectId: string;

beforeAll(async () => { cast = await createCast(); ({ projectId } = await createCrewedProject(cast, 'By department')); });
afterAll(async () => { await destroyCast(cast); });

type Who = 'sam' | 'jordan' | 'riley';
let n = 0;
const add = (who: Who, kind: string) =>
  cast[who].client.from('production_records').insert({ project_id: projectId, kind, item_id: `${kind}-${++n}`, data: { note: 'x' } }).select('id');
const crew = (row: { craft?: string | null; role?: string }) =>
  cast.sam.client.from('project_crew').update(row).eq('project_id', projectId).eq('user_id', cast.jordan.id);
const kinds = async (who: Who) => (await cast[who].client.rpc('my_record_kinds', { pid: projectId })).data ?? [];

describe('records by department', () => {
  it('a sound mixer saves sound reports and the spotting list, and is refused camera reports and costumes', async () => {
    await crew({ craft: 'Production sound mixer', role: 'contributor' });
    expect((await add('jordan', 'soundReports')).error).toBeNull();
    expect((await add('jordan', 'spotting')).error).toBeNull();
    expect((await add('jordan', 'safety')).error).toBeNull(); // anyone on the crew logs safety
    expect((await add('jordan', 'cameraReports')).error?.code).toBe('42501');
    expect((await add('jordan', 'costumes')).error?.code).toBe('42501');
    const mine = await kinds('jordan');
    expect(mine).toContain('soundReports');
    expect(mine).not.toContain('cameraReports');
  });

  it('they cannot change or delete another department’s record either, but still read it', async () => {
    const cam = await add('sam', 'cameraReports');
    const id = cam.data![0].id;
    expect((await cast.jordan.client.from('production_records').update({ data: { note: 'y' } }).eq('id', id).select('id')).data ?? []).toEqual([]);
    expect((await cast.jordan.client.from('production_records').delete().eq('id', id).select('id')).data ?? []).toEqual([]);
    expect((await cast.jordan.client.from('production_records').select('id').eq('id', id)).data).toHaveLength(1);
  });

  it('an extra craft widens it: a sound mixer who is also a camera operator saves camera reports', async () => {
    const extra = await cast.sam.client.from('project_crew_crafts').insert({ project_id: projectId, user_id: cast.jordan.id, craft: 'Camera operator' });
    expect(extra.error).toBeNull();
    expect((await add('jordan', 'cameraReports')).error).toBeNull();
    await cast.sam.client.from('project_crew_crafts').delete().eq('project_id', projectId).eq('user_id', cast.jordan.id);
    expect((await add('jordan', 'cameraReports')).error?.code).toBe('42501');
  });

  it('a production or direction craft saves every department’s kind (the money kinds stay with budget.write, money-records.test.ts)', async () => {
    for (const craft of ['Production manager', 'First assistant director']) {
      await crew({ craft });
      for (const kind of ['cameraReports', 'costumes', 'permits', 'wraps']) expect((await add('jordan', kind)).error, `${craft} ${kind}`).toBeNull();
    }
  });

  it('a contributor with no craft named keeps writing every kind until the owner names one', async () => {
    await crew({ craft: null });
    expect((await add('jordan', 'cameraReports')).error).toBeNull();
    expect((await add('jordan', 'makeup')).error).toBeNull();
  });

  it('a lead saves in every department, whatever their craft', async () => {
    await crew({ craft: 'Composer', role: 'lead' });
    expect((await add('jordan', 'cameraReports')).error).toBeNull();
    expect((await kinds('jordan'))).toContain('soundReports');
  });

  it('a viewer saves nothing and is told so', async () => {
    await crew({ craft: 'Production sound mixer', role: 'viewer' });
    expect((await add('jordan', 'soundReports')).error?.code).toBe('42501');
    expect(await kinds('jordan')).toEqual([]);
    await crew({ role: 'contributor' });
  });

  it('the owner saves everything, the money kinds included', async () => {
    for (const kind of ['soundReports', 'cameraReports', 'purchaseOrders', 'claims']) expect((await add('sam', kind)).error, kind).toBeNull();
    expect((await kinds('sam')).length).toBe(23);
  });

  it('an outsider saves nothing and gets no kinds', async () => {
    expect((await add('riley', 'soundReports')).error?.code).toBe('42501');
    expect(await kinds('riley')).toEqual([]);
  });

  it('the department map is readable by anyone signed in and written only by admins', async () => {
    expect(((await cast.riley.client.from('production_record_departments').select('kind').eq('kind', 'soundReports')).data ?? []).length).toBeGreaterThan(0);
    expect((await cast.sam.client.from('production_record_departments').insert({ kind: 'cameraReports', department: 'Sound' })).error?.code).toBe('42501');
    expect((await cast.sam.client.from('production_record_departments').delete().eq('kind', 'soundReports').select('kind')).data ?? []).toEqual([]);
  });
});
