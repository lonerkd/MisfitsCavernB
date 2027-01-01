import { describe, expect, it } from 'vitest';
import { legacyRouteTarget } from './legacy-routes';

const go = (path: string) => {
  const [pathname, query = ''] = path.split('?');
  return legacyRouteTarget(pathname, new URLSearchParams(query));
};

describe('legacyRouteTarget — Sound folds into the Library', () => {
  it('lands the bare route on Library § Sound', () => {
    expect(go('/soundtrack')).toBe('/studio?tab=library&section=sound');
  });
  it('maps the old ?tab= onto the room’s inner &sound= tab', () => {
    expect(go('/soundtrack?tab=scenes')).toBe('/studio?tab=library&section=sound&sound=scenes');
    expect(go('/soundtrack?tab=search')).toBe('/studio?tab=library&section=sound&sound=search');
    expect(go('/soundtrack?tab=library')).toBe('/studio?tab=library&section=sound&sound=library');
  });
  it('drops a tab that names no room, and never leaks it into the Studio address', () => {
    expect(go('/soundtrack?tab=nonsense')).toBe('/studio?tab=library&section=sound');
    expect(go('/soundtrack?tab=')).toBe('/studio?tab=library&section=sound');
  });
  it('keeps every other param, and the new address owns tab and section', () => {
    expect(go('/soundtrack?tab=scenes&project=p1&from=note')).toBe('/studio?tab=library&section=sound&sound=scenes&project=p1&from=note');
    expect(go('/soundtrack?section=promos&tab=search')).toBe('/studio?tab=library&section=sound&sound=search');
  });
});

describe('legacyRouteTarget — the bare world page', () => {
  it('lands on Story § World with the project selected', () => {
    expect(go('/projects/abc-123/world')).toBe('/studio?project=abc-123&tab=story&view=world');
    expect(go('/projects/abc-123/world/')).toBe('/studio?project=abc-123&tab=story&view=world');
  });
  it('keeps other params but not ones the new address owns', () => {
    expect(go('/projects/abc/world?from=hub&tab=library&section=scenes')).toBe('/studio?project=abc&tab=story&view=world&from=hub');
  });
  it('decodes an encoded project id, and keeps a malformed segment raw', () => {
    expect(go('/projects/a%20b/world')).toBe('/studio?project=a+b&tab=story&view=world');
    expect(go('/projects/%E0%A4%A/world')).toBe('/studio?project=%25E0%25A4%25A&tab=story&view=world');
  });
  it('leaves every other route alone', () => {
    for (const path of ['/studio', '/projects/abc', '/projects/abc/world/extra', '/projects/abc/pitch/extra', '/soundtracks', '/']) {
      expect(go(path), path).toBeNull();
    }
  });
});

describe('legacyRouteTarget — the old pitch board page', () => {
  it('lands on Library § Pitch with the project selected', () => {
    expect(go('/projects/abc-123/pitch')).toBe('/studio?project=abc-123&tab=library&section=pitch');
    expect(go('/projects/abc-123/pitch/')).toBe('/studio?project=abc-123&tab=library&section=pitch');
  });
  it('keeps other params but not ones the new address owns', () => {
    expect(go('/projects/abc/pitch?from=hub&tab=story&view=world')).toBe('/studio?project=abc&tab=library&section=pitch&from=hub');
  });
});
