import { describe, it, expect } from 'vitest';
import { POST_VIEWS, PRODUCTION_VIEWS, PRODUCTION_VIEW_GROUP, PRODUCTION_VIEW_TOOL, isPostView, placeHref, studioTabFor } from './progress';

describe('PRODUCTION_VIEWS', () => {
  it('lists every view once, including the ones added after the first ten', () => {
    expect(new Set(PRODUCTION_VIEWS).size).toBe(PRODUCTION_VIEWS.length);
    for (const v of ['story', 'schedule', 'onset', 'shots', 'weather', 'dood', 'vfx', 'makeup', 'mediaoffload', 'stills', 'extras', 'editorial', 'claims']) expect(PRODUCTION_VIEWS).toContain(v);
  });
  it('a link to a view carries it, so a reload can land on the same view', () => {
    expect(placeHref({ kind: 'studio', tab: 'production', view: 'vfx' }, 'p1')).toBe('/studio?tab=post&view=vfx');
  });
  it('opens the post tools in the Post tab, old Production links included, and every other view where it was', () => {
    for (const v of POST_VIEWS) {
      expect(isPostView(v)).toBe(true);
      expect(studioTabFor('production', v)).toBe('post');
      expect(placeHref({ kind: 'studio', tab: 'production', view: v }, 'p1')).toBe(`/studio?tab=post&view=${v}`);
    }
    expect(isPostView('money')).toBe(false);
    expect(isPostView(null)).toBe(false);
    expect(studioTabFor('production', 'money')).toBe('production');
    expect(placeHref({ kind: 'studio', tab: 'production', view: 'money' }, 'p1')).toBe('/studio?tab=production&view=money');
    expect(studioTabFor('library', 'vfx')).toBe('library');
  });
  it('gives every Production view a phase except the office records and the post tools, which stay open throughout', () => {
    for (const v of PRODUCTION_VIEWS) {
      const open = (PRODUCTION_VIEW_GROUP[v] === 'Office' && v !== 'money' && v !== 'paperwork') || (POST_VIEWS as readonly string[]).includes(v);
      expect(PRODUCTION_VIEW_TOOL[v] === undefined, v).toBe(open);
    }
  });
});
