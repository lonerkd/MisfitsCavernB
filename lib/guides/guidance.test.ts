import { describe, it, expect } from 'vitest';
import {
  toGuidancePrefs, resolveGuidance, guidancePushes, withProjectMuted, DEFAULT_GUIDANCE_PREFS,
} from './guidance';

// WF-1's semantics, pinned: the guided pass is the default; the escapes
// are the viewer's account switch, the project's own switch (the
// owner's call), and a per-project mute that silences pushes only.
describe('guidance state (WF-1)', () => {
  it('a viewer who never touched a control gets the guided pass, pushes on', () => {
    const s = resolveGuidance(DEFAULT_GUIDANCE_PREFS, false, 'p1');
    expect(s).toEqual({ off: false, projectOff: false, muted: false });
    expect(guidancePushes(s)).toBe(true);
    expect(guidancePushes(null)).toBe(true);
    expect(guidancePushes(undefined)).toBe(true);
  });

  it('account-off turns guidance off on every project', () => {
    const s = resolveGuidance({ off: true, mutedProjects: [] }, false, 'p1');
    expect(s.off).toBe(true);
    expect(guidancePushes(s)).toBe(false);
  });

  it("the project's own off speaks for the project, whoever is looking", () => {
    const s = resolveGuidance(DEFAULT_GUIDANCE_PREFS, true, 'p1');
    expect(s).toMatchObject({ off: true, projectOff: true });
    expect(guidancePushes(s)).toBe(false);
  });

  it('mute silences pushes on that project only — guidance itself stays on', () => {
    const prefs = { off: false, mutedProjects: ['p1'] };
    const muted = resolveGuidance(prefs, false, 'p1');
    expect(muted).toMatchObject({ off: false, muted: true });
    expect(guidancePushes(muted)).toBe(false);
    const other = resolveGuidance(prefs, false, 'p2');
    expect(other.muted).toBe(false);
    expect(guidancePushes(other)).toBe(true);
  });

  it('the mute switch adds and removes one project, keeping the rest', () => {
    const on = withProjectMuted({ off: false, mutedProjects: ['p2'] }, 'p1', true);
    expect(on.mutedProjects).toEqual(['p2', 'p1']);
    const off = withProjectMuted(on, 'p2', false);
    expect(off.mutedProjects).toEqual(['p1']);
    const again = withProjectMuted(off, 'p1', true);
    expect(again.mutedProjects).toEqual(['p1']);
  });

  it('the prefs reader is tolerant: junk reads as the defaults', () => {
    expect(toGuidancePrefs(null)).toEqual(DEFAULT_GUIDANCE_PREFS);
    expect(toGuidancePrefs('nope')).toEqual(DEFAULT_GUIDANCE_PREFS);
    expect(toGuidancePrefs({ off: 'yes', mutedProjects: [1, 'p1'] })).toEqual({ off: false, mutedProjects: ['p1'] });
    expect(toGuidancePrefs({ off: true, mutedProjects: ['p1'] })).toEqual({ off: true, mutedProjects: ['p1'] });
  });
});
