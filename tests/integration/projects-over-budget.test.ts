import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// `projects_over_budget`: which projects have spent past the plan, added up in the database. Sam owns both projects, Jordan is crew on
// the first (no budget rights unless the policy gives them), Riley is an outsider. The rule is the over-budget alert's: lines plus
// fringes above zero, every expense counts, strictly more is over.
let cast: Cast;
let over: string;
let under: string;
let empty: string;

const over_ = (who: 'sam' | 'jordan' | 'riley', ids: string[]) => cast[who].client.rpc('projects_over_budget', { p_projects: ids });

beforeAll(async () => {
  cast = await createCast();
  ({ projectId: over } = await createCrewedProject(cast, 'Over'));
  ({ projectId: under } = await createCrewedProject(cast, 'Under'));
  ({ projectId: empty } = await createCrewedProject(cast, 'Empty'));
  const add = async (p: string, amount: number) => {
    const r = await cast.sam.client.from('budget_items').insert({ project_id: p, category: 'Gear', amount }).select('id').single();
    expect(r.error).toBeNull();
    return r.data!.id;
  };
  const spend = async (p: string, item: string, amount: number, status: 'committed' | 'paid') => {
    const r = await cast.sam.client.from('expenses').insert({ project_id: p, budget_item_id: item, description: 'Gear', amount, status });
    expect(r.error).toBeNull();
  };
  const a = await add(over, 100);
  await spend(over, a, 60, 'committed');
  await spend(over, a, 40.01, 'paid');
  const b = await add(under, 100);
  await spend(under, b, 100, 'paid'); // exactly the plan is not over
  await spend(empty, await add(empty, 0), 5, 'committed'); // no plan: not over
});
afterAll(async () => { await destroyCast(cast); });

describe('projects_over_budget', () => {
  it('returns only the projects that spent strictly more than the plan', async () => {
    const r = await over_('sam', [over, under, empty]);
    expect(r.error).toBeNull();
    expect(r.data).toEqual([over]);
  });

  it('an empty list answers nothing', async () => {
    const r = await over_('sam', []);
    expect(r.error).toBeNull();
    expect(r.data).toEqual([]);
  });

  it('a person who cannot read the budget is never told it is over', async () => {
    const r = await over_('riley', [over]);
    expect(r.error).toBeNull();
    expect(r.data).toEqual([]);
  });

  it('is not callable without signing in', async () => {
    const r = await anonClient().rpc('projects_over_budget', { p_projects: [over] });
    expect(r.error).not.toBeNull();
  });
});
