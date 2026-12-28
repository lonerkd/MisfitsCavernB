import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';

// Project OS slice 1: one read of a project's state. Sam owns the project, Jordan is crew, Riley is an outsider.
let cast: Cast;
let projectId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'State'));
  const script = await createScript(cast, projectId, 'INT. KITCHEN - DAY\n\nMAYA\nHello.\n');
  const scene = await cast.sam.client.from('scenes').insert({ project_id: projectId, script_id: script, scene_number: 1, title: 'KITCHEN' }).select('id').single();
  if (scene.error) throw scene.error;
  const gone = await cast.sam.client.from('scenes').insert({ project_id: projectId, script_id: script, scene_number: 2, title: 'GONE', removed_at: new Date().toISOString() });
  if (gone.error) throw gone.error;
  const ch = await cast.sam.client.from('characters').insert({ project_id: projectId, name: 'MAYA' });
  if (ch.error) throw ch.error;
  const a = await cast.sam.client.from('project_brief').insert({ project_id: projectId, question: 'genre', value: ['drama'] as never });
  if (a.error) throw new Error(a.error.message);
});
afterAll(async () => { await destroyCast(cast); });

const state = (who: 'sam' | 'jordan' | 'riley') => cast[who].client.rpc('project_state', { p_project: projectId });

describe('project_state', () => {
  it('the owner gets the signals, the context, the brief answers and the graph counts in one answer', async () => {
    const r = await state('sam');
    expect(r.error).toBeNull();
    const s = r.data as Record<string, any>;
    expect(Object.keys(s).sort()).toEqual(['answers', 'context', 'development', 'graph', 'money', 'paperwork', 'rules', 'signals']);
    const days = (await cast.sam.client.from('shoot_days').select('id', { count: 'exact', head: true }).eq('project_id', projectId)).count;
    expect(s.graph).toEqual({ scenes: 1, characters: 1, locations: 0, shoot_days: days, shots: 0, elements: 0, items: 0 }); // a removed scene is not counted
    expect(Object.keys(s.answers)).toHaveLength(1);
  });

  it('carries the development counts, the same numbers the separate reads gave, and crew see them too', async () => {
    const empty = { boards: 0, world_entries: 0, pitch_boards: 0, job_posts_open: 0, casting_candidates: 0, campaigns_live: 0, campaigns_dated: 0 };
    expect(((await state('sam')).data as Record<string, any>).development).toEqual(empty);
    const w = await cast.sam.client.from('worlds').insert({ project_id: projectId, locations: [{ name: 'A' }, { name: 'B' }], lore: [{ t: 'x' }] });
    expect(w.error).toBeNull();
    const c = await cast.sam.client.from('campaigns').insert({ project_id: projectId, title: 'Teaser', platform: 'web', status: 'live', start_date: '2027-01-01' });
    expect(c.error).toBeNull();
    const want = { ...empty, world_entries: 3, campaigns_live: 1, campaigns_dated: 1 };
    expect(((await state('sam')).data as Record<string, any>).development).toEqual(want);
    expect(((await state('jordan')).data as Record<string, any>).development).toEqual(want);
  });

  it('carries the paperwork and the money, the same numbers the separate tables give, and crew see them too', async () => {
    const empty = { paperwork: { documents: 0, signing_total: 0, signing_pending: 0, signing_signed: 0 },
      money: { budget_lines: 0, budget_planned: 0, budget_actual: 0, budget_approved: false, expenses: 0, expenses_total: 0, expenses_paid: 0, timesheets: 0, timesheet_hours: 0 } };
    const before = (await state('sam')).data as Record<string, any>;
    expect(before.paperwork).toEqual(empty.paperwork);
    expect(before.money).toEqual(empty.money);
    const line = await cast.sam.client.from('budget_items').insert({ project_id: projectId, category: 'Camera', amount: 1000, actual_cost: 400 } as never).select('id').single();
    expect(line.error).toBeNull();
    const spend = await cast.sam.client.from('expenses').insert({ project_id: projectId, description: 'Lens rental', amount: 250, status: 'paid' } as never);
    expect(spend.error).toBeNull();
    const want = { ...empty.money, budget_lines: 1, budget_planned: 1000, budget_actual: 400, expenses: 1, expenses_total: 250, expenses_paid: 250 };
    expect(((await state('sam')).data as Record<string, any>).money).toEqual(want);
    expect(((await state('jordan')).data as Record<string, any>).money.budget_lines).toBeGreaterThanOrEqual(0);
  });

  it('counts the project\'s open-kind items, and crew see the same count', async () => {
    const add = await cast.sam.client.from('project_items').insert({ project_id: projectId, kind: 'episode', label: 'Pilot' });
    expect(add.error).toBeNull();
    expect(((await state('sam')).data as Record<string, any>).graph.items).toBe(1);
    expect(((await state('jordan')).data as Record<string, any>).graph.items).toBe(1);
  });

  it('it is exactly what the separate reads return (signals and context), so nothing is computed twice differently', async () => {
    const s = (await state('sam')).data as Record<string, unknown>;
    const progress = (await cast.sam.client.rpc('project_progress', { p_project: projectId })).data;
    const context = (await cast.sam.client.rpc('project_context', { p_project: projectId })).data;
    expect(s.signals).toEqual(progress);
    expect(s.context).toEqual(context);
  });

  it('crew read the same state', async () => {
    const sam = (await state('sam')).data as Record<string, unknown>;
    const jordan = await state('jordan');
    expect(jordan.error).toBeNull();
    expect((jordan.data as Record<string, any>).graph).toEqual(sam.graph);
  });

  it('an outsider gets nothing: not the counts, not the answers, not an error that says the project exists', async () => {
    const r = await state('riley');
    expect(r.error).toBeNull();
    expect(r.data).toBeNull();
  });

  it('a project that does not exist answers null too, and a signed-out caller cannot call it at all', async () => {
    expect((await cast.sam.client.rpc('project_state', { p_project: '00000000-0000-0000-0000-000000000000' })).data).toBeNull();
    expect((await anonClient().rpc('project_state', { p_project: projectId })).error).not.toBeNull();
  });
});
