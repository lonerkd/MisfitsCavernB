import { describe, it, expect } from 'vitest';
import {
  implications, resolveQuestion, resolveQuestions, visibleQuestions,
  type BriefQuestion, type FormatQuestionOverrides,
} from './core';

import { FORMAT_OVERRIDES } from './formats';
// Fixture questions carry the core catalogue's real wording (the seed in
// supabase/migrations/20260928020000_project_brief.sql) for the questions
// the shipped format modules touch, so the pins below test the modules
// against what projects are actually asked today.
const q = (o: Partial<BriefQuestion> & Pick<BriefQuestion, 'key' | 'phase' | 'kind'>): BriefQuestion => ({
  label: o.key, hint: '', options: [], unit: null, min_value: null, max_value: null, ask_when: {}, position: 0, ...o,
});

const QUESTIONS: BriefQuestion[] = [
  q({ key: 'genre', phase: 'development', kind: 'many', position: 0, ask_when: { not_formats: ['Podcast'] }, options: [
    { id: 'drama', label: 'Drama' },
    { id: 'horror', label: 'Horror', implies: { crafts: ['SFX makeup artist'] } },
  ] }),
  q({ key: 'target_runtime', phase: 'development', kind: 'number', unit: 'minutes', min_value: 1, max_value: 600, position: 2,
    label: 'Target length', hint: 'What length you’re aiming for. The editor measures the script against it.' }),
  q({ key: 'budget_tier', phase: 'pre-production', kind: 'one', position: 10,
    label: 'Budget level', hint: 'Sets the pace the schedule expects — how many pages a day you can shoot.', options: [
      { id: 'micro', label: 'Micro-budget', implies: { pages_per_day: 5 } },
      { id: 'indie', label: 'Independent', implies: { pages_per_day: 3 } },
    ] }),
  q({ key: 'shoot_days', phase: 'pre-production', kind: 'number', unit: 'days', min_value: 1, max_value: 300, position: 11,
    label: 'Planned shooting days', hint: 'Compared with what the script needs at your pace.' }),
  q({ key: 'style', phase: 'pre-production', kind: 'many', position: 12, label: 'Camera style', hint: 'Pick all that fit.', options: [
    { id: 'handheld', label: 'Handheld' },
    { id: 'drone', label: 'Drone', implies: { crafts: ['Drone operator'] } },
  ] }),
  q({ key: 'needs', phase: 'pre-production', kind: 'many', position: 15,
    label: 'Anything special on set?', hint: 'Each one needs planning — and usually someone who does it for a living.', options: [
      { id: 'stunts', label: 'Stunts or fights', implies: { crafts: ['Stunt performer'] } },
      { id: 'night', label: 'Night exteriors', implies: { crafts: ['Gaffer'], breakdown: ['equipment'] } },
      { id: 'vfx', label: 'Visual effects', implies: { crafts: ['VFX artist'] } },
    ] }),
  q({ key: 'dailies', phase: 'production', kind: 'one', position: 20, label: 'Reviewing dailies', hint: 'How the team looks at what was shot.', options: [
    { id: 'daily', label: 'Every day', implies: { channels: ['dailies'] } },
    { id: 'later', label: 'Not until the edit' },
  ] }),
  q({ key: 'music', phase: 'post-production', kind: 'one', position: 30, label: 'Music', options: [
    { id: 'score', label: 'Original score', implies: { crafts: ['Composer'] } },
    { id: 'licensed', label: 'Licensed tracks', implies: { crafts: ['Music supervisor'] } },
    { id: 'library', label: 'Library music' },
    { id: 'mix', label: 'A mix of these', implies: { crafts: ['Composer', 'Music supervisor'] } },
    { id: 'none', label: 'No music' },
  ] }),
  q({ key: 'finishing', phase: 'post-production', kind: 'many', position: 33,
    label: 'Finishing', hint: 'Pick what the film gets before it’s done.', options: [
      { id: 'grade', label: 'Colour grade', implies: { crafts: ['Colorist'] } },
    ] }),
];

