import { describe, expect, it } from 'vitest';
import { BETA_FORMATS, PACK_FORMATS, isBetaFormat, kindsFor, packKinds, packOf, toCustomKinds } from './kinds';
import { EMPTY_SIGNALS, MILESTONES, computeProgress, inPack, tallyItems, toItemTally, toSignals, type ProjectSignals } from './progress';
import { MILESTONE_RULES } from './rules/milestones';
import { checkCondition } from './rules/check';
import { describeCondition } from './rules/describe';
import { evaluate, factsOf, progressOf } from './rules/condition';
import { FINISH_PATHS, finishSteps, pathFor, STAGE_KEYS } from './finish';
import { checkDeliverable, hasSpec } from './deliverable-specs';
import { TOOLKITS } from '@/lib/roles/toolkit';
import { parseScript } from '@/lib/scriptos/parser';
import { readingFormat } from '@/lib/scriptos/reading-format';
import { exportChoicesFor } from '@/lib/scriptos/export';

// The creative core's packs (BACKLOG 3.80, workstream C): Music, Book, Design, and the kinds YouTube and Blog / Newsletter gain.
const NEW = ['music', 'book', 'design', 'youtube', 'blog'] as const;
const at = (format: string, more: Partial<ProjectSignals> = {}): ProjectSignals => ({ ...EMPTY_SIGNALS, project_type: format, ...more });
const ids = (s: ProjectSignals) => computeProgress(s).phases.flatMap((p) => p.milestones.map((m) => m.id));

describe('the packs by name', () => {
  it('each new pack is named by its format, and has kinds of its own besides ideas', () => {
    for (const id of NEW) {
      expect(packOf(PACK_FORMATS[id])).toBe(id);
      const kinds = packKinds(PACK_FORMATS[id]).map((k) => k.kind);
      expect(kinds.length, id).toBeGreaterThan(2);
      expect(kinds.slice(-2)).toEqual(['idea', 'meeting']);
    }
    expect(packKinds('Music').map((k) => k.kind)).toEqual(['track', 'session', 'collaborator', 'release', 'idea', 'meeting']);
    expect(packKinds('Book').map((k) => k.kind)).toEqual(['chapter', 'comic_page', 'reader', 'submission', 'idea', 'meeting']);
    expect(packKinds('Design').map((k) => k.kind)).toEqual(['concept', 'round', 'asset', 'idea', 'meeting']);
  });

  it('every pack kind survives being stored and read back (the same rules as an owner’s own kinds)', () => {
    for (const id of NEW) {
      const kinds = packKinds(PACK_FORMATS[id]).filter((k) => k.kind !== 'idea' && k.kind !== 'meeting');
      expect(toCustomKinds(JSON.parse(JSON.stringify(kinds))), id).toEqual(kinds);
    }
  });

  it('a feature with a companion Music pack keeps tracks too', () => {
    expect(kindsFor('Feature', [], ['Music']).map((k) => k.kind)).toContain('track');
  });

  it('the new packs are labelled beta, film is not', () => {
    for (const id of NEW) expect(isBetaFormat(PACK_FORMATS[id])).toBe(true);
    expect(isBetaFormat(' music ')).toBe(true);
    expect(isBetaFormat('Feature')).toBe(false);
    expect(BETA_FORMATS.has('Podcast')).toBe(false);
  });
});

