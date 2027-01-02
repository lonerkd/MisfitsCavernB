// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { anchorSlug, characterAnchor, hashWithPrefix, sceneAnchor } from './anchors';

describe('anchors', () => {
  it('spells a character the same way every time', () => {
    expect(characterAnchor('MARA')).toBe('character-mara');
    expect(characterAnchor("Mara O'Neil")).toBe('character-mara-o-neil');
    expect(characterAnchor('  MARA  ')).toBe(characterAnchor('mara'));
    expect(anchorSlug('')).toBe('unnamed');
  });
  it('addresses a scene by its id', () => {
    expect(sceneAnchor('abc-123')).toBe('scene-abc-123');
  });
  it('reads the part of the address a page owns', () => {
    window.location.hash = '#character-mara';
    expect(hashWithPrefix('character-')).toBe('character-mara');
    expect(hashWithPrefix('scene-')).toBeNull();
    window.location.hash = '#character-';
    expect(hashWithPrefix('character-')).toBeNull();
    window.location.hash = '';
  });
});
