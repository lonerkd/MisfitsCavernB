import { describe, expect, it } from 'vitest';
import { CONTROL_KEYS } from './routes';
import { assignKeys, deckKeyForEvent, FIND_ALIAS_KEY, SLOT_KEYS } from './slots';

describe('assignKeys (contextual zone controls only)', () => {
  it('gives a slotted action its slot key wherever it sits', () => {
    expect(assignKeys([{ slot: 'create' }])).toEqual(['q']);
    expect(assignKeys([{}, {}, { slot: 'create' }])).toEqual(['r', 't', 'q']);
    expect(assignKeys([{ slot: 'people' }, {}, {}])).toEqual(['y', 'q', 'r']);
  });

  it('fills unslotted controls with the keys no slot claimed, in order', () => {
    expect(assignKeys([{}, {}, {}])).toEqual(['q', 'r', 't']);
  });

  it('lets the first claimant keep a slot key and sends a second to the free keys', () => {
    expect(assignKeys([{ slot: 'create' }, { slot: 'create' }])).toEqual(['q', 'r']);
  });

  it('runs out of keys gracefully', () => {
    const many = Array.from({ length: CONTROL_KEYS.length + 2 }, () => ({}));
    const keys = assignKeys(many);
    expect(keys.slice(-2)).toEqual([undefined, undefined]);
    expect(new Set(keys.filter(Boolean)).size).toBe(CONTROL_KEYS.length);
  });

  it('keeps every slot on a real contextual key, one key per slot, never an island verb', () => {
    const keys = Object.values(SLOT_KEYS);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(CONTROL_KEYS).toContain(k);
    // W is the Map, ~ search, P project, O undo: never handed to a control.
    for (const verb of ['w', '~', 'p', 'o', 'e']) expect(CONTROL_KEYS).not.toContain(verb);
    expect(FIND_ALIAS_KEY).toBe('e');
  });
});

describe('deckKeyForEvent', () => {
  it('reads the physical backquote key as ~, shifted or not, whatever character the layout reports', () => {
    expect(deckKeyForEvent({ code: 'Backquote', key: '`' })).toBe('~');
    expect(deckKeyForEvent({ code: 'Backquote', key: '~' })).toBe('~');
    expect(deckKeyForEvent({ code: 'Backquote', key: '§' })).toBe('~');
    expect(deckKeyForEvent({ key: '`' })).toBe('~');
    expect(deckKeyForEvent({ code: 'KeyE', key: 'E' })).toBe('e');
  });
});