const byKey = (qs: BriefQuestion[], key: string) => qs.find((x) => x.key === key)!;

describe('resolving a question against the core', () => {
  it('is the core question itself when there is no format, or no module for it', () => {
    const target = byKey(QUESTIONS, 'target_runtime');
    expect(resolveQuestion(target, null)).toBe(target);
    expect(resolveQuestion(target, 'Feature')).toBe(target);
    expect(resolveQuestions(QUESTIONS, null)).toBe(QUESTIONS);
    expect(resolveQuestions(QUESTIONS, 'Feature')).toBe(QUESTIONS);
  });

  it('an override wins where it speaks, and inherits the core where it doesn’t', () => {
    const overrides: FormatQuestionOverrides = { Game: { target_runtime: { hint: 'How long a playthrough runs.' } } };
    const r = resolveQuestion(byKey(QUESTIONS, 'target_runtime'), 'Game', overrides);
    expect(r.hint).toBe('How long a playthrough runs.');
    expect(r.label).toBe('Target length');
    expect(r.kind).toBe('number');
    expect(r.unit).toBe('minutes');
    expect(r.min_value).toBe(1);
    expect(r.max_value).toBe(600);
    expect(r.key).toBe('target_runtime');
  });

  it('rewords one option and leaves its neighbours — and every id — alone', () => {
    const overrides: FormatQuestionOverrides = {
      Game: { needs: { options: { night: { label: 'Night levels', implies: { crafts: ['Lighting artist'] } } } } },
    };
    const r = resolveQuestion(byKey(QUESTIONS, 'needs'), 'Game', overrides);
    expect(r.options.map((o) => o.id)).toEqual(['stunts', 'night', 'vfx']);
    const night = r.options.find((o) => o.id === 'night')!;
    expect(night.label).toBe('Night levels');
    expect(night.implies).toEqual({ crafts: ['Lighting artist'] });
    expect(r.options.find((o) => o.id === 'stunts')).toEqual(byKey(QUESTIONS, 'needs').options[0]);
  });

  it('an override can change what an option implies', () => {
    const overrides: FormatQuestionOverrides = {
      Game: { needs: { options: { night: { implies: { crafts: ['Lighting artist'] } } } } },
    };
    const resolved = resolveQuestions(QUESTIONS, 'Game', overrides);
    expect(byKey(resolved, 'needs').options.find((o) => o.id === 'night')?.implies).toEqual({ crafts: ['Lighting artist'] });
    // And through the engine: the shipped modules resolve inside
    // visibleQuestions, which is what implications reads.
    expect(implications(QUESTIONS, { needs: ['night'] }, 'Feature').crafts).toEqual(['Gaffer']);
  });

  it('hiding a question drops it for that format only, and resolution is idempotent', () => {
    const overrides: FormatQuestionOverrides = { Game: { style: { hidden: true } } };
    const once = resolveQuestions(QUESTIONS, 'Game', overrides);
    expect(once.map((x) => x.key)).not.toContain('style');
    expect(resolveQuestions(QUESTIONS, 'Feature', overrides).map((x) => x.key)).toContain('style');
    expect(resolveQuestions(once, 'Game', overrides)).toEqual(once);
  });

  it('resolution never resurrects a question ask_when gates out', () => {
    const overrides: FormatQuestionOverrides = { Podcast: { genre: { label: 'Genre, but for audio' } } };
    expect(visibleQuestions(QUESTIONS, {}, 'Podcast').map((x) => x.key)).not.toContain('genre');
    expect(resolveQuestions(QUESTIONS, 'Podcast', overrides).find((x) => x.key === 'genre')?.label).toBe('Genre, but for audio');
  });
});

