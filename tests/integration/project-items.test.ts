import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, anonClient, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// Open entity kinds (Project OS slice 5): a podcast's episodes and guests, any project's own kinds. Everyone who can open the project
// reads and adds; they edit label/fields/order but never the kind or the project; only the creator or a shaper removes; an outsider
// sees and does nothing. Each item gets an entity (so a card and links) under its own id.
let cast: Cast;
let projectId: string;
let otherProjectId: string;
let itemId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Open kinds'));
  ({ projectId: otherProjectId } = await createCrewedProject(cast, 'Another'));
});
afterAll(async () => { await destroyCast(cast); });

const items = (c: any) => c.from('project_items');

describe('project_items', () => {
  it('the owner adds an item and it becomes an entity under its own id', async () => {
    const { data, error } = await items(cast.sam.client).insert({ project_id: projectId, kind: 'episode', label: 'Pilot', fields: { number: 1 } }).select('id, created_by').single();
    expect(error).toBeNull();
    expect(data.created_by).toBe(cast.sam.id);
    itemId = data.id;
    const ent = await cast.sam.client.from('entities').select('kind, label').eq('id', itemId).single();
    expect(ent.data).toEqual({ kind: 'episode', label: 'Pilot' });
  });

  it('crew reads it, adds their own, and renames it (the entity follows)', async () => {
    expect((await items(cast.jordan.client).select('label').eq('id', itemId).single()).data.label).toBe('Pilot');
    const own = await items(cast.jordan.client).insert({ project_id: projectId, kind: 'guest', label: 'Ada' }).select('id').single();
    expect(own.error).toBeNull();
    const renamed = await items(cast.jordan.client).update({ label: 'Pilot (cut)', fields: { number: 1, status: 'Booked' } }).eq('id', itemId).select('id');
    expect(renamed.error).toBeNull();
    expect(renamed.data).toHaveLength(1);
    const ent = await cast.sam.client.from('entities').select('label').eq('id', itemId).single();
    expect(ent.data?.label).toBe('Pilot (cut)');
  });

  it('nobody moves an item to another kind or project, or writes who made it', async () => {
    expect((await items(cast.sam.client).update({ kind: 'guest' }).eq('id', itemId)).error).not.toBeNull();
    expect((await items(cast.sam.client).update({ project_id: otherProjectId }).eq('id', itemId)).error).not.toBeNull();
    expect((await items(cast.jordan.client).insert({ project_id: projectId, kind: 'guest', label: 'Forged', created_by: cast.sam.id })).error).not.toBeNull();
  });

  it('refuses a built-in kind, a blank label and an oversized or non-object fields', async () => {
    for (const row of [
      { kind: 'scene', label: 'x' }, { kind: 'note', label: 'x' }, { kind: 'Bad Kind', label: 'x' },
      { kind: 'guest', label: '   ' }, { kind: 'guest', label: 'x', fields: [1] }, { kind: 'guest', label: 'x', fields: { a: 'y'.repeat(17000) } },
    ]) {
      expect((await items(cast.sam.client).insert({ project_id: projectId, ...row })).error).not.toBeNull();
    }
  });

  it('only the creator or a shaper removes: a viewer cannot remove the owner’s item, can remove their own; the owner removes anyone’s', async () => {
    const demote = await cast.sam.client.from('project_crew').update({ role: 'viewer' }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
    expect(demote.error).toBeNull();
    const gone = await items(cast.jordan.client).delete().eq('id', itemId).select('id');
    expect(gone.data ?? []).toEqual([]);
    const mine = await items(cast.jordan.client).insert({ project_id: projectId, kind: 'idea', label: 'Mine' }).select('id').single();
    expect(mine.error).toBeNull();
    const own = await items(cast.jordan.client).delete().eq('id', mine.data.id).select('id');
    expect(own.data).toHaveLength(1);
    const theirs = await items(cast.jordan.client).insert({ project_id: projectId, kind: 'idea', label: 'Theirs' }).select('id').single();
    const removed = await items(cast.sam.client).delete().eq('id', theirs.data.id).select('id');
    expect(removed.data).toHaveLength(1);
    expect((await cast.sam.client.from('entities').select('id').eq('id', theirs.data.id)).data).toEqual([]);
  });

  it('a viewer updates only their own item (their demotion above stands)', async () => {
    expect((await items(cast.jordan.client).update({ label: 'Pilot (viewer edit)' }).eq('id', itemId).select('id')).data ?? []).toEqual([]);
    const own = await items(cast.jordan.client).insert({ project_id: projectId, kind: 'idea', label: 'Viewer idea' }).select('id').single();
    expect(own.error).toBeNull();
    const edited = await items(cast.jordan.client).update({ label: 'Viewer idea, revised' }).eq('id', own.data.id).select('id');
    expect(edited.error).toBeNull();
    expect(edited.data).toHaveLength(1);
  });

  it('an outsider sees nothing and writes nothing; anon too', async () => {
    expect((await items(cast.riley.client).select('*').eq('project_id', projectId)).data).toEqual([]);
    expect((await items(cast.riley.client).insert({ project_id: projectId, kind: 'idea', label: 'Sneaky' })).error).not.toBeNull();
    expect((await items(cast.riley.client).update({ label: 'Hacked' }).eq('id', itemId).select('id')).data ?? []).toEqual([]);
    expect((await items(cast.riley.client).delete().eq('id', itemId).select('id')).data ?? []).toEqual([]);
    expect((await cast.riley.client.from('entities').select('id').eq('id', itemId)).data).toEqual([]);
    expect((await items(anonClient()).select('*').eq('project_id', projectId)).data ?? []).toEqual([]);
  });
});
