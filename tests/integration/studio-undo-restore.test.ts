import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';

// Studio Undo (BACKLOG 3.60): a delete is taken back by reading the rows first and inserting them again under their own ids,
// parent first. This pins that the owner can do it with the cascade and the nulled references, and that crew and outsiders
// cannot put back what they may not write.
let cast: Cast;
let projectId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Studio undo'));
});
afterAll(async () => { await destroyCast(cast); });

const sam = () => cast.sam.client as any;

describe('putting a deleted budget line back', () => {
  it('restores the line, its fringe link and the expense that pointed at it', async () => {
    const line = (await sam().from('budget_items').insert({ project_id: projectId, category: 'Camera', amount: 500 }).select('*').single()).data;
    const fringe = (await sam().from('budget_fringes').insert({ project_id: projectId, name: 'Pension', percent: 5 }).select('*').single()).data;
    await sam().from('budget_item_fringes').insert({ project_id: projectId, budget_item_id: line.id, fringe_id: fringe.id });
    const spend = (await sam().from('expenses').insert({ project_id: projectId, description: 'Lens', amount: 40, budget_item_id: line.id }).select('id').single()).data;

    const lineRows = (await sam().from('budget_items').select('*').eq('id', line.id)).data;
    const linkRows = (await sam().from('budget_item_fringes').select('*').eq('budget_item_id', line.id)).data;
    const pointing = (await sam().from('expenses').select('id').eq('budget_item_id', line.id)).data.map((r: any) => r.id);
    expect(linkRows).toHaveLength(1);

    expect((await sam().from('budget_items').delete().eq('id', line.id)).error).toBeNull();
    expect((await sam().from('budget_items').select('id').eq('id', line.id)).data).toEqual([]);
    expect((await sam().from('expenses').select('budget_item_id').eq('id', spend.id)).data[0].budget_item_id).toBeNull();

    expect((await sam().from('budget_items').insert(lineRows)).error).toBeNull();
    expect((await sam().from('budget_item_fringes').insert(linkRows)).error).toBeNull();
    expect((await sam().from('expenses').update({ budget_item_id: line.id }).in('id', pointing)).error).toBeNull();

    const strip = (rs: any[]) => rs.map(({ updated_at: _u, ...r }) => r);
    expect(strip((await sam().from('budget_items').select('*').eq('id', line.id)).data)).toEqual(strip(lineRows));
    expect((await sam().from('budget_item_fringes').select('*').eq('budget_item_id', line.id)).data).toHaveLength(1);
    expect((await sam().from('expenses').select('budget_item_id').eq('id', spend.id)).data[0].budget_item_id).toBe(line.id);
  });

  it('refuses a second restore (the row is already back)', async () => {
    const line = (await sam().from('budget_items').insert({ project_id: projectId, category: 'Sound', amount: 10 }).select('*').single()).data;
    const { error } = await sam().from('budget_items').insert(line);
    expect(error?.code).toBe('23505');
  });

  it('crew and an outsider cannot restore a line the owner deleted', async () => {
    const line = (await sam().from('budget_items').insert({ project_id: projectId, category: 'Grip', amount: 70 }).select('*').single()).data;
    await sam().from('budget_items').delete().eq('id', line.id);
    for (const who of [cast.jordan, cast.riley]) {
      expect(((await (who.client as any).from('budget_items').insert(line)).error)).not.toBeNull();
    }
    expect((await sam().from('budget_items').select('id').eq('id', line.id)).data).toEqual([]);
  });
});

describe('putting a deleted breakdown category back', () => {
  it('restores the category and its elements, parent first', async () => {
    const catRes = await sam().from('breakdown_categories').insert({ project_id: projectId, key: 'undo-cat', label: 'Undo cat', color: '#c0392b' }).select('*').single();
    expect(catRes.error).toBeNull();
    const cat = catRes.data;
    const made = await sam().from('breakdown_elements').insert({ project_id: projectId, category_id: cat.id, name: 'Rifle' }).select('*').single();
    expect(made.error).toBeNull();
    const el = made.data;
    expect((await sam().from('breakdown_categories').delete().eq('id', cat.id)).error).toBeNull();
    expect((await sam().from('breakdown_elements').select('id').eq('id', el.id)).data).toEqual([]);
    expect((await sam().from('breakdown_elements').insert(el)).error).not.toBeNull(); // child first fails
    expect((await sam().from('breakdown_categories').insert(cat)).error).toBeNull();
    expect((await sam().from('breakdown_elements').insert(el)).error).toBeNull();
  });
});

