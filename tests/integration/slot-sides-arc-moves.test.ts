import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript, grantCapability } from './support/project';

// 20261205000400: per-slot sides on an audition day (casting.decide writes them, crew read them, an outsider sees none),
// and set_arc_positions, which applies a beat move in one write or refuses it whole.
let cast: Cast;
let projectId: string;
let slotId: string;
const beats: string[] = [];

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Sides and arcs'));
  await grantCapability(cast, projectId, cast.jordan.id, 'script.write');
  const cand = await cast.sam.client.from('casting_candidates').insert({ project_id: projectId, character_name: 'MAYA', name: 'Ana Reyes' }).select('id').single();
  const day = await cast.sam.client.from('casting_audition_days').insert({ project_id: projectId, day_date: '2026-12-20' }).select('id').single();
  if (cand.error || day.error) throw cand.error ?? day.error;
  const slot = await cast.sam.client.from('casting_audition_slots').insert({ project_id: projectId, day_id: day.data.id, candidate_id: cand.data.id, slot_time: '09:00' }).select('id').single();
  if (slot.error) throw slot.error;
  slotId = slot.data.id;

  const scriptId = await createScript(cast, projectId, 'INT. ROOM - DAY\n\nMAYA\nHello.');
  const ch = await cast.sam.client.from('script_characters').insert({ script_id: scriptId, name: 'MAYA' }).select('id').single();
  if (ch.error) throw ch.error;
  for (const [i, label] of ['Want', 'Low point', 'Change'].entries()) {
    const b = await cast.sam.client.from('character_arcs').insert({ project_id: projectId, character_id: ch.data.id, created_by: cast.sam.id, label, position: i }).select('id').single();
    if (b.error) throw b.error;
    beats.push(b.data.id);
  }
});
afterAll(async () => { await destroyCast(cast); });

const positions = async () => {
  const { data } = await adminClient().from('character_arcs').select('id, position').in('id', beats);
  return Object.fromEntries((data ?? []).map((r) => [r.id, r.position]));
};

describe('per-slot sides', () => {
  it('the owner writes them and they read back; over 200 characters is refused', async () => {
    const up = await cast.sam.client.from('casting_audition_slots').update({ sides: 'Sc. 12, 14A' }).eq('id', slotId).select('sides').single();
    expect(up.error).toBeNull();
    expect(up.data!.sides).toBe('Sc. 12, 14A');
    expect((await cast.sam.client.from('casting_audition_slots').update({ sides: 'x'.repeat(201) }).eq('id', slotId)).error?.code).toBe('23514');
  });

  it('crew without casting.decide read them and change nothing', async () => {
    expect((await cast.jordan.client.from('casting_audition_slots').select('sides').eq('id', slotId).single()).data?.sides).toBe('Sc. 12, 14A');
    const up = await cast.jordan.client.from('casting_audition_slots').update({ sides: 'Sc. 1' }).eq('id', slotId).select('id');
    expect(up.data ?? []).toEqual([]);
    expect((await adminClient().from('casting_audition_slots').select('sides').eq('id', slotId).single()).data?.sides).toBe('Sc. 12, 14A');
  });

  it('an outsider and anon see none', async () => {
    expect((await cast.riley.client.from('casting_audition_slots').select('sides').eq('id', slotId)).data).toEqual([]);
    expect((await anonClient().from('casting_audition_slots').select('sides').eq('id', slotId)).data ?? []).toEqual([]);
  });
});

describe('set_arc_positions', () => {
  it('the owner swaps two beats in one call', async () => {
    const { error } = await cast.sam.client.rpc('set_arc_positions', { p_ids: [beats[0], beats[1]], p_positions: [1, 0] });
    expect(error).toBeNull();
    const p = await positions();
    expect([p[beats[0]], p[beats[1]], p[beats[2]]]).toEqual([1, 0, 2]);
  });

  it('crew who can shape the project move beats too', async () => {
    expect((await cast.jordan.client.rpc('set_arc_positions', { p_ids: [beats[0], beats[1]], p_positions: [0, 1] })).error).toBeNull();
    const p = await positions();
    expect([p[beats[0]], p[beats[1]]]).toEqual([0, 1]);
  });

  it('an outsider is refused and nothing moves', async () => {
    const { error } = await cast.riley.client.rpc('set_arc_positions', { p_ids: [beats[0], beats[2]], p_positions: [2, 0] });
    expect(error?.code).toBe('42501');
    const p = await positions();
    expect([p[beats[0]], p[beats[2]]]).toEqual([0, 2]);
  });

  it('a move naming a beat the caller cannot change lands none of it', async () => {
    const { error } = await cast.sam.client.rpc('set_arc_positions', { p_ids: [beats[0], '00000000-0000-4000-8000-000000000000'], p_positions: [7, 0] });
    expect(error?.code).toBe('42501');
    expect((await positions())[beats[0]]).toBe(0);
  });

  it('anon cannot call it', async () => {
    expect((await anonClient().rpc('set_arc_positions', { p_ids: [beats[0]], p_positions: [9] })).error).not.toBeNull();
  });

  it('a move made offline before a newer change to one of its beats is refused whole (409 PT409); one made after goes', async () => {
    const before = new Date(Date.now() - 60_000).toISOString();
    await cast.sam.client.from('character_arcs').update({ label: 'Changed online' }).eq('id', beats[1]);
    const stale = await cast.sam.client.rpc('set_arc_positions', { p_ids: [beats[0], beats[1]], p_positions: [5, 6], p_made_at: before });
    expect(stale.error?.code).toBe('PT409');
    expect(stale.status).toBe(409);
    const p = await positions();
    expect([p[beats[0]], p[beats[1]]]).toEqual([0, 1]);
    const fresh = await cast.sam.client.rpc('set_arc_positions', { p_ids: [beats[0], beats[1]], p_positions: [1, 0], p_made_at: new Date(Date.now() + 1_000).toISOString() });
    expect(fresh.error).toBeNull();
    const q = await positions();
    expect([q[beats[0]], q[beats[1]]]).toEqual([1, 0]);
  });
});
