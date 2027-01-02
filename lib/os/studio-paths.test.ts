import { describe, expect, it } from 'vitest';
import { STUDIO_SECTION_IDS, sectionTools } from './studio-sections';
import { pathAddressQuery, resolveStudioPath, studioAddressHref, studioPath, toolSlug } from './studio-paths';

describe('studio path addresses', () => {
  it('names a tool by the part of its key after the last colon', () => {
    expect(toolSlug('production:readiness')).toBe('readiness');
    expect(toolSlug('story')).toBe('story');
    expect(toolSlug('library:find')).toBe('find');
  });
  it('builds and resolves every tool of every section, and no two tools of a section share a slug', () => {
    for (const id of STUDIO_SECTION_IDS) {
      const tools = sectionTools(id);
      expect(new Set(tools.map((t) => toolSlug(t.key))).size).toBe(tools.length);
      for (const t of tools) {
        const [, , sec, slug] = studioPath(id, t.key).split('/');
        expect(resolveStudioPath(sec, slug)).toEqual({ tab: t.tab, ...(t.view ? { view: t.view } : {}), ...(t.section ? { section: t.section } : {}) });
      }
    }
  });
  it('opens a section on its home, and Home is /studio', () => {
    expect(resolveStudioPath('prep')).toEqual({ tab: 'production', view: 'readiness' });
    expect(resolveStudioPath('post')).toEqual({ tab: 'post' });
    expect(studioPath('home')).toBe('/studio');
  });
  it('refuses unknown sections and tools', () => {
    expect(resolveStudioPath('nope')).toBeNull();
    expect(resolveStudioPath('prep', 'nope')).toBeNull();
  });
  it('keeps the project and drops a stray tab, view or section', () => {
    expect(pathAddressQuery({ tab: 'production', view: 'readiness' }, { project: 'p1', tab: 'x' })).toBe('project=p1&tab=production&view=readiness');
  });
});

describe('studioAddressHref', () => {
  it('is the short path for a tool, with the project as a query parameter', () => {
    expect(studioAddressHref({ tab: 'production', view: 'schedule' }, { project: 'p1' })).toBe('/studio/prep/schedule?project=p1');
    expect(studioAddressHref({ tab: 'library', section: 'sound' })).toBe('/studio/library/sound');
  });
  it('is Home for the overview', () => expect(studioAddressHref({ tab: 'overview' }, { project: 'p1' })).toBe('/studio?project=p1'));
  it('keeps the query address when the link names a part of the page, because the path redirect drops a fragment', () => {
    expect(studioAddressHref({ tab: 'production', view: 'cast' }, { project: 'p1', anchor: 'casting-board' })).toBe('/studio?tab=production&view=cast&project=p1#casting-board');
  });
  it('every path it makes reads back to the address it was made from', () => {
    for (const id of STUDIO_SECTION_IDS) for (const t of sectionTools(id)) {
      const addr = { tab: t.tab, ...(t.view ? { view: t.view } : {}), ...(t.section ? { section: t.section } : {}) };
      const href = studioAddressHref(addr);
      if (!href.startsWith('/studio/')) continue;
      const [, , sec, tool] = href.split('/');
      expect(resolveStudioPath(sec, tool), href).toEqual(addr);
    }
  });
});
