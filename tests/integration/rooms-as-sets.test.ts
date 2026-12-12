import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// Rooms of one place are one location, the rooms its sets (owner, 2026-12-12;
// migration 20261212200000): a scene in "LIGHTHOUSE - LAMP ROOM" links to the
// place LIGHTHOUSE, unless someone kept that room as a place of its own.
// As personas: Sam owns, Jordan is crew, Riley is outside.
let cast: Cast;
let projectId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Rooms as sets'));
});
afterAll(async () => { await destroyCast(cast); });

let n = 0;
async function addScene(location: string) {
  n += 1;
  const { data, error } = await cast.sam.client.from('scenes')
    .insert({ project_id: projectId, scene_number: n, title: `Scene ${n}`, location })
    .select('id, location_id').single();
  if (error) throw error;
  return data;
}
const placeNames = async () =>
  ((await cast.sam.client.from('project_locations').select('name').eq('project_id', projectId)).data ?? []).map((r) => r.name).sort();

describe('rooms of one place', () => {
  it('link every room to one place record', async () => {
    const lamp = await addScene('Lighthouse - Lamp Room');
    const stairs = await addScene('LIGHTHOUSE - STAIRS');
    const outside = await addScene('LIGHTHOUSE');
    expect(lamp.location_id).not.toBeNull();
    expect(stairs.location_id).toBe(lamp.location_id);
    expect(outside.location_id).toBe(lamp.location_id);
    expect(await placeNames()).toEqual(['LIGHTHOUSE']);
  });

  it('a room kept as its own place keeps its scenes', async () => {
    const kept = (await cast.jordan.client.from('project_locations')
      .insert({ project_id: projectId, name: 'MILL - CELLAR', address: 'Under the mill' }).select('id').single()).data!;
    const cellar = await addScene('Mill - Cellar');
    const loft = await addScene('MILL - LOFT');
    expect(cellar.location_id).toBe(kept.id);
    expect(loft.location_id).not.toBe(kept.id);
    expect(await placeNames()).toEqual(['LIGHTHOUSE', 'MILL', 'MILL - CELLAR']);
  });

  it('a room added later as its own place takes its scenes, and crew see it', async () => {
    const attic = await addScene('MILL - ATTIC');
    const mill = (await cast.sam.client.from('project_locations').select('id').eq('project_id', projectId).eq('name', 'MILL').single()).data!;
    expect(attic.location_id).toBe(mill.id);
    const added = (await cast.jordan.client.from('project_locations')
      .insert({ project_id: projectId, name: 'MILL - ATTIC', notes: 'Low ceiling' }).select('id').single()).data!;
    const after = (await cast.jordan.client.from('scenes').select('location_id').eq('id', attic.id).single()).data!;
    expect(after.location_id).toBe(added.id);
    expect((await cast.jordan.client.from('project_locations').select('name').eq('project_id', projectId)).data?.map((r) => r.name).sort())
      .toEqual(['LIGHTHOUSE', 'MILL', 'MILL - ATTIC', 'MILL - CELLAR']);
  });

  it('an outsider sees none of it', async () => {
    expect((await cast.riley.client.from('project_locations').select('id').eq('project_id', projectId)).data).toEqual([]);
  });
});