describe('the shipped format modules fix the named leaks', () => {
  it('a Video Game is not asked Camera style or Reviewing dailies, and is offered no Night exteriors', () => {
    const asked = visibleQuestions(QUESTIONS, {}, 'Video Game');
    expect(asked.map((x) => x.key)).not.toContain('style');
    expect(asked.map((x) => x.key)).not.toContain('dailies');
    const needs = byKey(asked, 'needs');
    expect(needs.label).toBe('Anything special to build?');
    expect(needs.options.map((o) => o.id)).toEqual(['stunts', 'vfx']);
  });

  it('a Blog / Newsletter is not asked Camera style or Reviewing dailies, and is offered no Night exteriors', () => {
    const asked = visibleQuestions(QUESTIONS, {}, 'Blog / Newsletter');
    expect(asked.map((x) => x.key)).not.toContain('style');
    expect(asked.map((x) => x.key)).not.toContain('dailies');
    const needs = byKey(asked, 'needs');
    expect(needs.label).toBe('Anything special involved?');
    expect(needs.options.map((o) => o.id)).not.toContain('night');
  });

  it('a format with no module is asked the core set, verbatim', () => {
    const asked = visibleQuestions(QUESTIONS, {}, 'Feature');
    expect(asked.map((x) => x.key)).toContain('style');
    expect(asked.map((x) => x.key)).toContain('dailies');
    expect(byKey(asked, 'needs').options.map((o) => o.id)).toContain('night');
    expect(byKey(asked, 'needs').label).toBe('Anything special on set?');
  });

  it('a stored Night exteriors answer stops implying a gaffer for a game, and still does for a film', () => {
    expect(implications(QUESTIONS, { needs: ['night'] }, 'Feature').crafts).toContain('Gaffer');
    const game = implications(QUESTIONS, { needs: ['night'] }, 'Video Game');
    expect(game.crafts).not.toContain('Gaffer');
    expect(game.breakdown).not.toContain('equipment');
    // The answer itself is untouched by resolution — only its reading is.
    expect(implications(QUESTIONS, { needs: ['stunts'] }, 'Video Game').crafts).toContain('Stunt performer');
  });

  it('Music Video’s questions speak music video, on the same keys and option ids', () => {
    const asked = visibleQuestions(QUESTIONS, {}, 'Music Video');
    expect(asked.map((x) => x.key)).toEqual(visibleQuestions(QUESTIONS, {}, 'Feature').map((x) => x.key));
    expect(byKey(asked, 'target_runtime').hint).toContain('track');
    expect(byKey(asked, 'target_runtime').hint).not.toContain('script');
    expect(byKey(asked, 'budget_tier').hint).not.toContain('pages');
    expect(byKey(asked, 'shoot_days').hint).toBe('How many days you’re giving the shoot.');
    const music = byKey(asked, 'music');
    expect(music.label).toBe('The track');
    expect(music.options.map((o) => o.id)).toEqual(['score', 'licensed', 'library', 'mix', 'none']);
    expect(music.options.map((o) => o.label)).toEqual(['An original track', 'A licensed track', 'A library track', 'A mix of tracks', 'No music']);
    expect(byKey(asked, 'finishing').hint).toContain('video');
    expect(byKey(asked, 'finishing').hint).not.toContain('film');
  });

  it('Music Video keeps the questions a shoot still needs, and its answers still imply', () => {
    const asked = visibleQuestions(QUESTIONS, {}, 'Music Video');
    expect(asked.map((x) => x.key)).toContain('style');
    expect(asked.map((x) => x.key)).toContain('dailies');
    expect(implications(QUESTIONS, { music: 'score' }, 'Music Video').crafts).toContain('Composer');
    expect(implications(QUESTIONS, { budget_tier: 'micro' }, 'Music Video').pagesPerDay).toBe(5);
  });

  it('the shipped modules only touch the formats they name', () => {
    expect(Object.keys(FORMAT_OVERRIDES).sort()).toEqual(['Animation', 'Anime', 'Blog / Newsletter', 'Music Video', 'Video Game']);
  });
});

