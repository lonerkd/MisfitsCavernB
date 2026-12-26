import { describe, expect, it } from 'vitest';
import { applyTaken, planSuggestion, type SceneRange } from './suggestions';

const text = ['INT. KITCHEN - NIGHT', 'Maya waits.', '', 'INT. HALL - NIGHT', 'Ben knocks.', '', 'INT. ROOF - DAY', 'Cal looks out.'].join('\n');
const ranges: Record<string, SceneRange> = { k: { from: 0, to: 1 }, h: { from: 3, to: 4 }, r: { from: 6, to: 7 } };

describe('planSuggestion and applyTaken', () => {
  it('replaces a clean scene’s range with the suggested text', () => {
    const plan = planSuggestion(text, ranges, [{ scene_id: 'h', base_text: 'INT. HALL - NIGHT\nBen knocks.', text: 'INT. HALL - NIGHT\nBen knocks twice.' }]);
    expect(plan[0].state).toBe('clean');
    expect(applyTaken(text, ranges, plan, new Map([['h', { take: true }]]))).toBe(text.replace('Ben knocks.', 'Ben knocks twice.'));
  });

  it('gives the merge chunks when the scene changed since it was read', () => {
    const now = text.replace('Maya waits.', 'Maya waits by the sink.');
    const plan = planSuggestion(now, ranges, [{ scene_id: 'k', base_text: 'INT. KITCHEN - NIGHT\nMaya waits.', text: 'INT. KITCHEN - LATE NIGHT\nMaya waits.' }]);
    expect(plan[0].state).toBe('changed');
    const merge = plan[0].state === 'changed' ? plan[0].merge : null;
    // Both sides changed the one stretch, so it is a clash the writer picks; here the word merge keeps both edits.
    expect(merge?.clashes).toBe(1);
    const clash = merge!.chunks.findIndex((c) => c.kind === 'clash');
    const choices = new Map([['k', { take: true, merge: new Map([[clash, 'words' as const]]) }]]);
    expect(applyTaken(now, ranges, plan, choices).split('\n').slice(0, 2)).toEqual(['INT. KITCHEN - LATE NIGHT', 'Maya waits by the sink.']);
    expect(() => applyTaken(now, ranges, plan, new Map([['k', { take: true }]]))).toThrow();
  });

  it('never takes a scene that is no longer in the text', () => {
    const plan = planSuggestion(text, ranges, [{ scene_id: 'gone', base_text: 'x', text: 'y' }]);
    expect(plan[0].state).toBe('gone');
    expect(applyTaken(text, ranges, plan, new Map([['gone', { take: true }]]))).toBe(text);
  });

  it('applies two scenes in order, even when one grows', () => {
    const plan = planSuggestion(text, ranges, [
      { scene_id: 'k', base_text: 'INT. KITCHEN - NIGHT\nMaya waits.', text: 'INT. KITCHEN - NIGHT\nMaya waits.\nThe kettle boils.' },
      { scene_id: 'h', base_text: 'INT. HALL - NIGHT\nBen knocks.', text: 'INT. HALL - NIGHT\nBen knocks again.' },
    ]);
    const out = applyTaken(text, ranges, plan, new Map([['k', { take: true }], ['h', { take: true }]])).split('\n');
    expect(out.slice(0, 6)).toEqual(['INT. KITCHEN - NIGHT', 'Maya waits.', 'The kettle boils.', '', 'INT. HALL - NIGHT', 'Ben knocks again.']);
  });

  it('keeps the text’s line endings', () => {
    const crlf = text.replace(/\n/g, '\r\n');
    const plan = planSuggestion(crlf, ranges, [{ scene_id: 'r', base_text: 'INT. ROOF - DAY\nCal looks out.', text: 'INT. ROOF - DAY\nCal looks down.' }]);
    expect(plan[0].state).toBe('clean');
    expect(applyTaken(crlf, ranges, plan, new Map([['r', { take: true }]]))).toBe(crlf.replace('looks out', 'looks down'));
  });

  it('returns the same text when nothing is taken', () => {
    const plan = planSuggestion(text, ranges, [{ scene_id: 'h', base_text: 'INT. HALL - NIGHT\nBen knocks.', text: 'x' }]);
    expect(applyTaken(text, ranges, plan, new Map([['h', { take: false }]]))).toBe(text);
  });
});
