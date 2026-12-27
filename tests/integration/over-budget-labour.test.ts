import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// Approved labour counts toward the over-budget alert (BACKLOG 4.6, `20261228000400`): hours x rate of approved timesheets that
// carry a rate, on top of expenses. Submitted hours and approved hours with no rate do not count. The notification and Today's
// `projects_over_budget` read agree. Sam owns (and approves hours), Jordan logs hours and is the production accountant
// (budget.write), Riley is an outsider.
let cast: Cast;
let projectId: string;
const admin = adminClient();

const told = async (who: Persona) =>
  (await admin.from('notifications').select('title, body').eq('user_id', who.id).eq('type', 'budget').eq('link', `/studio?project=${projectId}&tab=production&view=money`)).data ?? [];
/** Jordan logs a day; Sam approves it at a rate (or leaves it submitted when `rate` is `'submitted'`). */
const log = async (day: string, hours: number, approve?: { rate: number | null }) => {
  const r = await cast.jordan.client.from('timesheets').insert({ project_id: projectId, work_date: day, hours }).select('id').single();
  expect(r.error).toBeNull();
  if (approve) {
    const u = await cast.sam.client.from('timesheets').update({ status: 'approved', rate: approve.rate }).eq('id', r.data!.id).select('id');
    expect(u.error).toBeNull();
  }
  return r.data!.id;
};
const overFor = async (who: Persona) => (await who.client.rpc('projects_over_budget', { p_projects: [projectId] })).data ?? [];

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Labour alert'));
  await admin.from('project_crew').update({ craft: 'Production accountant' }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
  const line = await cast.sam.client.from('budget_items').insert({ project_id: projectId, category: 'Labour', amount: 1000 });
  expect(line.error).toBeNull();
});
afterAll(async () => { await destroyCast(cast); });

describe('labour in the over-budget alert', () => {
  let pending = '';
  it('approved hours within the plan, and hours that are not money yet, tell no one', async () => {
    await log('2026-12-01', 10, { rate: 50 }); // 500
    pending = await log('2026-12-02', 20); // submitted: not counted
    await log('2026-12-03', 8, { rate: null }); // approved with no rate: nothing to add
    for (const who of [cast.sam, cast.jordan, cast.riley]) expect(await told(who)).toEqual([]);
    expect(await overFor(cast.sam)).toEqual([]);
  });

  it('approving the submitted hours crosses the plan: owner and budget writer are told once, an outsider is not', async () => {
    const up = await cast.sam.client.from('timesheets').update({ status: 'approved', rate: 50 }).eq('id', pending).select('id'); // +1000 = 1500 > 1000
    expect(up.error).toBeNull();
    for (const who of [cast.sam, cast.jordan]) {
      const rows = await told(who);
      expect(rows).toHaveLength(1);
      expect(rows[0].body).not.toMatch(/\$\d/);
    }
    expect(await told(cast.riley)).toEqual([]);
    expect(await overFor(cast.sam)).toEqual([projectId]);
    expect(await overFor(cast.riley)).toEqual([]);
    // More approved hours do not tell them again.
    await log('2026-12-04', 1, { rate: 50 });
    expect(await told(cast.sam)).toHaveLength(1);
  });

  it('taking the hours back under the plan re-arms it', async () => {
    const del = await admin.from('timesheets').delete().eq('project_id', projectId).in('work_date', ['2026-12-01', '2026-12-02']);
    expect(del.error).toBeNull();
    const state = (await admin.from('budget_alerts').select('alerted').eq('project_id', projectId).single()).data;
    expect(state?.alerted).toBe(false);
    expect(await overFor(cast.sam)).toEqual([]);
  });
});
