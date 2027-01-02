import { describe, it, expect } from 'vitest';
import { latestRevisionDraft, touchedByRevision } from './revision-touched';

const base = 'INT. HARBOR - NIGHT\n\nMAYA\nWe leave at dawn.\n\nEXT. ROOF - DAY\n\nBEN\nNot me.\n';
const stored = [
  { id: 's1', ordinal: 0, scene_number: 1 },
  { id: 's2', ordinal: 1, scene_number: 2 },
];

describe('touchedByRevision', () => {
  it('names only the scene whose dialogue changed', () => {
    const next = base.replace('We leave at dawn.', 'We leave tonight.');
    const t = touchedByRevision(base, next, stored);
    expect(t.map((x) => [x.scene_number, x.how])).toEqual([[1, 'changed']]);
    expect(t[0].id).toBe('s1');
  });
  it('is empty when nothing changed', () => {
    expect(touchedByRevision(base, base, stored)).toEqual([]);
  });
  it('marks a scene added at the end as added, with no stored id yet', () => {
    const next = `${base}\nINT. CAR - DAY\n\nMAYA\nGo.\n`;
    const t = touchedByRevision(base, next, stored);
    expect(t.some((x) => x.how === 'added' && x.id === null)).toBe(true);
  });
});

describe('latestRevisionDraft', () => {
  const stored = [{ id: 'sc1', ordinal: 0, scene_number: 1, heading: 'INT. HARBOR - NIGHT' }];
  const a = { id: 'a', colorIndex: 0, snapshot: 'INT. HARBOR - NIGHT\n\nMAYA\nWe leave at dawn.\n' };
  const b = { id: 'b', colorIndex: 1, snapshot: 'INT. HARBOR - NIGHT\n\nMAYA\nWe leave tonight.\n' };
  it('proposes nothing with fewer than two locks, or when the newest lock changed nothing', () => {
    expect(latestRevisionDraft([], stored)).toBeNull();
    expect(latestRevisionDraft([a], stored)).toBeNull();
    expect(latestRevisionDraft([a, { ...a, id: 'c', colorIndex: 1 }], stored)).toBeNull();
  });
  it('names the newest lock by its colour and the stored scene by its heading', () => {
    const d = latestRevisionDraft([a, b], stored);
    expect(d).toMatchObject({ title: 'Blue revision: 1 scene changed', revision_id: 'b', scene_ids: ['sc1'], change: true, notified_at: null });
    expect(d?.notes).toBe('Scene 1: INT. HARBOR - NIGHT');
  });
});
