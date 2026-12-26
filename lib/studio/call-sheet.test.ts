import { describe, it, expect } from 'vitest';
import { callAgainstGeneral, callFor, castSeedTargets, followGeneralCall, changesBetween, issuedCallFor, issueState, issueTally, sameSnapshot, snapshotOf, toSnapshot } from './call-sheet';

const sheet = {
  shoot_date: '2026-11-03', general_call: '06:00:00', shooting_call: null, estimated_wrap: null,
  location_address: '12 Harbor Rd', weather: null, notes: null,
};
const calls = [
  { crew_user_id: 'u1', character_name: null, call_time: '05:45:00', remarks: 'Bring the slate' },
  { crew_user_id: null, character_name: 'MAYA', call_time: '06:30:00', remarks: null },
];

describe('call sheet snapshots', () => {
  it('match what the database stores, whatever the key order', () => {
    const snap = snapshotOf(sheet, calls);
    // As jsonb comes back: keys in any order.
    const fromDb = toSnapshot({
      cast_calls: { MAYA: { remarks: null, call_time: '06:30:00' } },
      calls: { u1: { remarks: 'Bring the slate', call_time: '05:45:00' } },
      notes: null, weather: null, shoot_date: '2026-11-03', general_call: '06:00:00', shooting_call: null,
      estimated_wrap: null, location_address: '12 Harbor Rd',
    });
    expect(sameSnapshot(snap, fromDb)).toBe(true);
    expect(toSnapshot(null)).toBeNull();
    expect(toSnapshot([])).toBeNull();
  });

  it('a draft, issued, or changed since — and what changed', () => {
    expect(issueState(undefined, [])).toEqual({ status: 'draft' });
    expect(issueState({ ...sheet, version: 0, issued: null }, calls)).toEqual({ status: 'draft' });
    const issued = { ...sheet, version: 2, issued: snapshotOf(sheet, calls) as never };
    expect(issueState(issued, calls)).toEqual({ status: 'issued', version: 2 });
    const moved = [{ ...calls[0] }, { ...calls[1], call_time: '07:00:00' }];
    expect(issueState({ ...issued, location_address: '40 Pier St' }, moved))
      .toEqual({ status: 'changed', version: 2, changes: ['location', '1 call'] });
    expect(changesBetween(snapshotOf(sheet, calls), snapshotOf({ ...sheet, shoot_date: '2026-11-04' }, [])))
      .toEqual(['date', '2 calls']);
  });

  it('finds a person’s call: their own, else a role they play', () => {
    const snap = snapshotOf(sheet, calls);
    expect(callFor(snap, 'u1', ['MAYA'])).toEqual({ call_time: '05:45:00', remarks: 'Bring the slate' });
    expect(callFor(snap, 'u2', ['ZED', 'MAYA'])).toEqual({ call_time: '06:30:00', remarks: null, as: 'MAYA' });
    expect(callFor(snap, 'u3', [])).toBeNull();
    // a call typed in mixed case still reaches the person cast under the character's upper-case name
    const mixed = { ...snap, cast_calls: { 'Dock Boy': { call_time: '07:00:00', remarks: null } } };
    expect(callFor(mixed, 'u9', ['DOCK BOY'])).toEqual({ call_time: '07:00:00', remarks: null, as: 'DOCK BOY' });
  });
});

describe('callFor by character id', () => {
  const base = { shoot_date: null, general_call: null, shooting_call: null, estimated_wrap: null, location_address: null, weather: null, notes: null, calls: {} };
  it('finds a cast call by id after the character was renamed', () => {
    const snap = { ...base, cast_calls: { MAYA: { call_time: '06:30:00', remarks: null } }, cast_by_id: { c1: { call_time: '06:30:00', remarks: null, name: 'MAYA' } } };
    expect(callFor(snap, 'u1', ['MAYA RIVERA'], ['c1'])).toEqual({ call_time: '06:30:00', remarks: null, as: 'MAYA RIVERA' });
  });
  it('falls back to the name on a sheet issued before ids were filed', () => {
    const snap = { ...base, cast_calls: { MAYA: { call_time: '06:30:00', remarks: null } } };
    expect(callFor(snap, 'u1', ['MAYA'], ['c1'])?.as).toBe('MAYA');
  });
  it('does not read an old issued sheet as changed for lacking ids', () => {
    const issued = { ...base, cast_calls: {} };
    expect(sameSnapshot(issued, { ...issued, cast_by_id: {} })).toBe(true);
  });
});