describe('the packs’ own milestones', () => {
  const packRules = MILESTONE_RULES.filter((r) => r.formats);

  it('belong to their pack only: a feature sees none of them, a music project sees its own', () => {
    expect(ids(at('Feature')).some((id) => packRules.some((r) => r.id === id))).toBe(false);
    const music = ids(at('Music'));
    expect(music).toEqual(expect.arrayContaining(['music-tracks', 'music-mastered', 'music-out']));
    expect(music).not.toContain('book-drafted');
    expect(ids(at('Feature', { packs: ['Music'] }))).toContain('music-mixed');
    expect(inPack({ formats: ['Music'] }, { project_type: 'music', packs: [] })).toBe(true);
  });

  it('name who does them, every one a craft with a suite, and read only real facts', () => {
    for (const r of packRules) {
      for (const c of r.crafts) expect(TOOLKITS[c], `${c} (${r.id})`).toBeTruthy();
      expect(factsOf(r.done, r.progress).length, r.id).toBeGreaterThan(0);
      expect(checkCondition(r.done).ok, r.id).toBe(true);
      if (r.applies) expect(checkCondition(r.applies).ok, r.id).toBe(true);
    }
  });

  it('every track mastered is read from the tracks themselves, with a count of how many', () => {
    const m = MILESTONES.find((x) => x.id === 'music-mastered')!;
    const s = at('Music', { item_tally: tallyItems([
      { kind: 'track', fields: { status: 'Mastered' } }, { kind: 'track', fields: { status: 'Mixed' } }, { kind: 'idea', fields: {} },
    ]) });
    expect(m.done(s)).toBe(false);
    expect(m.progress!(s)).toEqual({ value: 1, of: 2 });
    expect(m.done({ ...s, item_tally: { track: { Mastered: 2 } } })).toBe(true);
    // No tracks at all is not "every track mastered".
    expect(m.done(at('Music'))).toBe(false);
  });

  it('a sponsor read is owed only by a video with a sponsor', () => {
    const p = computeProgress(at('YouTube', { status: 'delivery' }));
    expect(p.phases.flatMap((x) => x.milestones).find((m) => m.id === 'youtube-sponsors')?.notFor).toBe(true);
    const owed = computeProgress(at('YouTube', { status: 'delivery', item_tally: { sponsor: { Agreed: 1 } } }));
    expect(owed.phases.flatMap((x) => x.milestones).find((m) => m.id === 'youtube-sponsors')).toMatchObject({ done: false });
  });

  it('a book headed to self-publishing is not asked to query an agent', () => {
    const q = MILESTONES.find((x) => x.id === 'book-query')!;
    expect(q.applies!(at('Book', { answers: { book_path: 'self' } }))).toBe(false);
    expect(q.applies!(at('Book', { answers: { book_path: 'traditional' } }))).toBe(true);
    expect(q.applies!(at('Book'))).toBe(true);
  });
});

describe('the item conditions', () => {
  const s = at('Music', { item_tally: { track: { Demoed: 2, Recorded: 1 }, collaborator: { Signed: 1 } } });
  it('count items, optionally by status, and require every item for items_all', () => {
    expect(evaluate({ op: 'items', kind: 'track', min: 3 }, s)).toBe(true);
    expect(evaluate({ op: 'items', kind: 'track', statuses: ['Recorded'], min: 2 }, s)).toBe(false);
    expect(evaluate({ op: 'items_all', kind: 'collaborator', statuses: ['Signed'] }, s)).toBe(true);
    expect(evaluate({ op: 'items_all', kind: 'track', statuses: ['Recorded'] }, s)).toBe(false);
    expect(progressOf({ value: { items: 'track', statuses: ['Demoed'] }, of: { items: 'track' } }, s)).toEqual({ value: 2, of: 3 });
  });
  it('are checked like any rule an admin writes, and read in words', () => {
    expect(checkCondition({ op: 'items', kind: 'track', min: 0 }).ok).toBe(false);
    expect(checkCondition({ op: 'items', kind: 'Track!', min: 1 }).ok).toBe(false);
    expect(checkCondition({ op: 'items_all', kind: 'track' }).ok).toBe(false);
    expect(checkCondition({ op: 'items', kind: 'track', min: 1, extra: 1 }).ok).toBe(false);
    expect(checkCondition({ op: 'items', kind: 'track', statuses: ['Mixed'], min: 2 })).toEqual({ ok: true, value: { op: 'items', kind: 'track', statuses: ['Mixed'], min: 2 } });
    expect(describeCondition({ op: 'items_all', kind: 'track', statuses: ['Mastered'] })).toBe('every track item is marked Mastered');
  });
  it('the tally is read defensively from anything stored', () => {
    expect(toItemTally({ track: { Mixed: 2, Bad: -1, Half: 1.5 }, nope: 3, list: [] })).toEqual({ track: { Mixed: 2 } });
    expect(toItemTally(null)).toEqual({});
    expect(toSignals({ item_tally: { track: { Mixed: 1 } } })!.item_tally).toEqual({ track: { Mixed: 1 } });
    expect(tallyItems([{ kind: 'chapter', fields: null }, { kind: 'chapter', fields: { status: 'Final' } }])).toEqual({ chapter: { '': 1, Final: 1 } });
  });
});

