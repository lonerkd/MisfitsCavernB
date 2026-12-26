import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { getBreakdown, getBudget, getLibraryItem, getScheduleDay, getScript, listLibrary, listScenes, listScripts } from '@/lib/api/handlers/tools';
import type { Principal } from '@/lib/api/principal';
import { adminClient, createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject, createScript } from './support/project';

// The v1 tool reads (BACKLOG 3.88, build pack slice 8, P8b), each handler run with the persona's own client. Jordan is
// confirmed crew with the Writer craft (no budget.read); Riley is an outsider. A scene links to its day and place by
// its text columns (internal.scenes_link_place_and_day), so the fixtures set those.
const BUCKET = 'project-media';
let cast: Cast;
let pid: string;
let otherPid: string;
let scriptId: string;
const ids: Record<string, string> = {};
const uploaded: string[] = [];

const me = (p: Persona): Principal => ({ kind: 'person', userId: p.id });
const q = (s = '') => new URLSearchParams(s);
async function refused(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}
async function id(r: PromiseLike<{ data: { id: string } | null; error: unknown }>): Promise<string> {
  const { data, error } = await r;
  expect(error).toBeNull();
  return data!.id;
}

beforeAll(async () => {
  cast = await createCast();
  ({ projectId: pid } = await createCrewedProject(cast, 'Tool reads'));
  expect((await cast.sam.client.from('project_crew').update({ craft: 'Writer' }).eq('project_id', pid).eq('user_id', cast.jordan.id)).error).toBeNull();
  otherPid = await id(cast.sam.client.from('projects').insert({ title: 'Elsewhere', creator_id: cast.sam.id }).select('id').single());
  scriptId = await createScript(cast, pid, 'INT. KITCHEN - NIGHT\n\nMARA pours tea.\n');
  ids.otherScript = await createScript(cast, otherPid, 'EXT. ROOF - DAY');
  ids.day = await id(cast.sam.client.from('shoot_days').insert({ project_id: pid, day_number: 1, shoot_date: '2027-01-05' }).select('id').single());
  ids.place = await id(cast.sam.client.from('project_locations').insert({ project_id: pid, name: 'MARA FLAT', address: '1 Main St', contact: 'Do not leak', cost: 500 }).select('id').single());
  ids.s1 = await id(cast.sam.client.from('scenes').insert({ project_id: pid, scene_number: 1, title: 'KITCHEN', heading: 'INT. KITCHEN - NIGHT', ordinal: 1, script_id: scriptId, shoot_day: 1, location: 'MARA FLAT' }).select('id').single());
  // scenes.shoot_day defaults to 1, so a scene off the schedule says so.
  ids.s2 = await id(cast.sam.client.from('scenes').insert({ project_id: pid, scene_number: 2, title: 'ROOF', heading: 'EXT. ROOF - DAY', ordinal: 2, script_id: scriptId, shoot_day: null }).select('id').single());
  ids.s3 = await id(cast.sam.client.from('scenes').insert({ project_id: pid, scene_number: 3, title: 'HALL', heading: 'INT. HALL - DAY', ordinal: 3, script_id: scriptId, shoot_day: null }).select('id').single());
  expect((await cast.sam.client.from('scenes').update({ removed_at: new Date().toISOString() }).eq('id', ids.s3)).error).toBeNull();
  ids.mara = await id(cast.sam.client.from('characters').insert({ project_id: pid, name: 'MARA' }).select('id').single());
  expect((await cast.sam.client.from('scene_characters').insert({ project_id: pid, scene_id: ids.s1, character_id: ids.mara })).error).toBeNull();
  const props = (await cast.sam.client.from('breakdown_categories').select('id').eq('project_id', pid).eq('key', 'props').single()).data!.id;
  ids.teapot = await id(cast.sam.client.from('breakdown_elements').insert({ project_id: pid, category_id: props, name: 'Teapot', cost: 65 }).select('id').single());
  ids.ladder = await id(cast.sam.client.from('breakdown_elements').insert({ project_id: pid, category_id: props, name: 'Ladder' }).select('id').single());
  expect((await cast.sam.client.from('scene_elements').insert({ project_id: pid, scene_id: ids.s1, element_id: ids.teapot })).error).toBeNull();
  expect((await cast.sam.client.from('call_sheets').insert({ project_id: pid, shoot_day: 1, shoot_day_id: ids.day, shoot_date: '2027-01-05', general_call: '07:00', hospital_name: 'General', hospital_phone: '555-0100', police_phone: '555-0199' })).error).toBeNull();
  ids.link = await id(cast.sam.client.from('media').insert({ project_id: pid, kind: 'link', external_url: 'https://example.com/look', title: 'Look', created_by: cast.sam.id }).select('id').single());
  const fileId = randomUUID();
  const path = `${pid}/${fileId}/frame.png`; // media_storage_path_check: <project>/<media id>/<name>
  expect((await cast.sam.client.storage.from(BUCKET).upload(path, Buffer.from('89504e470d0a1a0a', 'hex'), { contentType: 'image/png' })).error).toBeNull();
  uploaded.push(path);
  ids.file = await id(cast.sam.client.from('media').insert({ id: fileId, project_id: pid, kind: 'image', title: 'Frame', storage_path: path, mime_type: 'image/png', created_by: cast.sam.id }).select('id').single());
  expect((await cast.sam.client.from('budget_items').insert([
    // A multi-row insert sends the union of keys, so every row names every column (a missing one would be null).
    { project_id: pid, category: 'Camera', amount: 1000, actual_cost: 900, currency: 'CAD', above_the_line: false },
    { project_id: pid, category: 'Camera', amount: 200, actual_cost: 0, currency: 'USD', above_the_line: false },
    { project_id: pid, category: 'Writer', amount: 5000, actual_cost: 0, currency: 'CAD', above_the_line: true },
  ])).error).toBeNull();
});
afterAll(async () => {
  if (uploaded.length) await adminClient().storage.from(BUCKET).remove(uploaded);
  await destroyCast(cast);
});

