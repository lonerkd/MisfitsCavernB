import { describe, expect, it, vi } from 'vitest';
import { useFake } from '@/tests/unit-support/fakeSupabase';

vi.mock('./client', async () => ({ supabase: (await import('@/tests/unit-support/fakeSupabase')).supabaseProxy }));

import { getTodayWork, nameUnread, getOwnerData, getUnackedSheets, getLiveDayData, getOwnerDirectionFacts } from './today';

const boom = { message: 'nope' };

describe('getTodayWork', () => {
  it('lists the sheets and tasks and keys my calls by call sheet', async () => {
    useFake({
      call_sheets: { data: [{ id: 'c1', shoot_date: '2026-10-12' }] },
      call_sheet_calls: { data: [{ call_sheet_id: 'c1', call_time: '06:30' }, { call_sheet_id: 'c2', call_time: null }] },
      project_tasks: { data: [{ id: 't1', title: 'Return the lens' }] },
    });
    const w = await getTodayWork('u1', ['p1'], '2026-10-10');
    expect(w.sheets).toHaveLength(1);
    expect(w.myCalls).toEqual({ c1: '06:30', c2: null });
    expect(w.tasks).toHaveLength(1);
  });

  it('reads no sheets or tasks for a person with no projects', async () => {
    const f = useFake({ call_sheet_calls: { data: [] } });
    const w = await getTodayWork('u1', [], '2026-10-10');
    expect(w).toEqual({ sheets: [], myCalls: {}, tasks: [] });
    expect(f.calls.some((c) => c.table === 'call_sheets' || c.table === 'project_tasks')).toBe(false);
  });

  it('asks only for upcoming sheets, and for my open tasks', async () => {
    const f = useFake({});
    await getTodayWork('u1', ['p1'], '2026-10-10');
    expect(f.argsOf('call_sheets', 'gte')[0]).toEqual(['shoot_date', '2026-10-10']);
    expect(f.argsOf('project_tasks', 'eq')).toEqual([['assigned_to', 'u1'], ['completed', false]]);
  });

  it('throws when any part fails', async () => {
    useFake({ call_sheet_calls: { error: boom } });
    await expect(getTodayWork('u1', ['p1'], '2026-10-10')).rejects.toBe(boom);
  });
});

describe('nameUnread', () => {
  it('names the unread channels and people', async () => {
    useFake({
      channels: { data: [{ id: 'ch1', name: 'general', project_id: null }] },
      profiles: { data: [{ id: 'u2', username: 'sam' }] },
    });
    const n = await nameUnread({ channels: { ch1: 2 }, people: { u2: 1 } } as never);
    expect(n.channels[0].name).toBe('general');
    expect(n.people[0].username).toBe('sam');
  });

  it('reads nothing when nothing is unread', async () => {
    const f = useFake();
    expect(await nameUnread({ channels: {}, people: {} } as never)).toEqual({ channels: [], people: [] });
    expect(f.calls).toEqual([]);
  });

  it('throws when a read fails', async () => {
    useFake({ channels: { error: boom } });
    await expect(nameUnread({ channels: { a: 1 }, people: {} } as never)).rejects.toBe(boom);
    useFake({ profiles: { error: boom } });
    await expect(nameUnread({ channels: {}, people: { a: 1 } } as never)).rejects.toBe(boom);
  });
});

