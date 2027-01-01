import { describe, expect, it } from 'vitest';
import { pathPartFor } from './PathPanel';

// The links that land on the guide or the brief (a milestone's place, the editor's brief link, the brain's fix places) open the
// part of the Path they name; any other address leaves the Path folded on its Next card.
describe('pathPartFor', () => {
  it('opens the whole path for #guide and the brief for #brief', () => {
    expect(pathPartFor('#guide')).toBe('map');
    expect(pathPartFor('guide')).toBe('map');
    expect(pathPartFor('#brief')).toBe('brief');
    expect(pathPartFor('#map')).toBe('place');
  });
  it('leaves the Path folded for any other address', () => {
    expect(pathPartFor('')).toBeNull();
    expect(pathPartFor('#phase')).toBeNull();
    expect(pathPartFor('#guide-title')).toBeNull();
  });
});
