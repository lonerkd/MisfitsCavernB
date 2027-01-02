import { describe, expect, it } from 'vitest';
import { dayExposure, weatherAdvice } from './weather-plan';

const sc = (n: number, heading: string, day: number | null) => ({ scene_number: n, heading, shoot_day: day });
const scenes = [sc(1, 'INT. KITCHEN - DAY', 1), sc(2, 'EXT. QUAY - NIGHT', 1), sc(3, 'EXT. QUAY - DAY', 1), sc(4, '4 INT./EXT. CAR - DAY', 2), sc(5, 'INT. BAR - DAY', 2), sc(6, 'EXT. ROOF - DAY', null)];

describe('weather plan', () => {
  it('splits a day into exteriors, interiors and night exteriors, and ignores other days', () => {
    expect(dayExposure(scenes, { day_number: 1 })).toEqual({ exterior: [2, 3], interior: [1], night: [2] });
    expect(dayExposure(scenes, { day_number: 2 })).toEqual({ exterior: [4], interior: [5], night: [] });
    expect(dayExposure(scenes, { day_number: 9 })).toEqual({ exterior: [], interior: [], night: [] });
  });
  it('bad weather only matters on exteriors, and names the cover', () => {
    expect(weatherAdvice(dayExposure([sc(5, 'INT. BAR - DAY', 2)], { day_number: 2 }), true)).toMatch(/interior day/i);
    expect(weatherAdvice(dayExposure(scenes, { day_number: 1 }), true)).toMatch(/at risk.*shoot 1 indoors first/);
    expect(weatherAdvice(dayExposure([sc(3, 'EXT. QUAY - DAY', 1)], { day_number: 1 }), true)).toMatch(/nothing indoors/);
    expect(weatherAdvice(dayExposure(scenes, { day_number: 1 }), false)).toMatch(/night: 2/);
    expect(weatherAdvice(dayExposure([], { day_number: 1 }), true)).toMatch(/nothing to affect/);
  });
  it('places a scene by its linked day, not by the number it carries', () => {
    const linked = { scene_number: 1, heading: 'EXT. QUAY - DAY', shoot_day: 1, shoot_day_id: 'd-a' };
    const numberOnly = { scene_number: 2, heading: 'EXT. HILL - DAY', shoot_day: 1, shoot_day_id: 'd-b' };
    expect(dayExposure([linked, numberOnly], { id: 'd-a', day_number: 1 }).exterior).toEqual([1]);
  });
});