// The owner's test case (redesign Slice 3 builds the Anime format itself):
// the override mechanism must already be able to ask the voice question in
// anime's own terms — prelay vs post-sync — without forking the key, so the
// same answer reads the same in the core vocabulary and in anime's.
describe('the anime vocabulary case (fixture module)', () => {
  const voice = q({ key: 'voice', phase: 'pre-production', kind: 'one', position: 16,
    label: 'Voice recording', hint: 'When voices are recorded against the picture.', options: [
      { id: 'prelay', label: 'Recorded first, picture follows', implies: { crafts: ['Voice actor'] } },
      { id: 'postsync', label: 'Recorded to the finished picture' },
    ] });
  const ANIME: FormatQuestionOverrides = {
    Anime: {
      voice: {
        label: 'Voice workflow',
        hint: 'Prelay (presco) records voices against the storyboard before a frame is animated; post-sync (afureko) dubs them to the finished cut.',
        options: {
          prelay: { label: 'Prelay (presco)' },
          postsync: { label: 'Post-sync (afureko)' },
        },
      },
    },
  };

  it('asks the voice question in anime’s own terms', () => {
    const r = resolveQuestion(voice, 'Anime', ANIME);
    expect(r.label).toBe('Voice workflow');
    expect(r.hint).toContain('storyboard');
    expect(r.options.map((o) => o.label)).toEqual(['Prelay (presco)', 'Post-sync (afureko)']);
  });

  it('keeps the same key and option ids, so one answer serves both vocabularies', () => {
    const r = resolveQuestion(voice, 'Anime', ANIME);
    expect(r.key).toBe('voice');
    expect(r.options.map((o) => o.id)).toEqual(['prelay', 'postsync']);
    const withVoice = [...QUESTIONS, voice];
    expect(implications(withVoice, { voice: 'prelay' }, 'Feature').crafts).toContain('Voice actor');
    const animeVisible = resolveQuestions(withVoice, 'Anime', ANIME);
    expect(byKey(animeVisible, 'voice').options.find((o) => o.id === 'prelay')?.implies).toEqual({ crafts: ['Voice actor'] });
  });

  it('leaves the core wording in place for every other format', () => {
    expect(resolveQuestion(voice, 'Animation', ANIME)).toBe(voice);
    expect(resolveQuestion(voice, null, ANIME)).toBe(voice);
  });
});


describe('the shipped Animation and Anime modules (Slice 3)', () => {
  const voice = q({ key: 'voice', phase: 'pre-production', kind: 'one', position: 16,
    label: 'Voice recording', hint: 'When voices are recorded against the picture.', options: [
      { id: 'prelay', label: 'Recorded first, picture follows', implies: { crafts: ['Voice actor'] } },
      { id: 'postsync', label: 'Recorded to the finished picture' },
      { id: 'mixed', label: 'Both, scene by scene' },
    ] });

  it('asks Anime’s voice question in anime’s words, with the core ids', () => {
    const r = resolveQuestion(voice, 'Anime', FORMAT_OVERRIDES);
    expect(r.label).toBe('Voice workflow');
    expect(r.options.map((o) => o.id)).toEqual(['prelay', 'postsync', 'mixed']);
    expect(r.options[0].label).toBe('Prelay (presco)');
    expect(r.options[0].implies).toEqual({ crafts: ['Voice actor'] });
  });

  it('keeps Animation’s own label and changes only the hint', () => {
    const r = resolveQuestion(voice, 'Animation', FORMAT_OVERRIDES);
    expect(r.label).toBe('Voice recording');
    expect(r.hint).toContain('animators');
  });

  it('leaves live action alone', () => {
    expect(resolveQuestion(voice, 'Feature', FORMAT_OVERRIDES)).toBe(voice);
  });
});
