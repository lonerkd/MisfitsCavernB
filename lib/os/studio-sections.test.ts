import { describe, expect, it } from 'vitest';
import { PRODUCTION_VIEWS, isPostView, isStoryView } from '@/lib/os/progress';
import {
  STUDIO_SECTION_IDS,
  openSectionTool,
  sectionHome,
  sectionOfView,
  sectionTools,
  studioSectionOf,
  visibleStudioSections,
} from '@/lib/os/studio-sections';
import { resolveStudioAddress, STUDIO_TAB_IDS } from '@/lib/os/studio-tabs';

describe('the Studio sections', () => {
  it('are seven in the order of the work, plus the Office drawer', () => {
    expect(STUDIO_SECTION_IDS).toEqual(['home', 'write', 'library', 'prep', 'shoot', 'post', 'release', 'office']);
  });

  it('place every address in a section', () => {
    expect(studioSectionOf({ tab: 'overview', view: null, section: null })).toBe('home');
    expect(studioSectionOf({ tab: 'story', view: 'world', section: null })).toBe('write');
    expect(studioSectionOf({ tab: 'library', view: null, section: 'boards' })).toBe('library');
    expect(studioSectionOf({ tab: 'library', view: null, section: 'promos' })).toBe('release');
    expect(studioSectionOf({ tab: 'share', view: null, section: null })).toBe('release');
    expect(studioSectionOf({ tab: 'production', view: null, section: null })).toBe('prep');
    expect(studioSectionOf({ tab: 'production', view: 'breakdown', section: null })).toBe('prep');
    expect(studioSectionOf({ tab: 'production', view: 'onset', section: null })).toBe('shoot');
    expect(studioSectionOf({ tab: 'production', view: 'reports', section: null })).toBe('shoot');
    expect(studioSectionOf({ tab: 'production', view: 'money', section: null })).toBe('office');
    expect(studioSectionOf({ tab: 'production', view: 'revisions', section: null })).toBe('write');
    expect(studioSectionOf({ tab: 'post', view: 'vfx', section: null })).toBe('post');
  });

  it('list every Production view in exactly one section, where it opens', () => {
    const listed = new Map<string, string[]>();
    for (const id of STUDIO_SECTION_IDS) {
      for (const t of sectionTools(id)) {
        if (!t.view) continue;
        listed.set(t.view, [...(listed.get(t.view) ?? []), id]);
      }
    }
    for (const v of PRODUCTION_VIEWS) {
      if (v === 'wrap') { expect(listed.has(v)).toBe(false); continue; } // written in Reports
      expect(listed.get(v), v).toEqual([sectionOfView(v)]);
      const tool = sectionTools(sectionOfView(v)).find((t) => t.view === v)!;
      // The rail opens it in its home tab, so the address never needs rewriting.
      expect(tool.tab).toBe(isPostView(v) ? 'post' : isStoryView(v) ? 'story' : 'production');
    }
  });

  it('put the breakdown first in Prep and promos in Release', () => {
    expect(sectionTools('prep')[0]).toMatchObject({ view: 'breakdown', tab: 'production' });
    expect(sectionTools('release').map((t) => t.label)).toEqual(['Share links', 'Promos']);
    expect(sectionTools('library').map((t) => t.label)).toEqual(['References', 'Find', 'Mood boards', 'Sound', 'Pitch']);
    expect(sectionTools('write').map((t) => t.key)).not.toContain('breakdown');
  });

  it('hide promos from Release when the project has no distribution', () => {
    expect(sectionTools('release', { library: ['references', 'find', 'boards', 'sound', 'pitch'] }).map((t) => t.label)).toEqual(['Share links']);
  });

  it('open each section on an address that resolves to that section', () => {
    for (const id of STUDIO_SECTION_IDS) {
      const home = sectionHome(id);
      const resolved = resolveStudioAddress(home.tab, home.view ?? null, home.section ?? null);
      expect(studioSectionOf(resolved), id).toBe(id);
    }
  });

  it('find the open tool from the address', () => {
    const write = sectionTools('write');
    expect(openSectionTool(write, { tab: 'story', view: null, section: null })?.key).toBe('story');
    expect(openSectionTool(write, { tab: 'story', view: 'world', section: null })?.key).toBe('world');
    expect(openSectionTool(write, { tab: 'story', view: null, section: 'characters' })?.key).toBe('characters');
    expect(openSectionTool(sectionTools('prep'), { tab: 'production', view: null, section: null })?.view).toBe('readiness');
    expect(openSectionTool(sectionTools('post'), { tab: 'post', view: null, section: null })?.key).toBe('post:review');
    expect(openSectionTool(sectionTools('post'), { tab: 'post', view: 'colour', section: null })?.key).toBe('post:colour');
    expect(openSectionTool(sectionTools('release'), { tab: 'library', view: null, section: 'promos' })?.key).toBe('library:promos');
    expect(openSectionTool(sectionTools('library'), { tab: 'library', view: null, section: null })?.key).toBe('library:references');
  });

  it('keep a notes project to Home, Library and Release', () => {
    expect(visibleStudioSections(['overview', 'library', 'share'])).toEqual(['home', 'library', 'release']);
    expect(visibleStudioSections(STUDIO_TAB_IDS)).toEqual([...STUDIO_SECTION_IDS]);
  });
});