describe('scripts and scenes', () => {
  it('lists scripts and reads one with a revision hash', async () => {
    const listed = (await listScripts(cast.jordan.client, me(cast.jordan), pid, q())).items.map((s) => s.id);
    expect(listed).toContain(scriptId);
    expect(listed).not.toContain(ids.otherScript);
    const s = await getScript(cast.jordan.client, me(cast.jordan), pid, scriptId, q());
    expect(s.content).toContain('MARA pours tea.');
    expect(s.revision).toBe(createHash('sha256').update(s.content).digest('hex'));
    expect(Object.keys(s)).not.toEqual(expect.arrayContaining(['yjs_state']));
    expect(JSON.stringify(s)).not.toMatch(/share_token|yjs_state/);
  });

  it('a script of another project is 404, and one over 512 KB is 413', async () => {
    expect((await refused(getScript(cast.sam.client, me(cast.sam), pid, ids.otherScript, q()))).status).toBe(404);
    const big = await createScript(cast, pid, 'x'.repeat(520 * 1024));
    expect((await refused(getScript(cast.sam.client, me(cast.sam), pid, big, q()))).details).toEqual({ reason: 'script' });
  });

  it('scenes come in order with who is in them, removed scenes left out', async () => {
    const all = await listScenes(cast.jordan.client, me(cast.jordan), pid, q());
    const mine = [ids.s1, ids.s2, ids.s3];
    expect(all.items.map((s) => s.id).filter((x) => mine.includes(x))).toEqual([ids.s1, ids.s2]);
    expect(all.items[0].characters).toEqual([{ id: ids.mara, name: 'MARA' }]);
    expect((await listScenes(cast.jordan.client, me(cast.jordan), pid, q('from=2&to=2'))).items.map((s) => s.id).filter((x) => mine.includes(x))).toEqual([ids.s2]);
    expect((await refused(listScenes(cast.jordan.client, me(cast.jordan), pid, q('from=3&to=1')))).details).toMatchObject({ reason: 'bad_range' });
  });
});

