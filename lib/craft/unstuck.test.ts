import { describe, it, expect } from 'vitest';
import { unstuck, referencesFor, pointOf, seedOf, type UnstuckInput } from './unstuck';
import { getStructure } from '@/lib/story/structures';
import { BEAT_ASKS } from '@/lib/story/asks';

const e = (id: string, kind: string, label = id) => ({ id, kind, label });
const entities = [
  e('s1', 'scene', 'The vote'), e('s2', 'scene', 'The storm'), e('s3', 'scene', 'The boat'),
  e('c1', 'character', 'Ada'), e('m1', 'media', 'Storm reference'), e('m2', 'media', 'Lighthouse photo'), e('d1', 'document', 'Treatment'),
  e('t1', 'track', 'Salt'), e('t2', 'track', 'Harbour'),
];
const links = [
  { from_entity: 's2', to_entity: 'c1' },
  { from_entity: 'c1', to_entity: 'm2' },
];
const base: UnstuckInput = { form: 'film', entity: entities[1], entities, links };

describe('unstuck', () => {
  it('gives the same help for the same thing, every time', () => {
    expect(unstuck(base)).toEqual(unstuck(base));
    expect(seedOf('s2')).toBe(seedOf('s2'));
  });

  it('every part is present, and "Another" changes the constraint and the references', () => {
    const a = unstuck(base);
    expect(a.constraint.length).toBeGreaterThan(10);
    expect(a.question.text.endsWith('?')).toBe(true);
    const seen = new Set([0, 1, 2, 3, 4, 5].map((attempt) => unstuck({ ...base, attempt }).constraint));
    expect(seen.size).toBeGreaterThan(1);
  });

  it('references: one linked, one from the Library through what it touches, one of its own kind; never itself', () => {
    const refs = referencesFor(base, 0);
    expect(refs).toHaveLength(3);
    expect(refs.map((r) => r.id)).not.toContain('s2');
    expect(refs[0]).toMatchObject({ id: 'c1', why: 'Linked to it' });
    expect(refs[1]).toMatchObject({ id: 'm2', why: 'In the Library, linked to something it touches' });
    expect(refs[2].kind).toBe('scene');
    expect(new Set(refs.map((r) => r.id)).size).toBe(3);
  });

  it('references fill from what there is when a source is empty', () => {
    const refs = referencesFor({ ...base, entity: entities[7], links: [] }, 0);
    expect(refs.map((r) => r.why)).toEqual(expect.arrayContaining(['In the Library', 'Another of its kind in this project']));
    expect(refs.length).toBeLessThanOrEqual(3);
    expect(referencesFor({ ...base, entity: e('x', 'idea'), entities: [e('x', 'idea')], links: [] })).toEqual([]);
  });

  it('a scene is asked the question of the beat it sits near', () => {
    const structure = getStructure('three-act')!;
    const help = unstuck({ ...base, position: 0.5, structure });
    expect(help.question.text).toBe(BEAT_ASKS['three-act'].Midpoint);
    expect(help.question.from).toMatch(/Midpoint/);
  });

  it('a scene with no structure, or a structure with no beats, gets the form\'s question', () => {
    expect(unstuck({ ...base, position: 0.5, structure: getStructure('none') }).question.from).toMatch(/form/);
    expect(unstuck({ ...base, position: null, structure: getStructure('three-act') }).question.from).toMatch(/form/);
  });

  it('a thing is asked what its kind asks at the point its status says it is', () => {
    const track = { ...base, form: 'music' as const, entity: entities[7] };
    expect(unstuck({ ...track, status: 'Idea' }).question.text).toMatch(/built around/);
    expect(unstuck({ ...track, status: 'Mastered' }).question.text).toMatch(/loudness/);
    expect(unstuck({ ...track, status: 'Mastered' }).question.from).toMatch(/Mastered/);
    expect(unstuck({ ...track, status: 'Arranging' }).question.text).toMatch(/hook/);
  });

  it('a kind it does not know falls back to the form', () => {
    const help = unstuck({ ...base, form: 'design', entity: e('p1', 'poster') });
    expect(help.question.text).toMatch(/Who is it for/);
  });

  it('pointOf reads a status word', () => {
    expect(pointOf(null)).toBe('start');
    expect(pointOf('Loose')).toBe('start');
    expect(pointOf('Blockout')).toBe('middle');
    expect(pointOf('Published')).toBe('finish');
  });

  it('suggests a step the Path says is ready instead, and nothing when there is none', () => {
    const steps = [{ id: 'logline', label: 'Write the logline', hint: 'One sentence.', href: '/projects/p#logline' }, { id: 'cast', label: 'Cast the lead', hint: 'Two auditions.', href: '/studio?tab=production' }];
    expect(unstuck({ ...base, nextSteps: steps }).instead).toEqual(steps[0]);
    expect(unstuck({ ...base, nextSteps: steps, attempt: 1 }).instead).toEqual(steps[1]);
    expect(unstuck(base).instead).toBeNull();
  });

  it('works for every form', () => {
    for (const form of ['film', 'series', 'documentary', 'music', 'book', 'game', 'podcast', 'youtube', 'blog', 'design', 'advertising', 'other'] as const) {
      const help = unstuck({ ...base, form, entity: e('z', 'whatever') });
      expect(help.constraint).toBeTruthy();
      expect(help.question.text).toBeTruthy();
    }
  });
});
