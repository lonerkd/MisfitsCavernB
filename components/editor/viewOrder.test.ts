import { describe, it, expect } from 'vitest';
import { VIEW_LABELS } from './PhoneEditorBar';

// Preview first (owner, Dec 11 2026): key order is the phone view-sheet order,
// and the editor lands on Preview (page.tsx default) with Preview leading the
// desk header switcher.
describe('editor view order', () => {
  it('leads with Preview', () => {
    expect(Object.keys(VIEW_LABELS)).toEqual(['preview', 'write', 'board', 'outline']);
  });
});
