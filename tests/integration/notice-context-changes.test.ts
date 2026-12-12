import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Client as Pg } from 'pg';
import { adminClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, setVisibility } from './support/project';

// BACKLOG 3.53, slice 3: an issued call sheet that changed, notes open when picture lock is due, and a budget changed since it was
// approved. Each is said once per fact. Sam owns; Jordan is confirmed crew (made a lead); Riley is an outsider.
let cast: Cast;
let projectId: string;
let sheetId: string;
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

const sql = async (text: string) => {
  const pg = new Pg({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await pg.connect();
  try { await pg.query(text); } finally { await pg.end(); }
};
const run = (worker: 'stale_call_sheets' | 'open_cut_notes' | 'budget_changed') => sql(`select internal.notify_${worker}()`);
const notices = async (userId: string, type: string) =>
  (await adminClient().from('notifications').select('title, body, link').eq('user_id', userId).eq('type', type)).data ?? [];
const must = <T extends { error: unknown }>(res: T): T => { if (res.error) throw res.error; return res; };

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Context changes'));
  must(await adminClient().from('project_crew').update({ role: 'lead' }).eq('project_id', projectId).eq('user_id', cast.jordan.id));
});
afterAll(async () => { await destroyCast(cast); });

describe('a call sheet changed after it was issued', () => {
  it('says nothing for a draft or an unchanged issued sheet', async () => {
    const made = must(await cast.sam.client.from('call_sheets').insert({ project_id: projectId, shoot_day: 1, shoot_date: day(2), general_call: '07:00' }).select('id').single());
    sheetId = made.data!.id;
    await run('stale_call_sheets');
    must(await cast.sam.client.rpc('issue_call_sheet', { p_sheet: sheetId }));
    await run('stale_call_sheets');
    expect(await notices(cast.sam.id, 'call_sheet_stale')).toHaveLength(0);
  });

  it('tells the owner and the lead once, naming what changed; not an outsider', async () => {
    must(await cast.sam.client.from('call_sheets').update({ general_call: '08:00' }).eq('id', sheetId));
    await run('stale_call_sheets');
    await run('stale_call_sheets');
    const sam = await notices(cast.sam.id, 'call_sheet_stale');
    expect(sam).toHaveLength(1);
    expect(sam[0].title).toBe('Call sheet out of date: Day 1');
    expect(sam[0].body).toContain(`changed after v1 was issued for ${day(2)} (general call)`);
    expect(sam[0].link).toBe(`/studio?project=${projectId}&tab=production&view=schedule`);
    expect(await notices(cast.jordan.id, 'call_sheet_stale')).toHaveLength(1);
    expect(await notices(cast.riley.id, 'call_sheet_stale')).toHaveLength(0);
  });

  it('a lead of a private project is not told about the next version', async () => {
    must(await cast.sam.client.rpc('issue_call_sheet', { p_sheet: sheetId }));
    must(await cast.sam.client.from('call_sheets').update({ weather: 'Rain' }).eq('id', sheetId));
    await setVisibility(cast, projectId, 'private');
    await run('stale_call_sheets');
    expect(await notices(cast.sam.id, 'call_sheet_stale')).toHaveLength(2);
    expect(await notices(cast.jordan.id, 'call_sheet_stale')).toHaveLength(1);
    await setVisibility(cast, projectId, 'team');
  });

  it('whoever issued it is told too, while they can still change the project', async () => {
    const admin = adminClient();
    must(await admin.from('project_crew').update({ role: 'contributor' }).eq('project_id', projectId).eq('user_id', cast.jordan.id));
    must(await cast.jordan.client.rpc('issue_call_sheet', { p_sheet: sheetId }));
    must(await cast.sam.client.from('call_sheets').update({ notes: 'Gate B' }).eq('id', sheetId));
    await run('stale_call_sheets');
    expect(await notices(cast.jordan.id, 'call_sheet_stale')).toHaveLength(2);
    // The same contributor, now view-only, hears nothing about a later version they once issued.
    must(await cast.jordan.client.rpc('issue_call_sheet', { p_sheet: sheetId }));
    must(await admin.from('project_crew').update({ role: 'viewer' }).eq('project_id', projectId).eq('user_id', cast.jordan.id));
    must(await cast.sam.client.from('call_sheets').update({ notes: 'Gate C' }).eq('id', sheetId));
    await run('stale_call_sheets');
    expect(await notices(cast.jordan.id, 'call_sheet_stale')).toHaveLength(2);
    must(await admin.from('project_crew').update({ role: 'lead' }).eq('project_id', projectId).eq('user_id', cast.jordan.id));
  });
});

