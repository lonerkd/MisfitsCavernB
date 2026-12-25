import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// set_meal_plan: one shoot day at a time, and only if the day still holds what the caller saw (BACKLOG 3.64).
let cast: Cast;
let projectId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Meals'));
});
afterAll(async () => { await destroyCast(cast); });

const plan = (headcount: number) => ({ headcount, mealTime: '12:00', dietary: '', vendor: '', notes: '', status: 'planned' });
const set = (who: Cast['sam'], day: string, next: object | null, was: object | null) =>
  who.client.rpc('set_meal_plan', { p_project_id: projectId, p_day: day, p_plan: next as never, p_was: was as never });
const saved = async () => ((await cast.sam.client.from('projects').select('settings').eq('id', projectId).single()).data?.settings ?? {}) as { catering?: Record<string, unknown>; other?: number };

describe('set_meal_plan', () => {
  it('keeps every day when several are saved at once, and leaves other settings alone', async () => {
    await cast.sam.client.rpc('patch_project_settings', { p_project_id: projectId, p_patch: { other: 1 } as never });
    const results = await Promise.all(['1', '2', '3', '4'].map((d) => set(cast.sam, d, plan(Number(d)), null)));
    expect(results.map((r) => r.error)).toEqual([null, null, null, null]);
    const now = await saved();
    expect(Object.keys(now.catering ?? {}).sort()).toEqual(['1', '2', '3', '4']);
    expect(now.other).toBe(1);
  });

  it('refuses to overwrite or remove a plan that changed since the caller saw it, and says what is there', async () => {
    expect((await set(cast.sam, '1', plan(20), plan(1))).data).toMatchObject({ status: 'saved' });
    for (const stale of [await set(cast.sam, '1', plan(30), plan(1)), await set(cast.sam, '1', null, plan(1)), await set(cast.sam, '1', plan(30), null)]) {
      expect(stale.data).toEqual({ status: 'conflict', plan: plan(20) });
    }
    expect((await saved()).catering?.['1']).toEqual(plan(20));
  });

  it('removes one day, and a repeat of the same change is harmless', async () => {
    expect((await set(cast.sam, '2', null, plan(2))).data).toMatchObject({ status: 'saved' });
    expect((await set(cast.sam, '2', null, plan(2))).data).toMatchObject({ status: 'unchanged' });
    expect((await set(cast.sam, '3', plan(3), null)).data).toMatchObject({ status: 'unchanged' });
    expect(Object.keys((await saved()).catering ?? {}).sort()).toEqual(['1', '3', '4']);
  });

  it('is the owner’s alone, as project settings are', async () => {
    expect((await set(cast.jordan, '5', plan(5), null)).error?.code).toBe('42501');
    expect((await set(cast.riley, '5', plan(5), null)).error?.code).toBe('42501');
    expect((await anonClient().rpc('set_meal_plan', { p_project_id: projectId, p_day: '5', p_plan: plan(5) as never, p_was: null as never })).error).not.toBeNull();
    expect((await set(cast.sam, '5', [1], null)).error?.code).toBe('22023');
    expect((await saved()).catering?.['5']).toBeUndefined();
  });
});