describe('getOwnerData', () => {
  it('keeps the other flags when the budget or acknowledgement reads fail, and names what is missing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    useFake({ project_crew: { data: [{ project_id: 'p1' }] }, call_sheet_acks: { error: boom } }, { projects_over_budget: { error: boom } });
    const d = await getOwnerData(['p1'], '2026-10-10');
    expect(d.pendingCrew).toHaveLength(1);
    expect(d.overBudget).toEqual([]);
    expect(d.failed).toEqual(['budget alerts']);
  });
  it('asks the database which projects are over budget, in one call', async () => {
    const f = useFake({ project_crew: { data: [] } }, { projects_over_budget: { data: ['p2'] } });
    const d = await getOwnerData(['p1', 'p2'], '2026-10-10');
    expect(d.overBudget).toEqual(['p2']);
    expect(f.calls.filter((c) => c.table === 'rpc:projects_over_budget')).toHaveLength(1);
    expect(f.calls.some((c) => c.table === 'budget_items' || c.table === 'expenses')).toBe(false);
  });
  it('reads the days ahead once for every project, and keeps the next three per project', async () => {
    const day = (p: string, n: number, d: string) => ({ project_id: p, day_number: n, shoot_date: d });
    const f = useFake({ shoot_days: { data: [day('p1', 1, '2026-10-11'), day('p1', 2, '2026-10-12'), day('p1', 3, '2026-10-13'), day('p1', 4, '2026-10-14'), day('p2', 1, '2026-10-20')] } });
    const d = await getOwnerData(['p1', 'p2'], '2026-10-10');
    expect(f.calls.filter((c) => c.table === 'shoot_days' && c.method === 'select')).toHaveLength(1);
    expect(d.sheets.map((s) => `${s.project_id}:${s.shoot_day}`).sort()).toEqual(['p1:1', 'p1:2', 'p1:3', 'p2:1']);
  });
  it('names the acknowledgement alert when its read fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    useFake({
      call_sheets: { data: [{ id: 'c1', project_id: 'p1', shoot_day: 1, shoot_date: '2026-10-12', version: 1, issued_at: '2026-10-01' }] },
      call_sheet_acks: { error: boom },
    });
    const d = await getOwnerData(['p1'], '2026-10-10');
    expect(d.failed).toEqual(['call sheet acknowledgements']);
    expect(d.sheets).toHaveLength(1);
  });
});

describe('getUnackedSheets (BACKLOG 3.62: reads only what lies ahead)', () => {
  it('reads every project at once, and a sheet counts only on its own project\'s day', async () => {
    const f = useFake({
      shoot_days: { data: [{ id: 'd3', project_id: 'p1', day_number: 3, shoot_date: '2026-10-12' }] },
      // p2 has no day 3 ahead and its sheet is dated in the past: the shared day number must not carry it.
      call_sheets: { data: [sheet, { ...sheet, id: 'c2', project_id: 'p2', shoot_day_id: 'd-p2', shoot_date: '2026-09-01' }] },
      project_crew: { data: [{ project_id: 'p1', user_id: 'u1' }, { project_id: 'p2', user_id: 'u2' }] },
      call_sheet_acks: { data: [] },
    });
    const rows = await getUnackedSheets(['p1', 'p2', 'p3'], '2026-10-10');
    expect(rows.map((r) => r.id)).toEqual(['c1']);
    expect(f.calls.filter((c) => c.table === 'shoot_days' && c.method === 'select')).toHaveLength(1);
    expect(f.calls.filter((c) => c.table === 'call_sheets' && c.method === 'select')).toHaveLength(1);
    expect(f.argsOf('project_crew', 'in')).toEqual([['project_id', ['p1']]]);
  });

  const sheet = { id: 'c1', project_id: 'p1', shoot_day: 3, shoot_day_id: 'd3', shoot_date: '2026-10-12', version: 1, issued_at: '2026-10-01' };
  it('asks for the shoot days from today, then the issued sheets on those days or dated from today', async () => {
    const f = useFake({
      shoot_days: { data: [{ id: 'd3', project_id: 'p1', day_number: 3, shoot_date: '2026-10-12' }] },
      call_sheets: { data: [sheet] },
      project_crew: { data: [{ project_id: 'p1', user_id: 'u1' }] },
      call_sheet_acks: { data: [] },
    });
    const rows = await getUnackedSheets(['p1'], '2026-10-10');
    expect(f.argsOf('shoot_days', 'gte')).toEqual([['shoot_date', '2026-10-10']]);
    expect(f.argsOf('call_sheets', 'or')).toEqual([['shoot_day_id.in.(d3),shoot_date.gte.2026-10-10']]);
    expect(rows).toEqual([{ id: 'c1', project_id: 'p1', shoot_day: 3, date: '2026-10-12', waiting: 1, of: 1 }]);
  });
  it('with no days ahead, asks only for sheets dated from today', async () => {
    const f = useFake({ shoot_days: { data: [] }, call_sheets: { data: [] } });
    expect(await getUnackedSheets(['p1'], '2026-10-10')).toEqual([]);
    expect(f.argsOf('call_sheets', 'gte')).toEqual([['shoot_date', '2026-10-10']]);
    expect(f.calls.some((c) => c.table === 'project_crew' || c.table === 'call_sheet_acks')).toBe(false);
  });
  it('drops a sheet dated ahead whose day the schedule has since dated earlier', async () => {
    const f = useFake({
      shoot_days: [{ data: [] }, { data: [{ id: 'd3', project_id: 'p1', day_number: 3, shoot_date: '2026-10-01' }] }],
      call_sheets: { data: [sheet] },
    });
    expect(await getUnackedSheets(['p1'], '2026-10-10')).toEqual([]);
    expect(f.argsOf('shoot_days', 'in')).toEqual([['project_id', ['p1']], ['id', ['d3']]]);
    expect(f.calls.some((c) => c.table === 'call_sheet_acks')).toBe(false);
  });
});

