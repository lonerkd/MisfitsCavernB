import { describe, expect, it } from 'vitest';
import {
  composeShape,
  FULL_SHAPE,
  PACK_TOOL_KEYS,
  packToolList,
  sectionHome,
  sectionLabel,
  sectionTools,
  shapeForProject,
  shapeShows,
  STUDIO_SECTION_IDS,
  milestonesHiddenBy,
  toPackShape,
  toolLayer,
  viewToolKey,
  visibleStudioSections,
  type PackShape,
} from '@/lib/os/studio-sections';
import { STUDIO_TAB_IDS } from '@/lib/os/studio-tabs';
import { PRODUCTION_VIEWS } from '@/lib/os/progress';
import { CREATIVE_STAGE_WORDS } from '@/lib/os/phases';
import { formatPhases, toProjectFormat } from '@/lib/formats/core';
import { checkFormat, parseToolWords, toolWordsText } from '@/lib/formats/check';

// Creative core B (plans/2026-12-19-creative-core.md): a pack shapes the Studio by layers, tools and words, and film renders
// exactly as it did before the shape existed.

const row = (patch: Record<string, unknown> = {}) => withShape(toProjectFormat({
  name: 'Feature', blurb: '', icon: 'film', script_format: 'screenplay', phase_labels: {}, skip_phases: [], skip_milestones: [], position: 0,
  layers: ['core', 'story', 'production'], tools: [], words: {},
  ...patch,
} as Parameters<typeof toProjectFormat>[0]));
/** A row read from a server with the columns always has a shape. */
const withShape = (f: ReturnType<typeof toProjectFormat>) => ({ ...f, shape: f.shape ?? FULL_SHAPE });

/** Every label and section the Studio shows for a shape: what a person reads. */
function studioAsShown(shape: PackShape | null) {
  return visibleStudioSections(STUDIO_TAB_IDS, { shape }).map((id) => ({
    id,
    label: sectionLabel(id, shape),
    home: sectionHome(id, shape),
    tools: sectionTools(id, { shape }).map((t) => `${t.key} ${t.label}${t.group ? ` (${t.group})` : ''}`),
  }));
}

describe('film renders exactly as today', () => {
  it('a Feature with the default shape shows every section, tool and word it showed before', () => {
    const feature = row();
    expect(studioAsShown(feature.shape)).toEqual(studioAsShown(null));
    expect(formatPhases(feature).map((p) => p.label)).toEqual(['Development', 'Pre-Production', 'Production', 'Post-Production', 'Delivery']);
  });

  it('pins every label and section (a change here is a change film people will see)', () => {
    expect(studioAsShown(row().shape)).toMatchSnapshot();
  });

  it('a server without the columns yet, or a format not on the list, reads as the whole Studio', () => {
    const old = toProjectFormat({ name: 'Feature', blurb: '', icon: 'film', script_format: 'screenplay', phase_labels: {}, skip_phases: [], skip_milestones: [], position: 0 });
    expect(old.shape).toBe(FULL_SHAPE);
    expect(shapeForProject([row({ name: 'Music', layers: ['core'] })], 'Opera')).toBe(FULL_SHAPE);
    expect(shapeForProject([], 'Feature')).toBe(FULL_SHAPE);
  });
});

describe('a pack that is not shot on a set', () => {
  const music = row({ name: 'Music', layers: ['core'], words: { sections: { post: 'Finish', release: 'Release' }, tools: { 'post:pipeline': 'Mix and master' } } });

  it('shows only its layers’ sections, in its words', () => {
    const shown = studioAsShown(music.shape);
    expect(shown.map((s) => s.id)).toEqual(['home', 'write', 'library', 'post', 'release', 'office']);
    // Any finished work can be reviewed with timed notes, so the cut review stays; the post tools that feed a film's edit go.
    expect(shown.find((s) => s.id === 'post')).toMatchObject({ label: 'Finish', tools: ['post:review Cut review', 'post:paper Paper edit', 'post:pipeline Mix and master'], home: { tab: 'post' } });
    // Write keeps only the drafts (script revisions are core), so it opens there, not on the story.
    expect(shown.find((s) => s.id === 'write')).toMatchObject({ tools: ['production:revisions Script revisions'], home: { tab: 'production', view: 'revisions' } });
    expect(shown.find((s) => s.id === 'office')!.tools.map((t) => t.split(' ')[0])).toEqual(['production:money', 'production:po', 'production:paperwork', 'production:comms', 'office:print']);
  });

  it('hides every set tool, and a book that takes the story layer keeps characters and scenes', () => {
    for (const v of PRODUCTION_VIEWS) {
      const key = viewToolKey(v);
      expect(shapeShows(music.shape, key)).toBe(toolLayer(key) === 'core');
    }
    const book = row({ name: 'Book', layers: ['core', 'story'] });
    expect(sectionTools('write', { shape: book.shape }).map((t) => t.key)).toEqual(['story', 'characters', 'scenes', 'world', 'production:revisions']);
    expect(visibleStudioSections(STUDIO_TAB_IDS, { shape: book.shape })).not.toContain('prep');
  });

  it('can borrow one set tool under its own name', () => {
    const podcast = row({ name: 'Podcast', layers: ['core'], tools: [...PACK_TOOL_KEYS.filter((k) => toolLayer(k) === 'core'), 'production:schedule'], words: { tools: { 'production:schedule': 'Recording sessions' } } });
    expect(sectionTools('prep', { shape: podcast.shape }).map((t) => t.label)).toEqual(['Recording sessions']);
    expect(sectionHome('prep', podcast.shape)).toEqual({ tab: 'production', view: 'schedule' });
    expect(visibleStudioSections(STUDIO_TAB_IDS, { shape: podcast.shape })).toContain('prep');
    expect(visibleStudioSections(STUDIO_TAB_IDS, { shape: podcast.shape })).not.toContain('shoot');
  });

  it('gets the set tools back when the project adds a film pack as a companion', () => {
    const formats = [music, row()];
    const withFilm = shapeForProject(formats, 'Music', ['Feature']);
    expect(visibleStudioSections(STUDIO_TAB_IDS, { shape: withFilm })).toEqual([...STUDIO_SECTION_IDS]);
    // The main pack's words win.
    expect(sectionLabel('post', withFilm)).toBe('Finish');
    expect(shapeForProject(formats, 'Music', [])).toEqual(music.shape);
  });

  it('a notes project keeps Home, the Library and Release', () => {
    const notes = row({ name: 'Notes', layers: ['core'] });
    expect(visibleStudioSections(['overview', 'library', 'share'], { shape: notes.shape })).toEqual(['home', 'library', 'release']);
  });
});