describe('putting a deleted library item back (BACKLOG 3.60)', () => {
  it('restores the item with its scene link and the post cut and note that went with it, and re-points the receipt', async () => {
    const scriptId = await createScript(cast, projectId, 'INT. ROOM - DAY\n\nSomeone.\n');
    let scene: any = null;
    for (let i = 0; i < 20 && !scene; i++) {
      scene = (await sam().from('scenes').select('id').eq('script_id', scriptId).limit(1)).data?.[0];
      if (!scene) await new Promise((r) => setTimeout(r, 250));
    }
    const item = (await sam().from('media').insert({ project_id: projectId, kind: 'link', title: 'Ref clip', external_url: 'https://example.com/ref' }).select('*').single()).data;
    if (scene) await sam().from('scene_media').insert({ project_id: projectId, scene_id: scene.id, media_id: item.id });
    const cutRes = await sam().from('post_cuts').insert({ project_id: projectId, title: 'Cut A', media_id: item.id }).select('*').single();
    expect(cutRes.error).toBeNull();
    const cut = cutRes.data;
    const noteRes = await sam().from('post_notes').insert({ project_id: projectId, cut_id: cut.id, body: 'trim', at_seconds: 12, created_by: cast.sam.id }).select('*').single();
    expect(noteRes.error?.message ?? null).toBeNull();
    const note = noteRes.data;
    expect((await sam().from('post_notes').update({ resolved_at: new Date().toISOString(), resolved_by: cast.sam.id }).eq('id', note.id)).error).toBeNull();
    const spend = (await sam().from('expenses').insert({ project_id: projectId, description: 'Receipt', amount: 5, receipt_media_id: item.id }).select('id').single()).data;

    const rows = {
      media: (await sam().from('media').select('*').eq('id', item.id)).data,
      links: (await sam().from('scene_media').select('*').eq('media_id', item.id)).data,
      cuts: (await sam().from('post_cuts').select('*').eq('media_id', item.id)).data,
      notes: (await sam().from('post_notes').select('*').eq('cut_id', cut.id)).data,
    };
    expect((await sam().from('media').delete().eq('id', item.id)).error).toBeNull();
    expect((await sam().from('post_notes').select('id').eq('id', note.id)).data).toEqual([]);
    expect((await sam().from('expenses').select('receipt_media_id').eq('id', spend.id)).data[0].receipt_media_id).toBeNull();

    // Crew cannot put the owner's item back; the owner can, parent first.
    expect((await (cast.jordan.client as any).from('media').insert(rows.media)).error).not.toBeNull();
    expect((await sam().from('media').insert(rows.media)).error).toBeNull();
    if (rows.links.length) expect((await sam().from('scene_media').insert(rows.links)).error).toBeNull();
    expect((await sam().from('post_cuts').insert(rows.cuts)).error).toBeNull();
    // A resolved note cannot be inserted resolved (policy): in empty, then resolved again.
    expect((await sam().from('post_notes').insert(rows.notes.map((n: any) => ({ ...n, resolved_at: null, resolved_by: null })))).error).toBeNull();
    expect((await sam().from('post_notes').update({ resolved_at: rows.notes[0].resolved_at, resolved_by: cast.sam.id }).eq('id', note.id)).error).toBeNull();
    const re = await sam().from('expenses').update({ receipt_media_id: item.id }).eq('id', spend.id).select('id');
    expect(re.data).toHaveLength(1);
    expect((await sam().from('expenses').select('receipt_media_id').eq('id', spend.id)).data[0].receipt_media_id).toBe(item.id);
    expect((await sam().from('post_notes').select('resolved_at').eq('id', note.id)).data[0].resolved_at).not.toBeNull();
  });
});

describe('putting a cleared call back', () => {
  it('restores the same call row, and a conditional revert refuses once it changed', async () => {
    const sheet = (await sam().from('call_sheets').insert({ project_id: projectId, shoot_day: 1 }).select('*').single()).data;
    const call = (await sam().from('call_sheet_calls').insert({ call_sheet_id: sheet.id, project_id: projectId, character_name: 'MAYA', call_time: '07:30', remarks: 'hair' }).select('*').single()).data;
    expect((await sam().from('call_sheet_calls').delete().eq('id', call.id)).error).toBeNull();
    expect((await sam().from('call_sheet_calls').insert(call)).error).toBeNull();
    expect((await sam().from('call_sheet_calls').insert(call)).error?.code).toBe('23505');
    await sam().from('call_sheet_calls').update({ remarks: 'changed elsewhere' }).eq('id', call.id);
    const stale = await sam().from('call_sheet_calls').update({ remarks: 'old' }).eq('id', call.id).eq('remarks', 'hair').select('id');
    expect(stale.data).toEqual([]);
  });
});
