import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// The frame-rate question (migration 20261212100000): in the public catalogue, answered by the owner,
// read by the crew, and neither read nor written by an outsider. The master check reads it.
let cast: Cast;
let projectId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'FrameRate'));
});
afterAll(async () => { await destroyCast(cast); });

describe('the frame_rate question', () => {
  it('is in the catalogue, in pre-production, with the standard rates', async () => {
    const { data, error } = await anonClient().from('brief_questions').select('key, phase, kind, options').eq('key', 'frame_rate').single();
    expect(error).toBeNull();
    expect(data!.phase).toBe('pre-production');
    expect(data!.kind).toBe('one');
    const ids = (data!.options as unknown as Array<{ id: string }>).map((o) => o.id);
    expect(ids).toEqual(['23_976', '24', '25', '29_97', '30', '48', '50', '59_94', '60']);
  });

  it('the owner answers it, crew read it, an outsider does neither', async () => {
    const up = await cast.sam.client.from('project_brief')
      .upsert({ project_id: projectId, question: 'frame_rate', value: '23_976' }, { onConflict: 'project_id,question' }).select('question');
    expect(up.error).toBeNull();
    const crew = await cast.jordan.client.from('project_brief').select('value').eq('project_id', projectId).eq('question', 'frame_rate');
    expect(crew.data?.[0]?.value).toBe('23_976');
    const seen = await cast.riley.client.from('project_brief').select('value').eq('project_id', projectId).eq('question', 'frame_rate');
    expect(seen.data ?? []).toEqual([]);
    const wrote = await cast.riley.client.from('project_brief')
      .upsert({ project_id: projectId, question: 'frame_rate', value: '25' }, { onConflict: 'project_id,question' }).select('question');
    expect(wrote.data ?? []).toEqual([]);
  });

  it('refuses an answer that is not one of its options', async () => {
    const bad = await cast.sam.client.from('project_brief')
      .upsert({ project_id: projectId, question: 'frame_rate', value: '26' }, { onConflict: 'project_id,question' }).select('question');
    expect(bad.error).not.toBeNull();
  });
});
