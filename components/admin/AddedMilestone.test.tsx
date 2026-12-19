import { describe, expect, it } from 'vitest';
import { checkPlace } from '@/lib/os/rules/check';
import { addedId, PLACE_CHOICES } from './AddedMilestone';

describe('adding a milestone on Admin › Path', () => {
  it('offers only places the check accepts, each once', () => {
    for (const c of PLACE_CHOICES) expect(checkPlace(c.place), c.label).toMatchObject({ ok: true });
    expect(new Set(PLACE_CHOICES.map((c) => c.label)).size).toBe(PLACE_CHOICES.length);
  });
  it('names the row added- and the label, never taking a name already used', () => {
    expect(addedId('Book the rehearsal!', [])).toBe('added-book-the-rehearsal');
    expect(addedId('Book the rehearsal', ['added-book-the-rehearsal'])).toBe('added-book-the-rehearsal-2');
    expect(addedId('???', [])).toBe('added-step');
    expect(addedId('A'.repeat(90), [])).toMatch(/^added-a{1,40}$/);
  });
});
