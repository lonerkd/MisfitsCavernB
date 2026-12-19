import { describe, expect, it } from 'vitest';
import {
  DECK_APPS_DEFAULT, DECK_APPS_MAX, DECK_APPS_MIN,
  clampDeckApps, deckDragSuppressesClick, deckRenderCount, deckWidthForCount,
  deckWidthTransition, deckWindow, deckWindowStart, dragDeckWidth,
  readDeckApps, snapDeckCount, writeDeckApps,
} from './deckWindow';
import { SUITE_APPS } from './keymap';

// The middle of the deck: every suite app after Home (W–P).
const MIDDLE = SUITE_APPS.slice(1);
const names = (apps: readonly { name: string }[]) => apps.map((a) => a.name);
const PITCH = 46; // one app button at island size 1

describe('the deck middle window (owner, 2026-12-13)', () => {
  it('collapsed shows the current app and the next; the window follows the current app', () => {
    const shoot = MIDDLE.findIndex((a) => a.id === 'shoot');
    expect(names(deckWindow(MIDDLE, shoot, 2))).toEqual(['Shoot', 'Post']);
    // At the row's end the window pulls back, still holding the current app.
    const portfolio = MIDDLE.findIndex((a) => a.id === 'portfolio');
    expect(names(deckWindow(MIDDLE, portfolio, 2))).toEqual(['Lounge', 'Portfolio']);
    // Expanded to 6 it is a window around the current app, never past the ends.
    expect(names(deckWindow(MIDDLE, portfolio, 6))).toEqual(['Shoot', 'Post', 'Release', 'Office', 'Lounge', 'Portfolio']);
    expect(names(deckWindow(MIDDLE, 0, 6))).toEqual(['Write', 'Library', 'Prep', 'Shoot', 'Post', 'Release']);
    // No current app (Home, elsewhere): the workflow's head.
    expect(names(deckWindow(MIDDLE, -1, 2))).toEqual(['Write', 'Library']);
    for (let count = DECK_APPS_MIN; count <= DECK_APPS_MAX; count++) {
      for (let current = 0; current < MIDDLE.length; current++) {
        const window = deckWindow(MIDDLE, current, count);
        expect(window).toHaveLength(count);
        expect(window).toContain(MIDDLE[current]);
        expect(deckWindowStart(current, count, MIDDLE.length)).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('detents snap magnetically: nearest count, held to 2–6', () => {
    for (let count = DECK_APPS_MIN; count <= DECK_APPS_MAX; count++) {
      expect(snapDeckCount(deckWidthForCount(count, PITCH), PITCH)).toBe(count);
      // Half a button short still snaps up; half a button past snaps back.
      expect(snapDeckCount(deckWidthForCount(count, PITCH) - PITCH / 2 + 1, PITCH)).toBe(count);
    }
    expect(snapDeckCount(0, PITCH)).toBe(DECK_APPS_MIN);
    expect(snapDeckCount(10_000, PITCH)).toBe(DECK_APPS_MAX);
    expect(snapDeckCount(Number.NaN, PITCH)).toBe(DECK_APPS_DEFAULT);
    expect(clampDeckApps(1)).toBe(2);
    expect(clampDeckApps(9)).toBe(6);
    expect(clampDeckApps('junk')).toBe(DECK_APPS_DEFAULT);
  });

  it('dragging follows the pointer between the end detents, and a tap stays a tap', () => {
    const two = deckWidthForCount(2, PITCH);
    expect(dragDeckWidth(two, 48, PITCH)).toBe(two + 48); // one detent of travel
    expect(dragDeckWidth(two, -500, PITCH)).toBe(two);
    expect(dragDeckWidth(two, 500, PITCH)).toBe(deckWidthForCount(6, PITCH));
    expect(deckDragSuppressesClick(6)).toBe(false);
    expect(deckDragSuppressesClick(7)).toBe(true);
    expect(deckDragSuppressesClick(-20)).toBe(true);
    // Mid-drag the partly revealed next icon renders; at rest exactly the detent.
    expect(deckRenderCount(two + 10, PITCH, MIDDLE.length)).toBe(3);
    expect(deckRenderCount(deckWidthForCount(6, PITCH), PITCH, MIDDLE.length)).toBe(6);
  });

  it('the chosen count is remembered on this device; junk reads as collapsed', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
    expect(readDeckApps(storage)).toBe(DECK_APPS_DEFAULT);
    expect(writeDeckApps(5, storage)).toBe(5);
    expect(readDeckApps(storage)).toBe(5);
    expect(writeDeckApps(99, storage)).toBe(DECK_APPS_MAX);
    expect(readDeckApps(storage)).toBe(6);
    store.set('mc_island_deck_apps', 'junk');
    expect(readDeckApps(storage)).toBe(DECK_APPS_DEFAULT);
  });

  it('reduced motion snaps; a held drag follows the hand; otherwise the morph spring', () => {
    expect(deckWidthTransition(true, false)).toEqual({ duration: 0 });
    expect(deckWidthTransition(false, true)).toEqual({ duration: 0 });
    expect(deckWidthTransition(false, false)).toMatchObject({ type: 'spring', stiffness: 420, damping: 34 });
  });
});