describe('notes open when picture lock is due', () => {
  it('says nothing until the picture-lock step is due soon', async () => {
    const cut = must(await cast.sam.client.from('post_cuts').insert({ project_id: projectId, title: 'Fine cut', url: 'https://example.com/cut' }).select('id').single());
    must(await cast.sam.client.from('post_notes').insert({ project_id: projectId, cut_id: cut.data!.id, at_seconds: 3, body: 'Trim' }));
    must(await cast.sam.client.from('post_items').insert({ project_id: projectId, kind: 'stage', step_key: 'picture-lock', title: 'Episode lock', due_date: day(20) }));
    await run('open_cut_notes');
    expect(await notices(cast.sam.id, 'cut_notes')).toHaveLength(0);
  });

  it('then tells the owner and the lead once, by the step\'s own title, count and date', async () => {
    must(await cast.sam.client.from('post_items').update({ due_date: day(2) }).eq('project_id', projectId).eq('step_key', 'picture-lock'));
    await run('open_cut_notes');
    await run('open_cut_notes');
    const sam = await notices(cast.sam.id, 'cut_notes');
    expect(sam).toHaveLength(1);
    expect(sam[0].title).toBe('1 edit note open: Episode lock');
    expect(sam[0].body).toContain(`"Episode lock" is due ${day(2)}`);
    expect(await notices(cast.jordan.id, 'cut_notes')).toHaveLength(1);
    expect(await notices(cast.riley.id, 'cut_notes')).toHaveLength(0);
  });

  it('a done step is quiet while its proof holds, and speaks again when it lapses; only edit notes count', async () => {
    const author = cast.sam.client;
    must(await author.from('post_notes').update({ resolved_at: new Date().toISOString(), resolved_by: cast.sam.id }).eq('project_id', projectId));
    must(await author.from('post_cuts').update({ locked_at: new Date().toISOString() }).eq('project_id', projectId));
    must(await author.from('post_items').update({ status: 'done', due_date: day(3) }).eq('project_id', projectId).eq('step_key', 'picture-lock'));
    const next = must(await author.from('post_cuts').insert({ project_id: projectId, title: 'Later cut', url: 'https://example.com/later' }).select('id').single());
    const note = { project_id: projectId, cut_id: next.data!.id, at_seconds: 5, body: 'Again' };
    must(await author.from('post_notes').insert({ ...note, department: 'sound' }));
    await run('open_cut_notes');
    expect(await notices(cast.sam.id, 'cut_notes')).toHaveLength(1);
    must(await author.from('post_notes').insert({ ...note, department: 'edit' }));
    await run('open_cut_notes');
    const sam = await notices(cast.sam.id, 'cut_notes');
    expect(sam).toHaveLength(2);
    expect(sam.some((n) => n.body?.includes(`is due ${day(3)} and cannot be ticked while 1 edit note is open.`))).toBe(true);
  });
});

describe('budget changed since approved', () => {
  it('says nothing while the budget is as approved', async () => {
    must(await cast.sam.client.from('budget_items').insert({ project_id: projectId, category: 'Camera', description: 'Lenses', amount: 100 }));
    await run('budget_changed');
    must(await cast.sam.client.from('projects').update({ budget_approved_at: new Date().toISOString() }).eq('id', projectId));
    await run('budget_changed');
    expect(await notices(cast.sam.id, 'budget_changed')).toHaveLength(0);
  });

  it('tells only the owner, once, with both figures', async () => {
    must(await cast.sam.client.from('budget_items').update({ amount: 250 }).eq('project_id', projectId));
    await run('budget_changed');
    await run('budget_changed');
    const sam = await notices(cast.sam.id, 'budget_changed');
    expect(sam).toHaveLength(1);
    expect(sam[0].body).toContain('was 100.00 (lines: 1). It is now 250.00 (lines: 1).');
    expect(await notices(cast.jordan.id, 'budget_changed')).toHaveLength(0);
    expect(await notices(cast.riley.id, 'budget_changed')).toHaveLength(0);
  });
});

describe('the permit notice with two shoot days on one date', () => {
  it('names both days in one notice, lowest first (20261212000600)', async () => {
    const admin = adminClient();
    must(await admin.from('project_locations').insert({ project_id: projectId, name: 'PIER', status: 'option', permit: 'needed' }));
    // Day 6 is written first, so row order alone would not put the lowest first.
    for (const n of [6, 5]) {
      must(await admin.from('shoot_days').insert({ project_id: projectId, day_number: n, shoot_date: day(1) }));
      must(await admin.from('scenes').insert({ project_id: projectId, scene_number: n, title: `S${n}`, heading: 'EXT. PIER - DAY', location: 'PIER', shoot_day: n }));
    }
    await sql('select internal.notify_shoot_soon_permits()');
    const sam = await notices(cast.sam.id, 'permit');
    expect(sam).toHaveLength(1);
    expect(sam[0].body).toContain('Days 5 and 6 shoot at PIER');
  });
});
