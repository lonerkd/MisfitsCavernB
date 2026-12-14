import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// The offline write queue's stale guard reads updated_at (lib/offline/write-queue.ts), so it has to move on every
// change, whoever makes it and whether or not the writer set it (migration 20261214120000). Checked as the people who
// really write these rows: crew on a campaign, the owner on a beat and the world.
let cast: Cast;
let projectId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Updated-at bump'));
});
afterAll(async () => { await destroyCast(cast); });

const pause = () => new Promise((r) => setTimeout(r, 60));
const stamp = (v: unknown) => Date.parse(String(v));

describe('updated_at moves on every change', () => {
  it('a campaign edited by crew, though the writer sends no timestamp', async () => {
    const c = cast.jordan.client;
    const { data: made, error } = await c.from('campaigns')
      .insert({ project_id: projectId, title: 'Premiere night', platform: 'Local cinema', created_by: cast.jordan.id })
      .select('id, updated_at').single();
    expect(error).toBeNull();
    await pause();
    expect((await c.from('campaigns').update({ title: 'Premiere night, second show' }).eq('id', made!.id)).error).toBeNull();
    const { data: after } = await c.from('campaigns').select('updated_at').eq('id', made!.id).single();
    expect(stamp(after!.updated_at)).toBeGreaterThan(stamp(made!.updated_at));
  });

  it('a story beat edited by the owner', async () => {
    const c = cast.sam.client;
    const { data: made, error } = await c.from('project_beats')
      .insert({ project_id: projectId, content: 'Inciting incident', created_by: cast.sam.id } as never)
      .select('id, updated_at').single() as unknown as { data: { id: string; updated_at: string }; error: unknown };
    expect(error).toBeNull();
    await pause();
    expect((await c.from('project_beats').update({ content: 'Inciting incident, sharper' } as never).eq('id', made.id)).error).toBeNull();
    const { data: after } = await c.from('project_beats').select('updated_at').eq('id', made.id).single() as unknown as { data: { updated_at: string } };
    expect(stamp(after.updated_at)).toBeGreaterThan(stamp(made.updated_at));
  });

  it('a stale client-set timestamp cannot be written over it (the world)', async () => {
    const c = cast.sam.client;
    expect((await c.from('worlds').upsert({ project_id: projectId, lore: [], locations: [], rules: [], timeline: [] })).error).toBeNull();
    const before = Date.now();
    expect((await c.from('worlds').update({ lore: [{ id: 'a', name: 'The tide' }], updated_at: '2000-01-01T00:00:00Z' } as never).eq('project_id', projectId)).error).toBeNull();
    const { data } = await c.from('worlds').select('updated_at').eq('project_id', projectId).single();
    expect(stamp(data!.updated_at)).toBeGreaterThanOrEqual(before - 5000);
  });
});
