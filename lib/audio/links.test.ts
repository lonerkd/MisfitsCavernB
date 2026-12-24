import { describe, expect, it } from 'vitest';
import { editorReadHref, editorSceneHref, parseSoundTab, soundHref } from './links';

describe('Sound links', () => {
  it('links a scene to the editor in the format the editor reads', () => {
    expect(editorSceneHref('s1', 'sc2')).toBe('/editor?script=s1&scene=sc2');
    expect(editorSceneHref('s1', null)).toBe('/editor?script=s1');
    expect(editorSceneHref(null, 'sc2')).toBeNull();
  });
  it('links a table read from a scene, with the Sound panel (where it stops) open', () => {
    expect(editorReadHref('s1', 'sc2')).toBe('/editor?script=s1&scene=sc2&panel=audio&read=1');
    expect(editorReadHref(null, 'sc2')).toBeNull();
    expect(editorReadHref('s1', null)).toBeNull();
  });
  it('links to a tab and reads it back', () => {
    expect(soundHref('scenes')).toBe('/studio?tab=library&section=sound&sound=scenes');
    expect(parseSoundTab('library')).toBe('library');
    expect(parseSoundTab('nonsense')).toBe('scenes');
    expect(parseSoundTab(null, 'scenes')).toBe('scenes');
  });
});
