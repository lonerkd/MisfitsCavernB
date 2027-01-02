import { describe, it, expect } from 'vitest';
import { POST_VIEWS, PRODUCTION_VIEWS, STORY_VIEWS, isStoryView, PRODUCTION_VIEW_GROUP, PRODUCTION_VIEW_TOOL, isPostView, studioTabFor } from './progress';
import { placeHref } from './place-href';

describe('PRODUCTION_VIEWS', () => {
  it('lists every view once, including the ones added after the first ten', () => {
    expect(new Set(PRODUCTION_VIEWS).size).toBe(PRODUCTION_VIEWS.length);
    for (const v of ['story', 'schedule', 'onset', 'shots', 'weather', 'dood', 'vfx', 'makeup', 'mediaoffload', 'stills', 'extras', 'editorial', 'claims']) expect(PRODUCTION_VIEWS).toContain(v);
  });
  it('a link to a view carries it, so a reload can land on the same view', () => {
    expect(placeHref({ kind: 'studio', tab: 'production', view: 'vfx' }, 'p1')).toBe('/studio?tab=post&view=vfx&project=p1');
  });
  it('opens the post tools in the Post tab, old Production links included, and every other view where it was', () => {
    for (const v of POST_VIEWS) {
      expect(isPostView(v)).toBe(true);
      expect(studioTabFor('production', v)).toBe('post');
      expect(placeHref({ kind: 'studio', tab: 'production', view: v }, 'p1')).toBe(`/studio?tab=post&view=${v}&project=p1`);
    }
    expect(isPostView('money')).toBe(false);
    expect(isPostView(null)).toBe(false);
    expect(studioTabFor('production', 'money')).toBe('production');
    expect(placeHref({ kind: 'studio', tab: 'production', view: 'money' }, 'p1')).toBe('/studio?tab=production&view=money&project=p1');
    expect(studioTabFor('library', 'vfx')).toBe('library');
  });
  it('opens the story and the world in their own Story tab, old Production links included', () => {
    for (const v of STORY_VIEWS) {
      expect(isStoryView(v)).toBe(true);
      expect(studioTabFor('production', v)).toBe('story');
      expect(studioTabFor('story', v)).toBe('story');
      expect(placeHref({ kind: 'studio', tab: 'production', view: v }, 'p1')).toBe(`/studio?tab=story&view=${v}&project=p1`);
    }
    expect(isStoryView('director')).toBe(false);
    expect(studioTabFor('production', 'director')).toBe('production');
    expect(studioTabFor('library', 'story')).toBe('library');
  });
  it('gives every Production view a phase except the office records and the post tools, which stay open throughout', () => {
    for (const v of PRODUCTION_VIEWS) {
      const open = (PRODUCTION_VIEW_GROUP[v] === 'Office' && v !== 'money' && v !== 'paperwork') || (POST_VIEWS as readonly string[]).includes(v);
      expect(PRODUCTION_VIEW_TOOL[v] === undefined, v).toBe(open);
    }
  });
  it('maps each view to the tool whose phase it opens with', () => {
    const expected: Record<string, string | undefined> = {
      story: 'story', world: 'story', director: 'story', revisions: 'revisions',
      breakdown: 'breakdown', readiness: 'breakdown', continuity: 'breakdown', locations: 'breakdown', scout: 'breakdown', permit: 'breakdown',
      props: 'breakdown', costume: 'breakdown', makeup: 'breakdown', extras: 'breakdown', gear: 'breakdown',
      shots: 'scenes', schedule: 'schedule', dood: 'schedule', cast: 'crew', crew: 'crew', rehearsal: 'crew',
      onset: 'onset', weather: 'onset', catering: 'onset', transport: 'onset', safety: 'onset', scriptsup: 'onset', camera: 'onset',
      sound: 'onset', mediaoffload: 'onset', stills: 'onset', reports: 'onset', wrap: 'onset',
      money: 'budget', paperwork: 'crew',
      po: undefined, claims: undefined, risk: undefined, comms: undefined,
      editorial: undefined, spotting: undefined, cues: undefined, vfx: undefined, colour: undefined, titles: undefined,
    };
    expect(Object.keys(expected).sort()).toEqual([...PRODUCTION_VIEWS].sort());
    for (const v of PRODUCTION_VIEWS) expect(PRODUCTION_VIEW_TOOL[v], v).toBe(expected[v]);
  });
});

describe('placeHref anchors', () => {
  it('opens the cast view on the casting board, whoever builds the link', () => {
    expect(placeHref({ kind: 'studio', tab: 'production', view: 'cast' }, 'p1')).toBe('/studio?tab=production&view=cast&project=p1#casting-board');
  });
  it('leaves other views without an anchor', () => {
    expect(placeHref({ kind: 'studio', tab: 'production', view: 'crew' }, 'p1')).not.toContain('#');
  });
});
