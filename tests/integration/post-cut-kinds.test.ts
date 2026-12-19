import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// Run D D6 (backlog 3.71, migration 20261212110000): every cut named — kind,
// parent lineage (same project only), and the deliverable it satisfies.
// Sam owns, Jordan is crew, Riley is an outsider.
let cast: Cast;
let projectId: string;
let otherProjectId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Every cut'));
  ({ projectId: otherProjectId } = await createCrewedProject(cast, 'Other film'));
});
afterAll(async () => { await destroyCast(cast); });

const addCut = (client: any, patch: Record<string, unknown>) => client.from('post_cuts')
  .insert({ project_id: projectId, title: 'Cut', url: 'https://example.com/cut', created_by: cast.sam.id, ...patch })
  .select('id, kind, parent_cut_id, deliverable_key').single();

describe('cut kinds and lineage', () => {
  it('an unnamed cut reads as rough; a named one keeps kind, parent and deliverable', async () => {
    const rough = await addCut(cast.sam.client, { title: 'Assembly' });
    expect(rough.error).toBeNull();
    expect(rough.data).toMatchObject({ kind: 'rough', parent_cut_id: null, deliverable_key: null });
    const trailer = await addCut(cast.sam.client, { title: 'Trailer v1', kind: 'trailer', parent_cut_id: rough.data!.id, deliverable_key: 'trailer' });
    expect(trailer.error).toBeNull();
    expect(trailer.data).toMatchObject({ kind: 'trailer', parent_cut_id: rough.data!.id, deliverable_key: 'trailer' });
    const crew = await cast.jordan.client.from('post_cuts').select('kind, deliverable_key').eq('id', trailer.data!.id);
    expect(crew.data?.[0]).toMatchObject({ kind: 'trailer', deliverable_key: 'trailer' });
    const seen = await cast.riley.client.from('post_cuts').select('id').eq('project_id', projectId);
    expect(seen.data ?? []).toEqual([]);
  });

  it('refuses unknown kinds, unknown deliverables, self-parenting and cross-project parents', async () => {
    expect((await addCut(cast.sam.client, { kind: 'assembly' })).error).not.toBeNull();
    expect((await addCut(cast.sam.client, { deliverable_key: 'poster' })).error).not.toBeNull();
    const mine = await addCut(cast.sam.client, { title: 'Mine' });
    const self = await cast.sam.client.from('post_cuts').update({ parent_cut_id: mine.data!.id }).eq('id', mine.data!.id);
    expect(self.error).not.toBeNull();
    const foreign = await cast.sam.client.from('post_cuts')
      .insert({ project_id: otherProjectId, title: 'Foreign', url: 'https://example.com/f', created_by: cast.sam.id }).select('id').single();
    const cross = await cast.sam.client.from('post_cuts').update({ parent_cut_id: foreign.data!.id }).eq('id', mine.data!.id);
    expect(cross.error).not.toBeNull();
  });

  it('deleting a parent orphans the child lineage, not the child; a locked cut cannot be renamed', async () => {
    const parent = await addCut(cast.sam.client, { title: 'Parent' });
    const child = await addCut(cast.sam.client, { title: 'Child', kind: 'fine', parent_cut_id: parent.data!.id });
    await cast.sam.client.from('post_cuts').delete().eq('id', parent.data!.id);
    const after = await cast.sam.client.from('post_cuts').select('parent_cut_id').eq('id', child.data!.id).single();
    expect(after.data?.parent_cut_id).toBeNull();
    await cast.sam.client.from('post_cuts').update({ locked_at: new Date().toISOString() }).eq('id', child.data!.id);
    const rename = await cast.sam.client.from('post_cuts').update({ kind: 'locked' }).eq('id', child.data!.id).select('kind');
    const still = await cast.sam.client.from('post_cuts').select('kind').eq('id', child.data!.id).single();
    expect(rename.error !== null || still.data?.kind === 'fine').toBe(true);
    expect(still.data?.kind).toBe('fine');
  });
});
