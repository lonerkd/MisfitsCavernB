import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// The creative core's packs (migration 20261219150000): Music, Book and Design are formats with their own stages, script format,
// questions and crafts. A Music project writes lyrics; its tracks are the owner's and the crew's to keep and an outsider's to see none of.
let cast: Cast;
let projectId: string;
const projects: string[] = [];

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'A record'));
  projects.push(projectId);
  const set = await cast.sam.client.from('projects').update({ project_type: 'Music' }).eq('id', projectId);
  if (set.error) throw set.error;
});
afterAll(async () => {
  if (projects.length) await adminClient().from('projects').delete().in('id', projects);
  await destroyCast(cast);
});

const PACKS = [
  { name: 'Music', script: 'lyrics', delivery: 'Release', layers: ['core'] },
  { name: 'Book', script: 'prose', delivery: 'Publish', layers: ['core', 'story'] },
  { name: 'Design', script: 'treatment', delivery: 'Handoff', layers: ['core'] },
];

describe('the creative core packs', () => {
  it.each(PACKS)('$name is a format anyone can read, with its own stages, script format and Studio layers', async ({ name, script, delivery, layers }) => {
    // `layers` is the pack-shaped core's column (20261219120000); the row is read whole and typed here, so this compiles either side of it.
    type Row = { script_format: string; phase_labels: unknown; skip_milestones: string[]; layers: string[] };
    const { data, error } = (await anonClient().from('project_formats').select('*').eq('name', name).single()) as unknown as { data: Row | null; error: unknown };
    expect(error).toBeNull();
    expect(data!.script_format).toBe(script);
    expect(data!.layers).toEqual(layers);
    expect((data!.phase_labels as Record<string, { label: string }>).delivery.label).toBe(delivery);
    // The film shoot is not on its path.
    expect(data!.skip_milestones).toEqual(expect.arrayContaining(['call-sheet', 'wrap-all', 'shots']));
  });

  it('Other stays the last format', async () => {
    const { data } = await anonClient().from('project_formats').select('name').order('position');
    expect(data?.at(-1)?.name).toBe('Other');
  });

  it('the owner writes lyrics in a Music project; the crew reads them; an outsider sees nothing', async () => {
    const s = await cast.sam.client.from('scripts').insert({ title: 'Lyrics', content: '[Verse 1]\nSome words', created_by: cast.sam.id, last_edited_by: cast.sam.id, project_id: projectId, format: 'lyrics' }).select('id, format').single();
    expect(s.error).toBeNull();
    expect(s.data!.format).toBe('lyrics');
    expect((await cast.jordan.client.from('scripts').select('id').eq('id', s.data!.id)).data).toHaveLength(1);
    expect((await cast.riley.client.from('scripts').select('id').eq('id', s.data!.id)).data ?? []).toEqual([]);
  });

  it('a track is kept by the owner and the crew, and not seen or added by an outsider', async () => {
    const t = await cast.sam.client.from('project_items').insert({ project_id: projectId, kind: 'track', label: 'Opening song', fields: { status: 'Demoed', number: 1 } }).select('id').single();
    expect(t.error).toBeNull();
    const crew = await cast.jordan.client.from('project_items').update({ fields: { status: 'Recorded', number: 1 } }).eq('id', t.data!.id).select('id');
    expect(crew.data).toHaveLength(1);
    expect((await cast.riley.client.from('project_items').select('id').eq('project_id', projectId)).data ?? []).toEqual([]);
    const forged = await cast.riley.client.from('project_items').insert({ project_id: projectId, kind: 'track', label: 'Not theirs' });
    expect(forged.error).not.toBeNull();
  });

  it('each pack has its own questions, and the film shoot questions are not asked of it', async () => {
    const { data } = await anonClient().from('brief_questions').select('key, ask_when').in('key', ['release_type', 'book_form', 'book_path', 'design_type', 'frame_rate', 'capture']);
    const by = Object.fromEntries((data ?? []).map((q) => [q.key, q.ask_when as { formats?: string[]; not_formats?: string[] }]));
    expect(by.release_type?.formats).toEqual(['Music']);
    expect(by.book_form?.formats).toEqual(['Book']);
    expect(by.book_path?.formats).toEqual(['Book']);
    expect(by.design_type?.formats).toEqual(['Design']);
    for (const k of ['frame_rate', 'capture']) expect(by[k]?.not_formats).toEqual(expect.arrayContaining(['Podcast', 'Music', 'Book', 'Design']));
  });

  it('the new crafts are in the list, each department one group in list order', async () => {
    const { data } = await anonClient().from('crafts').select('name, department, position').order('position');
    const names = (data ?? []).map((c) => c.name);
    for (const n of ['Songwriter', 'Mastering engineer', 'Author', 'Copy editor', 'Graphic designer', 'Comic artist', 'Game designer', 'Host']) expect(names).toContain(n);
    const seen: string[] = [];
    for (const c of data ?? []) {
      if (seen.at(-1) === c.department) continue;
      expect(seen, `${c.department} appears in two places`).not.toContain(c.department);
      seen.push(c.department);
    }
    expect(seen.at(-1)).toBe('Outside');
  });
});
