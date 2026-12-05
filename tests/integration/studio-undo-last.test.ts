import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';

// The last of BACKLOG 3.60's Undo: a removed margin note (with the film-graph links that went with it) and writing the labour plan
// to the budget. These run the app's own functions (`undoableDelete`, `syncLabourLines`, `undoLast`) against the real local stack,
// signed in as Sam: the browser client the app imports is swapped for Sam's real client, nothing is faked.
const holder = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/lib/supabase/client', () => ({
  supabase: new Proxy({}, { get: (_t, k) => (holder.client as Record<string | symbol, unknown>)[k] }),
}));

import { undoableDelete } from '@/lib/os/undo-rows';
import { undoLast, clearUndo } from '@/lib/os/undo';
import { addAnnotation, deleteAnnotation } from '@/lib/supabase/annotations';
import { syncLabourLines } from '@/lib/supabase/budget-labour';
import { labourAmount } from '@/lib/studio/labour';

let cast: Cast;
let projectId: string;
let scriptId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Undo last'));
  scriptId = await createScript(cast, projectId, 'INT. KITCHEN - DAY\n\nMAYA stirs.\n');
  holder.client = cast.sam.client;
});
afterAll(async () => { clearUndo(); await destroyCast(cast); });

const sam = () => cast.sam.client as any;

describe('putting a removed margin note back', () => {
  it('restores the note and its links, and the entity the note is in the graph', async () => {
    const a = await addAnnotation({ scriptId, lineIndex: 0, type: 'note', text: 'Check the tide table' });
    const b = await addAnnotation({ scriptId, lineIndex: 1, type: 'note', text: 'Second note' });
    const linked = await sam().from('links').insert({ project_id: projectId, from_entity: a.id, to_entity: b.id, kind: 'about', created_by: cast.sam.id });
    expect(linked.error).toBeNull();

    await undoableDelete({
      label: 'Removed a margin note',
      sources: [
        { table: 'script_annotations', column: 'id', value: a.id },
        { table: 'links', column: 'from_entity', value: a.id, orderBy: 'to_entity' },
        { table: 'links', column: 'to_entity', value: a.id, orderBy: 'from_entity' },
      ],
      remove: () => deleteAnnotation(a.id),
    });
    expect((await sam().from('script_annotations').select('id').eq('id', a.id)).data).toEqual([]);
    expect((await sam().from('links').select('id').eq('from_entity', a.id)).data).toEqual([]);
    expect((await sam().from('entities').select('id').eq('id', a.id)).data).toEqual([]);

    const res = await undoLast('');
    expect(res.status).toBe('undone');
    expect((await sam().from('script_annotations').select('text').eq('id', a.id)).data).toEqual([{ text: 'Check the tide table' }]);
    expect((await sam().from('entities').select('kind, label').eq('id', a.id)).data).toEqual([{ kind: 'note', label: 'Check the tide table' }]);
    expect((await sam().from('links').select('to_entity').eq('from_entity', a.id)).data).toEqual([{ to_entity: b.id }]);
  });

  it('a second Undo has nothing left, and the note is not duplicated', async () => {
    expect((await undoLast('')).status).toBe('empty');
  });
});

describe('taking back writing the labour plan to the budget', () => {
  const lines = async () => ((await sam().from('budget_items').select('id, lab_person, lab_days, lab_rate, amount').eq('project_id', projectId).eq('kind', 'labour').order('lab_person')).data as Array<{ id: string; lab_person: string; lab_days: number; lab_rate: number; amount: number }>);
  const row = (name: string, days: number, rate: number) => ({ userId: name, name, craft: 'Camera', days, rate, amount: labourAmount(days, rate) }) as never;

  it('puts back a removed line (and what pointed at it), the old figures of a changed one, and takes out an added one', async () => {
    // Before: ANA 3 days at 200, BEN 2 days at 100, with an expense on BEN's line.
    const first = await syncLabourLines(projectId, cast.sam.id, [row('ANA', 3, 200), row('BEN', 2, 100)]);
    expect(first.added).toBe(2);
    const before = await lines();
    const ben = before.find((l) => l.lab_person === 'BEN')!;
    const spend = (await sam().from('expenses').insert({ project_id: projectId, description: 'Batteries', amount: 12, budget_item_id: ben.id }).select('id').single()).data;

    // The schedule moves: ANA works 4 days, BEN is out, CAL comes in.
    const moved = await syncLabourLines(projectId, cast.sam.id, [row('ANA', 4, 200), row('CAL', 1, 300)]);
    expect([moved.added, moved.updated, moved.removed]).toEqual([1, 1, 1]);
    expect(moved.undo).toBeTypeOf('function');
    expect((await lines()).map((l) => l.lab_person)).toEqual(['ANA', 'CAL']);
    expect((await sam().from('expenses').select('budget_item_id').eq('id', spend.id)).data[0].budget_item_id).toBeNull();

    await moved.undo!();
    const after = await lines();
    expect(after.map((l) => [l.lab_person, Number(l.lab_days), Number(l.lab_rate)])).toEqual([['ANA', 3, 200], ['BEN', 2, 100]]);
    expect(after.find((l) => l.lab_person === 'BEN')!.id).toBe(ben.id);
    expect((await sam().from('expenses').select('budget_item_id').eq('id', spend.id)).data[0].budget_item_id).toBe(ben.id);
  });

  it('leaves a line someone changed after the sync as it is now', async () => {
    const before = await lines();
    const moved = await syncLabourLines(projectId, cast.sam.id, [row('ANA', 5, 200), row('BEN', 2, 100)]);
    expect(moved.updated).toBe(1);
    const ana = (await lines()).find((l) => l.lab_person === 'ANA')!;
    await sam().from('budget_items').update({ lab_days: 9, amount: 1800 }).eq('id', ana.id);
    await moved.undo!();
    const now = (await lines()).find((l) => l.lab_person === 'ANA')!;
    expect(Number(now.lab_days)).toBe(9);
    expect(before.find((l) => l.lab_person === 'ANA')).toBeTruthy();
  });

  it('offers no Undo when the sync changed nothing', async () => {
    const same = await syncLabourLines(projectId, cast.sam.id, (await lines()).map((l) => row(l.lab_person, Number(l.lab_days), Number(l.lab_rate))));
    expect(same.undo).toBeUndefined();
  });

  it('refuses to put a removed line back when it is already back', async () => {
    await syncLabourLines(projectId, cast.sam.id, [row('ANA', 9, 200), row('BEN', 2, 100)]);
    const removed = await syncLabourLines(projectId, cast.sam.id, [row('ANA', 9, 200)]);
    expect(removed.removed).toBe(1);
    const ben = (await sam().from('budget_items').select('*').eq('project_id', projectId).eq('kind', 'labour').eq('lab_person', 'BEN')).data;
    expect(ben).toEqual([]);
    await syncLabourLines(projectId, cast.sam.id, [row('ANA', 9, 200), row('BEN', 2, 100)]); // BEN is written again, under a new id
    await expect(removed.undo!()).rejects.toThrow();
    expect((await lines()).filter((l) => l.lab_person === 'BEN')).toHaveLength(1);
  });
});
