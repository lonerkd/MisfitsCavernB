import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, createPersona, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// 20261205000500: move_shoot_day moves the work booked on a day (its scenes, its draft call sheet) to another
// day's place; the days between step along; a day keeps its number and date; a sent call sheet's day never moves.
let cast: Cast;
let projectId: string;
const sceneOn: Record<number, string> = {};

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Moving days'));
  for (const day of [1, 2, 3, 4, 5]) {
    const sc = await cast.sam.client.from('scenes').insert({ project_id: projectId, scene_number: day, title: `Scene on day ${day}`, shoot_day: day }).select('id').single();
    if (sc.error) throw sc.error;
    sceneOn[day] = sc.data.id;
  }
  for (const [day, date] of [[2, '2027-01-12'], [3, '2027-01-13'], [4, '2027-01-14']] as const) {
    const d = await cast.sam.client.from('shoot_days').update({ shoot_date: date }).eq('project_id', projectId).eq('day_number', day);
    if (d.error) throw d.error;
  }
  const sheet = await cast.sam.client.from('call_sheets').insert({ project_id: projectId, shoot_day: 4, general_call: '07:00' }).select('id').single();
  if (sheet.error) throw sheet.error;
});
afterAll(async () => { await destroyCast(cast); });

const dayOf = async (id: string) => (await adminClient().from('scenes').select('shoot_day').eq('id', id).single()).data?.shoot_day;
const sheetDay = async () => (await adminClient().from('call_sheets').select('shoot_day, shoot_date, general_call').eq('project_id', projectId).order('shoot_day'));

describe('move_shoot_day', () => {
  it('the owner moves Day 4 to Day 2: the scenes and the draft sheet go, Days 2 and 3 step later, dates stay with the numbers', async () => {
    const { error } = await cast.sam.client.rpc('move_shoot_day', { p_project: projectId, p_from: 4, p_to: 2 });
    expect(error).toBeNull();
    expect(await dayOf(sceneOn[4])).toBe(2);
    expect(await dayOf(sceneOn[2])).toBe(3);
    expect(await dayOf(sceneOn[3])).toBe(4);
    expect(await dayOf(sceneOn[1])).toBe(1);
    expect(await dayOf(sceneOn[5])).toBe(5);
    expect((await sheetDay()).data).toEqual([{ shoot_day: 2, shoot_date: '2027-01-12', general_call: '07:00:00' }]);
    const days = await adminClient().from('shoot_days').select('day_number, shoot_date').eq('project_id', projectId).order('day_number');
    expect(days.data).toEqual([
      { day_number: 1, shoot_date: null }, { day_number: 2, shoot_date: '2027-01-12' }, { day_number: 3, shoot_date: '2027-01-13' },
      { day_number: 4, shoot_date: '2027-01-14' }, { day_number: 5, shoot_date: null },
    ]);
  });

  it('crew on the project move a day back the other way', async () => {
    expect((await cast.jordan.client.rpc('move_shoot_day', { p_project: projectId, p_from: 2, p_to: 4 })).error).toBeNull();
    expect(await dayOf(sceneOn[4])).toBe(4);
    expect(await dayOf(sceneOn[2])).toBe(2);
    expect(await dayOf(sceneOn[3])).toBe(3);
    expect((await sheetDay()).data?.[0]).toMatchObject({ shoot_day: 4, shoot_date: '2027-01-14' });
  });

  it('a sent call sheet in the way refuses the whole move', async () => {
    const sheet = await adminClient().from('call_sheets').select('id').eq('project_id', projectId).eq('shoot_day', 4).single();
    expect((await cast.sam.client.rpc('issue_call_sheet', { p_sheet: sheet.data!.id })).error).toBeNull();
    const { error } = await cast.sam.client.rpc('move_shoot_day', { p_project: projectId, p_from: 5, p_to: 3 });
    expect(error?.code).toBe('55000');
    expect(error?.message).toContain('Day 4');
    expect(await dayOf(sceneOn[5])).toBe(5);
    expect(await dayOf(sceneOn[3])).toBe(3);
  });

  it('an outsider and anon are refused and nothing moves', async () => {
    expect((await cast.riley.client.rpc('move_shoot_day', { p_project: projectId, p_from: 1, p_to: 2 })).error?.code).toBe('42501');
    const anon = await anonClient().rpc('move_shoot_day', { p_project: projectId, p_from: 1, p_to: 2 });
    expect(anon.error).not.toBeNull();
    expect(await dayOf(sceneOn[1])).toBe(1);
    expect(await dayOf(sceneOn[2])).toBe(2);
  });

  it('a day outside 1 to 1000 is refused', async () => {
    expect((await cast.sam.client.rpc('move_shoot_day', { p_project: projectId, p_from: 0, p_to: 2 })).error?.code).toBe('22023');
  });

  it('a viewer cannot move a day: only people who shape the project can', async () => {
    const viewer: Persona = await createPersona('dayviewer');
    const joined = await adminClient().from('project_crew').insert({ project_id: projectId, user_id: viewer.id, role: 'viewer', status: 'confirmed' });
    expect(joined.error).toBeNull();
    const before = await dayOf(sceneOn[2]);
    const r = await viewer.client.rpc('move_shoot_day', { p_project: projectId, p_from: 2, p_to: 5 });
    expect(r.error?.message ?? '').toContain('Only people who shape');
    expect(await dayOf(sceneOn[2])).toBe(before);
    await adminClient().auth.admin.deleteUser(viewer.id);
  });
});
