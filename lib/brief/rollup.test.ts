import { describe, it, expect } from 'vitest';
import { briefRollup, nextMissing, answerWords, ASK_TARGETS } from './rollup';
import { questionOwner, type BriefQuestion } from './core';
import { PHASES } from '@/lib/os/phases';

const q = (o: Partial<BriefQuestion> & Pick<BriefQuestion, 'key' | 'phase' | 'kind'>): BriefQuestion => ({
  label: o.key, hint: '', options: [], unit: null, min_value: null, max_value: null, ask_when: {}, position: 0, ...o,
});
const ORDER = PHASES.map((p) => p.id);

const QS: BriefQuestion[] = [
  q({ key: 'genre', phase: 'development', kind: 'many', options: [{ id: 'drama', label: 'Drama' }, { id: 'horror', label: 'Horror' }] }),
  q({ key: 'style', phase: 'pre-production', kind: 'one', options: [{ id: 'a', label: 'A', implies: { breakdown: ['sfx'] } }] }),
  q({ key: 'music', phase: 'post-production', kind: 'one', options: [{ id: 'score', label: 'Score' }] }),
  q({ key: 'platforms', phase: 'delivery', kind: 'many', options: [{ id: 'yt', label: 'YouTube' }] }),
  q({ key: 'target_runtime', phase: 'development', kind: 'number', unit: 'min', min_value: 1, max_value: 300 }),
  q({ key: 'voice', phase: 'pre-production', kind: 'one', options: [{ id: 'prelay', label: 'P', implies: { crafts: ['Voice actor'] } }] }),
];

describe('who owns a question', () => {
  it('is where its answer is felt, else where its phase is worked', () => {
    const own = (k: string) => questionOwner(QS.find((x) => x.key === k)!);
    expect(own('style')).toBe('breakdown');
    expect(own('genre')).toBe('story');
    expect(own('music')).toBe('post');
    expect(own('platforms')).toBe('share');
    expect(own('voice')).toBe('cast');
  });
  it('every tool a question can be asked in opens somewhere', () => {
    for (const t of Object.values(ASK_TARGETS)) expect(t.label && t.place).toBeTruthy();
  });
});

describe('the brief rollup', () => {
  it('words answers as their options and numbers with their unit', () => {
    expect(answerWords(QS[0], ['drama', 'horror'])).toBe('Drama, Horror');
    expect(answerWords(QS[4], 40)).toBe('40 min');
    expect(answerWords(QS[0], undefined)).toBeNull();
  });
  it('says known and missing, and names the tool of each missing one', () => {
    const rows = briefRollup(QS, { genre: ['drama'] }, 'Feature');
    expect(rows.find((r) => r.key === 'genre')!.known).toBe('Drama');
    const music = rows.find((r) => r.key === 'music')!;
    expect(music.known).toBeNull();
    expect(music.tool.label).toBe('Post');
  });
  it('the next missing starts from the phase the project is in', () => {
    const rows = briefRollup(QS, {}, 'Feature');
    expect(nextMissing(rows, 'post-production', ORDER)!.key).toBe('music');
    expect(nextMissing(rows, 'development', ORDER)!.key).toBe('genre');
  });
  it('falls back to an earlier gap, and to null when everything is answered', () => {
    const rows = briefRollup(QS, { genre: ['drama'], target_runtime: 5, style: 'a', voice: 'prelay', music: 'score' }, 'Feature');
    expect(nextMissing(rows, 'post-production', ORDER)!.key).toBe('platforms');
    const done = briefRollup(QS, { genre: ['drama'], target_runtime: 5, style: 'a', voice: 'prelay', music: 'score', platforms: ['yt'] }, 'Feature');
    expect(nextMissing(done, 'development', ORDER)).toBeNull();
  });
});