describe('the packs’ finishing paths and file checks', () => {
  it('take no film stage (no locked picture cut), only deliverables in their own words, done by real crafts', () => {
    for (const name of ['Music', 'Book', 'Design']) {
      const path = pathFor(name);
      expect(path.length, name).toBeGreaterThan(2);
      for (const st of path) {
        expect((STAGE_KEYS as readonly string[]).includes(st.key), `${name}: ${st.key}`).toBe(false);
        for (const r of st.roles) expect(TOOLKITS[r], `${name}: ${r}`).toBeTruthy();
        expect(hasSpec(st.key as never, name) || ['show-notes', 'press-kit'].includes(st.key), `${name}: ${st.key} has a check`).toBe(true);
      }
      expect(Object.prototype.hasOwnProperty.call(FINISH_PATHS, name)).toBe(true);
    }
    expect(pathFor('Music')[0]).toMatchObject({ key: 'episode-file', label: 'Streaming master', roles: ['Mastering engineer'] });
  });

  it('a step on a project shows the pack’s hint and who does it', () => {
    const [step] = finishSteps({ project_type: 'Book', finish: [{ id: 'a', key: 'transcript', kind: 'deliverable', status: 'open', assigned_to: null, blockers: ['asset'] }] as never });
    expect(step.label).toBe('E-book (EPUB)');
    expect(step.hint).toMatch(/e-book/);
    expect(step.roles).toEqual(['Book designer']);
  });

  it('a streaming master is lossless audio and a cover a 3000-pixel square', () => {
    expect(checkDeliverable('episode-file', { kind: 'audio', title: 'single.wav', duration_seconds: 200 }, 'Music').problems).toEqual([]);
    expect(checkDeliverable('episode-file', { kind: 'audio', title: 'single.mp3', duration_seconds: 200 }, 'Music').problems.join(' ')).toMatch(/lossless/);
    expect(checkDeliverable('episode-file', { kind: 'audio', title: 'ep.mp3', duration_seconds: 200 }).problems).toEqual([]); // a podcast's episode may be an MP3
    expect(checkDeliverable('cover-art', { kind: 'image', width: 3000, height: 3000 }, 'Music').problems).toEqual([]);
    expect(checkDeliverable('cover-art', { kind: 'image', width: 3000, height: 2000 }, 'Music').problems.join(' ')).toMatch(/Not square/);
    expect(hasSpec('cover-art')).toBe(false);
  });

  it('a book’s interior is a PDF, its e-book an EPUB, its cover tall', () => {
    expect(checkDeliverable('picture-master', { kind: 'document', title: 'interior.pdf' }, 'Book').problems).toEqual([]);
    expect(checkDeliverable('picture-master', { kind: 'document', title: 'interior.docx' }, 'Book').problems[0]).toMatch(/Not a PDF/);
    expect(checkDeliverable('transcript', { kind: 'document', title: 'book.epub' }, 'Book').problems).toEqual([]);
    expect(checkDeliverable('key-art', { kind: 'image', width: 1600, height: 2560 }, 'Book').problems).toEqual([]);
    expect(checkDeliverable('key-art', { kind: 'image', width: 2560, height: 1600 }, 'Book').problems.join(' ')).toMatch(/Not vertical/);
  });
});

describe('the lyrics reader', () => {
  const song = ['[Verse 1]', 'I left the light on', 'C  G/B  Am7', '(x2)', '', 'Chorus:', 'Am I the one', '[ad lib]', '# Bridge', 'Down and down'].join('\n');
  it('makes each part of the song a section, keeps chords and directions as notes, and every other line sung', () => {
    expect(readingFormat('lyrics')).toBe('lyrics');
    const lines = parseScript(song, 'lyrics').lines.filter((l) => l.text.trim());
    expect(lines.map((l) => l.type)).toEqual(['slug', 'lyric', 'parenthetical', 'parenthetical', 'slug', 'lyric', 'parenthetical', 'slug', 'lyric']);
    expect(lines[0].meta?.heading).toBe('Verse 1');
    expect(lines[4].meta?.heading).toBe('Chorus');
  });
  it('exports as a lyric sheet, not Fountain', () => {
    expect(exportChoicesFor('lyrics')).toEqual(['pdf', 'txt']);
  });
});
