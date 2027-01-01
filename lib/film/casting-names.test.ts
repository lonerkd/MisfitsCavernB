import { describe, it, expect } from 'vitest';
import { castingName, nameMapOf } from './casting-names';

const names = nameMapOf([{ id: 'c1', name: 'Maya Reed' }, { id: 'c2', name: '  ' }]);

describe('castingName', () => {
  it('reads the character\'s current name when the casting is linked', () => {
    expect(castingName({ character_id: 'c1', character_name: 'MAYA' }, names)).toBe('MAYA REED');
  });
  it('falls back to the stored label for an old row, a removed character or a blank name', () => {
    expect(castingName({ character_id: null, character_name: 'Dock Boy' }, names)).toBe('DOCK BOY');
    expect(castingName({ character_id: 'gone', character_name: 'Dock Boy' }, names)).toBe('DOCK BOY');
    expect(castingName({ character_id: 'c2', character_name: 'Ghost' }, names)).toBe('GHOST');
    expect(castingName({ character_name: 'Ghost' }, names)).toBe('GHOST');
  });
});
