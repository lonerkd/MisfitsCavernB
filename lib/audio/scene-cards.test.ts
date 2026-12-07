import { describe, expect, it } from 'vitest';
import { filterCards, sceneCards, scoreHeadline, type SceneCard } from './scene-cards';
import type { Timeline } from './timeline';

const card = (id: string, music: string[]): SceneCard => ({ id, number: 1, heading: 'INT. KITCHEN', mood: 'Dread', color: '#444', minutes: 2, music });

describe('scene cards', () => {
  it('lists each scene with the titles of its tracks', () => {
    const timeline = { scenes: [{ id: 'a', number: 1, heading: 'INT. A', mood: 'Calm', color: '#111', minutes: 1, source: 'read', start: 0, silent: false }, { id: 'b', number: 2, heading: 'EXT. B', mood: 'Action', color: '#222', minutes: 2, source: 'read', start: 1, silent: true }] } as unknown as Timeline;
    const cards = sceneCards(timeline, (id) => (id === 'a' ? [{ title: 'Theme' }, { title: 'Pad' }] : []) as never);
    expect(cards.map((c) => [c.id, c.music])).toEqual([['a', ['Theme', 'Pad']], ['b', []]]);
  });
  it('filters to the scenes still to score, and says how many', () => {
    const cards = [card('a', ['Theme']), card('b', []), card('c', [])];
    expect(filterCards(cards, 'silent').map((c) => c.id)).toEqual(['b', 'c']);
    expect(filterCards(cards, 'all')).toHaveLength(3);
    expect(scoreHeadline(cards)).toBe('2 of 3 scenes have no music yet');
    expect(scoreHeadline([card('a', ['x']), card('b', [])])).toBe('1 of 2 scenes has no music yet');
    expect(scoreHeadline([card('a', ['x'])])).toBe('Every scene has music');
    expect(scoreHeadline([])).toBe('');
  });
});
