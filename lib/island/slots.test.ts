import { describe, expect, it } from 'vitest';
import { CONTROL_KEYS } from './routes';
import { assignDeckKeys, assignKeys, deckKeyForEvent, SLOT_KEYS } from './slots';

describe('assignKeys (contextual zone controls only, 1–9 verb grammar)', () => {
  it('gives a verb-slotted action its grammar digit wherever it sits', () => {
    expect(assignKeys([{ slot: 'create' }])).toEqual(['1']);
    expect(assignKeys([{}, {}, { slot: 'create' }])).toEqual(['2', '3', '1']);
    expect(assignKeys([{ slot: 'people' }, {}, {}])).toEqual(['5', '1', '2']);
    expect(assignKeys([{ slot: 'open' }])).toEqual(['2']);
  });

  it('fills unslotted controls with the digits no verb claimed, in order', () => {
    expect(assignKeys([{}, {}, {}])).toEqual(['1', '2', '3']);
  });

  it('lets the first claimant keep a digit and sends a second to the free digits', () => {
    expect(assignKeys([{ slot: 'create' }, { slot: 'create' }])).toEqual(['1', '2']);
  });

  it('overflows past nine onto the Shift row, then runs out gracefully', () => {
    const many = Array.from({ length: CONTROL_KEYS.length * 2 + 2 }, () => ({}));
    const keys = assignKeys(many);
    expect(keys.slice(0, 9)).toEqual([...CONTROL_KEYS]);
    expect(keys[9]).toBe('⇧1');
    expect(keys.slice(-2)).toEqual([undefined, undefined]);
    const deck = assignDeckKeys(many);
    expect(deck[9]).toEqual({ key: '1', shift: true });
  });

  it('honours a rebound grammar', () => {
    const verbKeys = { ...SLOT_KEYS, create: '9', more: '1' };
    expect(assignKeys([{ slot: 'create' }, { slot: 'more' }], verbKeys)).toEqual(['9', '1']);
  });

  it('keeps every verb on a real digit, one digit per verb, never an island verb or app key', () => {
    const keys = Object.values(SLOT_KEYS);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(CONTROL_KEYS).toContain(k);
    // Tab project, Q–P apps, ~ search, 0 Map, Z undo: never handed to a control.
    for (const verb of ['tab', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '~', '0', 'z']) {
      expect(CONTROL_KEYS).not.toContain(verb);
    }
  });
});

describe('deckKeyForEvent', () => {
  it('reads the physical backquote key as ~, shifted or not, whatever character the layout reports', () => {
    expect(deckKeyForEvent({ code: 'Backquote', key: '`' })).toBe('~');
    expect(deckKeyForEvent({ code: 'Backquote', key: '~' })).toBe('~');
    expect(deckKeyForEvent({ code: 'Backquote', key: '§' })).toBe('~');
    expect(deckKeyForEvent({ key: '`' })).toBe('~');
  });

  it('reads shifted digits by their physical key, so Shift+1–9 is reachable', () => {
    expect(deckKeyForEvent({ code: 'Digit1', key: '!' })).toBe('1');
    expect(deckKeyForEvent({ code: 'Digit0', key: ')' })).toBe('0');
    expect(deckKeyForEvent({ code: 'KeyE', key: 'E' })).toBe('e');
    expect(deckKeyForEvent({ key: 'Tab' })).toBe('tab');
  });
});
