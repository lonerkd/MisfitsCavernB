import { describe, it, expect } from 'vitest';
import { cardPatch, draftFromCard, emptyDraft, filledFields, isCardEmpty } from './cards';

describe('character cards', () => {
  it('stores blank as null, trims and cuts to the column limit', () => {
    const d = { ...emptyDraft(), occupation: '  ferry pilot ', want: '   ', voice_notes: 'x'.repeat(2500) };
    const p = cardPatch(d);
    expect(p.occupation).toBe('ferry pilot');
    expect(p.want).toBeNull();
    expect(p.voice_notes).toHaveLength(2000);
  });
  it('round-trips a card into a draft and back', () => {
    const d = draftFromCard({ want: 'To go home', flaw: null });
    expect(d.want).toBe('To go home');
    expect(d.flaw).toBe('');
    expect(cardPatch(d).flaw).toBeNull();
  });
  it('knows an empty card and lists filled fields in order', () => {
    expect(isCardEmpty(null)).toBe(true);
    expect(isCardEmpty({ want: '  ' })).toBe(true);
    expect(filledFields({ fear: 'Water', occupation: 'Pilot' }).map((f) => f[0])).toEqual(['occupation', 'fear']);
  });
});
