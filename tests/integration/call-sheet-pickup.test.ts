import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// A pickup day is a flag on the day's call sheet, under the call sheet's own access rules: Sam (owner) marks it, Jordan (crew) reads
// it, Riley (outsider) sees nothing and cannot write. A sheet starts as not a pickup day.
let cast: Cast;
let projectId: string;
let sheetId: string;
const pickup = (client: Cast['sam']['client']) => client.from('call_sheets').select('pickup').eq('id', sheetId);

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Pickup Shoot'));
  sheetId = (await cast.sam.client.from('call_sheets').insert({ project_id: projectId, shoot_day: 1, shoot_date: '2026-11-03' }).select('id').single()).data!.id;
});
afterAll(async () => { await destroyCast(cast); });

describe('pickup day', () => {
  it('is off by default, the owner marks it, the crew read it', async () => {
    expect((await pickup(cast.sam.client)).data).toEqual([{ pickup: false }]);
    expect((await cast.sam.client.from('call_sheets').update({ pickup: true }).eq('id', sheetId)).error).toBeNull();
    expect((await pickup(cast.jordan.client)).data).toEqual([{ pickup: true }]);
  });

  it('an outsider reads nothing and cannot unmark it', async () => {
    expect((await pickup(cast.riley.client)).data).toEqual([]);
    await cast.riley.client.from('call_sheets').update({ pickup: false }).eq('id', sheetId);
    expect((await pickup(cast.sam.client)).data).toEqual([{ pickup: true }]);
  });

  it('goes out with the issued snapshot only when it is a pickup day, and a revision says so', async () => {
    const issued = async () => (await cast.jordan.client.from('call_sheets').select('issued').eq('id', sheetId).single()).data!.issued as Record<string, unknown>;
    await cast.sam.client.from('call_sheets').update({ pickup: false }).eq('id', sheetId);
    expect((await cast.sam.client.rpc('issue_call_sheet', { p_sheet: sheetId })).error).toBeNull();
    expect(await issued()).not.toHaveProperty('pickup');
    await cast.sam.client.from('call_sheets').update({ pickup: true }).eq('id', sheetId);
    expect((await cast.sam.client.rpc('issue_call_sheet', { p_sheet: sheetId })).error).toBeNull();
    expect(await issued()).toMatchObject({ pickup: true });
    const bodies = ((await cast.jordan.client.from('notifications').select('body').eq('type', 'call_sheet').order('created_at')).data ?? []).map((n) => n.body as string);
    expect(bodies.at(-1)).toContain('pickup day');
  });
});
