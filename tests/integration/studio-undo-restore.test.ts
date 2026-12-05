import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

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