describe('issuedCallFor (one target’s issued call, for the text-it body)', () => {
  const base = { shoot_date: null, general_call: null, shooting_call: null, estimated_wrap: null, location_address: null, weather: null, notes: null, calls: { u1: { call_time: '05:45:00', remarks: null } }, cast_calls: {} };
  it('reads a crew call by user id', () => {
    expect(issuedCallFor(base, { crew_user_id: 'u1' })).toEqual({ call_time: '05:45:00', remarks: null });
    expect(issuedCallFor(base, { crew_user_id: 'u9' })).toBeUndefined();
  });
  it('prefers the snapshot’s cast_by_id over the name filing', () => {
    // The character was renamed after issuing: the name filing holds the old name, the id filing still finds the call.
    const snap = { ...base, cast_calls: { MAYA: { call_time: '07:00:00', remarks: 'by name' } }, cast_by_id: { c1: { call_time: '06:30:00', remarks: null, name: 'MAYA' } } };
    expect(issuedCallFor(snap, { character_id: 'c1', character_name: 'MAYA RIVERA' })).toEqual({ call_time: '06:30:00', remarks: null, name: 'MAYA' });
  });
  it('falls back to the name filing on a sheet issued before cast_by_id', () => {
    const snap = { ...base, cast_calls: { MAYA: { call_time: '07:00:00', remarks: null } } };
    expect(issuedCallFor(snap, { character_id: 'c1', character_name: 'MAYA' })).toEqual({ call_time: '07:00:00', remarks: null });
  });
});

describe('issueTally', () => {
  it('counts issued, draft and changed days', () => {
    expect(issueTally([{ status: 'draft' }, { status: 'issued', version: 1 }, { status: 'issued', version: 2 }, { status: 'changed', version: 1, changes: ['call'] }]))
      .toEqual({ issued: 2, draft: 1, changed: 1 });
    expect(issueTally([])).toEqual({ issued: 0, draft: 0, changed: 0 });
  });
});

describe('castSeedTargets', () => {
  const cast = [{ id: 'a', name: 'ANNA' }, { id: 'b', name: 'BO' }];
  it('starts every speaking cast member without a call on the general call', () => {
    expect(castSeedTargets(cast, '07:00', (id) => id === 'b')).toEqual([{ character_id: 'a', character_name: 'ANNA' }]);
  });
  it('seeds nobody without a general call', () => {
    expect(castSeedTargets(cast, null, () => false)).toEqual([]);
    expect(castSeedTargets(cast, '', () => false)).toEqual([]);
  });
});

describe('the general call and a person’s own call (owner, 2026-12-26)', () => {
  it('reads a cast call as on the general call, earlier, or later', () => {
    expect(callAgainstGeneral('07:00:00', null)).toBe('general');
    expect(callAgainstGeneral('07:00:00', '07:00')).toBe('general');
    expect(callAgainstGeneral('07:00', '05:30:00')).toBe('earlier');
    expect(callAgainstGeneral('07:00', '08:15')).toBe('later');
  });
  it('moves the cast on the general call with it, and leaves an earlier call and the crew alone', () => {
    const calls = [
      { id: 'a', character_id: 'maya', call_time: '07:00:00' },
      { id: 'b', character_id: 'ben', call_time: '05:30:00' },
      { id: 'c', character_id: null, call_time: '07:00:00' },
    ];
    expect(followGeneralCall(calls, '07:00:00', '08:00').map((c) => c.id)).toEqual(['a']);
    expect(followGeneralCall(calls, '07:00', '07:00:00')).toEqual([]);
    expect(followGeneralCall(calls, null, '08:00')).toEqual([]);
  });
});
