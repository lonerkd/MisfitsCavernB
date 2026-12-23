import { describe, it, expect } from 'vitest';
import { describeCatalogueChange } from './audit';

describe('describeCatalogueChange', () => {
  it('reads an add, a change and a removal as sentences', () => {
    expect(describeCatalogueChange({ op: 'insert', key: 'Gaffer', changed: [] })).toBe('Added “Gaffer”');
    expect(describeCatalogueChange({ op: 'update', key: 'Gaffer', changed: ['color', 'position'] })).toBe('Changed color, position on “Gaffer”');
    expect(describeCatalogueChange({ op: 'delete', key: 'Gaffer', changed: [] })).toBe('Removed “Gaffer”');
  });
});