describe('the Library', () => {
  it('lists items and gives a file a short-lived link, a link none', async () => {
    expect((await listLibrary(cast.jordan.client, me(cast.jordan), pid, q('kind=image'))).items.map((m) => m.id)).toEqual([ids.file]);
    const file = await getLibraryItem(cast.jordan.client, me(cast.jordan), pid, ids.file, q());
    expect(file.signed_url).toMatch(/^https?:\/\//);
    expect(Date.parse(file.signed_url_expires_at!)).toBeGreaterThan(Date.now());
    expect(JSON.stringify(file)).not.toContain('storage_path');
    const link = await getLibraryItem(cast.jordan.client, me(cast.jordan), pid, ids.link, q());
    expect(link.signed_url).toBeNull();
  });

  it('a hidden item is left out for crew and kept for its uploader', async () => {
    await adminClient().from('media').update({ hidden_at: new Date().toISOString() }).eq('id', ids.link);
    try {
      expect((await listLibrary(cast.jordan.client, me(cast.jordan), pid, q())).items.map((m) => m.id)).not.toContain(ids.link);
      expect((await refused(getLibraryItem(cast.jordan.client, me(cast.jordan), pid, ids.link, q()))).status).toBe(404);
      expect((await listLibrary(cast.sam.client, me(cast.sam), pid, q())).items.map((m) => m.id)).toContain(ids.link);
    } finally {
      await adminClient().from('media').update({ hidden_at: null }).eq('id', ids.link);
    }
  });
});

describe('breakdown, schedule and budget', () => {
  it('the breakdown has its categories and elements, filtered by scene, with no cost', async () => {
    const all = await getBreakdown(cast.jordan.client, me(cast.jordan), pid, q());
    expect(all.categories.map((c) => c.key)).toContain('props');
    expect(all.elements.find((e) => e.id === ids.teapot)).toMatchObject({ name: 'Teapot', scene_ids: [ids.s1] });
    expect(JSON.stringify(all)).not.toMatch(/"cost"|unit_cost/);
    expect((await getBreakdown(cast.jordan.client, me(cast.jordan), pid, q(`scene=${ids.s1}`))).elements.map((e) => e.id)).toEqual([ids.teapot]);
    expect((await getBreakdown(cast.jordan.client, me(cast.jordan), pid, q(`scene=${ids.s2}`))).elements).toEqual([]);
  });

  it('a shoot day has its scenes, places and call, and no emergency contacts', async () => {
    const d = await getScheduleDay(cast.jordan.client, me(cast.jordan), pid, '1', q());
    expect(d.day).toMatchObject({ id: ids.day, day_number: 1 });
    const onDay = d.scenes.map((s) => s.id);
    expect(onDay).toContain(ids.s1);
    expect(onDay).not.toContain(ids.s2);
    expect(onDay).not.toContain(ids.s3);
    expect(d.places).toContainEqual({ id: ids.place, name: 'MARA FLAT', address: '1 Main St' });
    for (const p of d.places) expect(Object.keys(p).sort()).toEqual(['address', 'id', 'name']);
    expect(d.call).toMatchObject({ shoot_day_id: ids.day });
    expect(JSON.stringify(d)).not.toMatch(/555-01|hospital|police|Do not leak/);
    expect((await refused(getScheduleDay(cast.jordan.client, me(cast.jordan), pid, '9', q()))).status).toBe(404);
    expect((await refused(getScheduleDay(cast.jordan.client, me(cast.jordan), pid, '0', q()))).status).toBe(400);
  });

  it('the budget needs budget.read, then groups by category and currency', async () => {
    expect((await refused(getBudget(cast.jordan.client, me(cast.jordan), pid, q()))).details).toMatchObject({ reason: 'missing_capability' });
    const b = await getBudget(cast.sam.client, me(cast.sam), pid, q());
    expect(b.currency).toBe('CAD');
    const camera = b.categories.find((c) => c.category === 'Camera' && !c.above_the_line)!;
    expect(camera.lines).toHaveLength(2);
    expect(Object.keys(camera.totals).sort()).toEqual(['CAD', 'USD']);
    expect(camera.totals.CAD).toMatchObject({ amount: 1000, actual: 900 });
    expect(camera.totals.USD.amount).toBe(200);
    expect(b.categories.find((c) => c.above_the_line)).toMatchObject({ category: 'Writer' });
    expect(b.totals.CAD.amount).toBe(6000);
    // Totals are the sums of the lines returned, with no conversion between currencies.
    const sum = b.categories.flatMap((c) => c.lines).filter((l) => (l.currency || 'CAD') === 'CAD').reduce((n, l) => n + Number(l.fringe_amount ?? 0), 0);
    expect(b.totals.CAD.fringe).toBe(sum);
  });
});

describe('who gets nothing', () => {
  it('an outsider gets 404 on every tool route', async () => {
    const r = cast.riley;
    for (const call of [
      () => listScripts(r.client, me(r), pid, q()),
      () => getScript(r.client, me(r), pid, scriptId, q()),
      () => listScenes(r.client, me(r), pid, q()),
      () => listLibrary(r.client, me(r), pid, q()),
      () => getLibraryItem(r.client, me(r), pid, ids.file, q()),
      () => getBreakdown(r.client, me(r), pid, q()),
      () => getScheduleDay(r.client, me(r), pid, '1', q()),
      () => getBudget(r.client, me(r), pid, q()),
    ]) expect((await refused(call())).status).toBe(404);
  });
});
