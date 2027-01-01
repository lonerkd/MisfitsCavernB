import { describe, expect, it } from 'vitest';
import { clampRail, railMode, RAIL_CLOSED, RAIL_ICONS, RAIL_MAX } from './rail-width';

describe('the Studio rail width', () => {
  it('snaps narrow drags to the icon strip and caps wide ones', () => {
    expect(clampRail(0)).toBe(RAIL_CLOSED);
    expect(clampRail(-5)).toBe(RAIL_CLOSED);
    expect(clampRail(NaN)).toBe(RAIL_CLOSED);
    expect(clampRail(40)).toBe(RAIL_ICONS);
    expect(clampRail(119)).toBe(RAIL_ICONS);
    expect(clampRail(208)).toBe(208);
    expect(clampRail(900)).toBe(RAIL_MAX);
  });
  it('names the three looks', () => {
    expect(railMode(0)).toBe('closed');
    expect(railMode(RAIL_ICONS)).toBe('icons');
    expect(railMode(208)).toBe('full');
  });
});
