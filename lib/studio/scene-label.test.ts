import { describe, it, expect } from 'vitest';
import { sceneLabel } from './scene-label';
import { planSceneSync, toPlanRow } from './scene-sync';

describe('sceneLabel', () => {
  it('shows the number the script holds, else the position', () => {
    expect(sceneLabel({ scene_number: 13, scene_label: '12A' })).toBe('12A');
    expect(sceneLabel({ scene_number: 13, scene_label: null })).toBe('13');
    expect(sceneLabel({ scene_number: 4 })).toBe('4');
    expect(sceneLabel({ scene_number: 4, scene_label: '  ' })).toBe('4');
  });
});

describe('the scene plan carries the label', () => {
  const row = (id: string, heading: string, ordinal: number, scene_label: string | null = null) =>
    ({ id, heading, ordinal, removed_at: null, location: null, time_of_day: 'DAY', est_duration: '1/8 pg', scene_label, cast: [] as string[] });

  it('writes a locked script’s number into each plan row, and null for an unlocked one', () => {
    expect(toPlanRow('a', { heading: 'INT. KITCHEN - DAY', label: '12A' }, 0).scene_label).toBe('12A');
    expect(toPlanRow('a', { heading: 'INT. KITCHEN - DAY', label: ' ' }, 0).scene_label).toBeNull();
    expect(toPlanRow('a', { heading: 'INT. KITCHEN - DAY' }, 0).scene_label).toBeNull();
  });

  it('sees a label change as a change, and no change as none', () => {
    const existing = [row('a', 'INT. KITCHEN - DAY', 0), row('b', 'EXT. PIER - NIGHT', 1)];
    const parsed = [{ heading: 'INT. KITCHEN - DAY', time_of_day: 'DAY' }, { heading: 'EXT. PIER - NIGHT' }];
    // Same text, nothing locked: nothing to write.
    expect(planSceneSync(existing as never, parsed.map((p) => ({ heading: p.heading })), () => 'x').changed).toBe(false);
    // The script was locked: every scene now has its number to store.
    const locked = parsed.map((p, i) => ({ heading: p.heading, label: String(i + 1) }));
    expect(planSceneSync(existing as never, locked, () => 'x').changed).toBe(true);
    // Already stored: nothing to write.
    const stored = [row('a', 'INT. KITCHEN - DAY', 0, '1'), row('b', 'EXT. PIER - NIGHT', 1, '2')];
    expect(planSceneSync(stored as never, locked, () => 'x').changed).toBe(false);
  });

  it('brings a scene back by its heading when it was omitted (the plan treats it as removed)', () => {
    const omitted = { ...row('c', 'INT. ATTIC - DAY', 2, '3'), removed_at: 'omitted' };
    const existing = [row('a', 'INT. KITCHEN - DAY', 0, '1'), omitted];
    const plan = planSceneSync(existing as never, [{ heading: 'INT. KITCHEN - DAY', label: '1' }, { heading: 'INT. ATTIC - DAY', label: '3' }], () => 'new');
    expect(plan.baseIds).toEqual(['a']);
    expect(plan.scenes.map((s) => s.id)).toEqual(['a', 'c']);
  });
});

describe('the labels the Studio screens show', () => {
  it('shows a locked script\'s number, and the position while it is not locked', () => {
    expect(sceneLabel({ scene_number: 13, scene_label: '12A' })).toBe('12A');
    expect(sceneLabel({ scene_number: 1, scene_label: 'A1' })).toBe('A1');
    expect(sceneLabel({ scene_number: 4, scene_label: ' ' })).toBe('4');
    expect(sceneLabel({ scene_number: 4, scene_label: null })).toBe('4');
  });
});
