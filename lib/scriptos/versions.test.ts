import { describe, it, expect } from 'vitest';
import { AUTOSAVE_EVERY_MS, dueForAutosave, versionSummary } from './versions';

const base = { text: 'INT. ROOM - DAY', savedText: null as string | null, lastAt: 0, now: 0, leaving: false };

describe('dueForAutosave', () => {
  it('waits fifteen minutes while the writer stays, and saves at once when they leave', () => {
    expect(dueForAutosave({ ...base, now: AUTOSAVE_EVERY_MS - 1 })).toBe(false);
    expect(dueForAutosave({ ...base, now: AUTOSAVE_EVERY_MS })).toBe(true);
    expect(dueForAutosave({ ...base, leaving: true })).toBe(true);
  });
  it('saves nothing for an empty script or an unchanged one', () => {
    expect(dueForAutosave({ ...base, text: '  \n', leaving: true })).toBe(false);
    expect(dueForAutosave({ ...base, savedText: base.text, leaving: true })).toBe(false);
  });
});

describe('versionSummary', () => {
  it('names a version by its label, else by its first line', () => {
    expect(versionSummary({ label: ' First draft ', content: 'x' })).toBe('First draft');
    expect(versionSummary({ label: '', content: '\n\nINT. ROOM - DAY\nMAYA' })).toBe('INT. ROOM - DAY');
    expect(versionSummary({ label: '', content: '' })).toBe('Empty script');
  });
});