describe('getLiveDayData', () => {
  it('names the next dated day, and reads nothing else, when no sheet is dated today', async () => {
    const f = useFake({ projects: { data: { title: 'Pier' } }, call_sheets: { data: [{ id: 's2', shoot_day: 2, shoot_date: '2026-10-14', estimated_wrap: null }] } });
    const d = await getLiveDayData('p1', '2026-10-12');
    expect(d).toMatchObject({ title: 'Pier', sheet: null, next: { shoot_day: 2, shoot_date: '2026-10-14' }, scenes: [], takes: [] });
    expect(f.calls.some((c) => c.table === 'scenes' || c.table === 'shots')).toBe(false);
  });
  it("reads today's clock, scenes and shots when there is a sheet today", async () => {
    useFake({
      projects: { data: { title: 'Pier' } },
      call_sheets: { data: [{ id: 's1', shoot_day: 1, shoot_date: '2026-10-12', estimated_wrap: '19:00' }] },
      set_log: { data: [{ kind: 'call', at: '2026-10-12T07:00:00Z' }] },
      scenes: { data: [{ id: 'sc1', scene_number: 1 }] }, shots: { data: [{ id: 'sh1', scene_id: 'sc1' }] }, production_records: { data: [] },
    });
    const d = await getLiveDayData('p1', '2026-10-12');
    expect(d.sheet?.id).toBe('s1');
    expect(d.clockRows).toHaveLength(1);
    expect(d.scenes).toHaveLength(1);
    expect(d.shots).toHaveLength(1);
  });
  it('throws when a read fails', async () => {
    useFake({ projects: { error: boom } });
    await expect(getLiveDayData('p1', '2026-10-12')).rejects.toBe(boom);
  });
});

describe('getOwnerDirectionFacts', () => {
  it('reads nothing for an owner with no projects', async () => {
    const f = useFake({});
    expect(await getOwnerDirectionFacts([])).toEqual({ dated: new Set(), crew: [] });
    expect(f.calls.length).toBe(0);
  });
  it('joins the extra crafts onto each crew row', async () => {
    useFake({
      call_sheets: { data: [{ project_id: 'p1' }] },
      project_crew: { data: [{ project_id: 'p1', user_id: 'u1', status: 'confirmed', craft: 'Gaffer' }] },
      project_crew_crafts: { data: [{ project_id: 'p1', user_id: 'u1', craft: 'Director' }] },
    });
    const r = await getOwnerDirectionFacts(['p1']);
    expect([...r.dated]).toEqual(['p1']);
    expect(r.crew[0].crafts).toEqual(['Director']);
  });
});