describe('a pack never hides the tool one of its own milestones opens', () => {
  // The formats this migration reshapes, as 20261219120000 leaves them (skip lists as on staging, 2026-12-19). The persona
  // test runs the same check over the live rows, so a pack added later (stream C's) is held to it too.
  const FILM_SKIPS = ['breakdown', 'call-sheet', 'casting', 'casting-complete', 'characters', 'festival', 'locations', 'lock-script', 'permits', 'schedule', 'shots', 'wrap-all', 'wrap-first'];
  const reshaped: Record<string, { layers: string[]; skip: string[] }> = {
    Podcast: { layers: ['core', 'story'], skip: FILM_SKIPS },
    Copywriting: { layers: ['core'], skip: [...FILM_SKIPS, 'beats'] },
    'Blog / Newsletter': { layers: ['core'], skip: [...FILM_SKIPS, 'beats'] },
  };
  it.each(Object.entries(reshaped))('%s', (_name, f) => {
    expect(milestonesHiddenBy(toPackShape({ layers: f.layers }), f.skip)).toEqual([]);
  });

  it('and catches one that would', () => {
    expect(milestonesHiddenBy(toPackShape({ layers: ['core'] }), FILM_SKIPS)).toEqual(['beats']);
  });
});

describe('reading and writing a shape', () => {
  it('reads tolerantly: core is always there, unknown tools and empty words are dropped', () => {
    expect(toPackShape({ layers: ['story', 'nope'], tools: ['production:schedule', 'production:teleport'], words: { sections: { post: '  Edit  ', shoot: '', nope: 'x' }, tools: { 'production:schedule': 'Sessions', bogus: 'x' } } }))
      .toEqual({ layers: ['core', 'story'], tools: ['production:schedule'], words: { sections: { post: 'Edit' }, tools: { 'production:schedule': 'Sessions' } } });
    expect(toPackShape({ layers: 'core', tools: null, words: 'x' })).toEqual(FULL_SHAPE);
  });

  it('every tool key belongs to one section and one layer', () => {
    const list = packToolList();
    expect(new Set(list.map((t) => t.key)).size).toBe(list.length);
    expect(list.map((t) => t.key)).toEqual(PACK_TOOL_KEYS);
  });

  it('companions with no tool list of their own compose by layer', () => {
    const a = toPackShape({ layers: ['core'] });
    const b = toPackShape({ layers: ['core', 'story'] });
    expect(composeShape(a, [b])).toEqual({ layers: ['core', 'story'], tools: [], words: { sections: {}, tools: {} } });
    expect(composeShape(null, [b])).toBe(FULL_SHAPE);
  });

  it('the pack editor saves the shape the app will read, and tool names round-trip', () => {
    const checked = checkFormat({ name: 'Music', blurb: '', icon: 'music', script_format: 'treatment', skip_phases: [], layers: ['story'], tools: ['production:teleport'], words: { sections: { post: 'Finish' }, tools: {} } });
    expect(checked.ok && checked.value).toMatchObject({ layers: ['core', 'story'], tools: [], words: { sections: { post: 'Finish' }, tools: {} } });
    const parsed = parseToolWords('Schedule = Recording sessions\npost:pipeline = Mix and master\n');
    expect(parsed).toEqual({ words: { 'production:schedule': 'Recording sessions', 'post:pipeline': 'Mix and master' } });
    expect(parseToolWords(toolWordsText((parsed as { words: Record<string, string> }).words))).toEqual(parsed);
    expect(parseToolWords('Teleporter = Beam')).toEqual({ error: 'There is no tool called “Teleporter”.' });
    expect('error' in parseToolWords('Schedule Recording')).toBe(true);
  });

  it('the creative stage words cover all five phases', () => {
    const other = row({ name: 'Other', phase_labels: CREATIVE_STAGE_WORDS });
    expect(formatPhases(other).map((p) => p.label)).toEqual(['Idea', 'Shape', 'Make', 'Finish', 'Share']);
  });
});
