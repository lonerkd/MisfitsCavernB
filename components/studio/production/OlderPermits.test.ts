import { describe, expect, it } from 'vitest';
import { permitAsDocument, sameAsCopy } from './OlderPermits';

const places = [{ id: 'loc-1', name: 'Pier 9' }];

describe('permitAsDocument', () => {
  it('keeps the old entry as a permit document, linked to its place by name', () => {
    expect(permitAsDocument({ location: ' pier 9 ', permitType: 'Film permit', issuedBy: 'City film office', expiry: '2027-01-31', status: 'approved' }, places))
      .toEqual({ kind: 'permit', title: 'Film permit — pier 9', status: 'done', location_id: 'loc-1', party: 'City film office', expires_on: '2027-01-31' });
  });
  it('a pending entry stays pending; a blank type, issuer or bad date are left out, an unknown place is not linked', () => {
    expect(permitAsDocument({ location: 'Rooftop', permitType: '', issuedBy: ' ', expiry: 'soon', status: 'pending' }, places))
      .toEqual({ kind: 'permit', title: 'Permit — Rooftop', status: 'pending', location_id: null, party: null, expires_on: null });
  });
  it('an entry for a room links to its place, unless the room is a place of its own', () => {
    const rooms = [{ id: 'loc-2', name: 'MILL' }, { id: 'loc-3', name: 'MILL - CELLAR' }];
    expect(permitAsDocument({ location: 'Mill - Loft', permitType: '', issuedBy: '', expiry: '', status: 'pending' }, rooms).location_id).toBe('loc-2');
    expect(permitAsDocument({ location: 'Mill - Cellar', permitType: '', issuedBy: '', expiry: '', status: 'pending' }, rooms).location_id).toBe('loc-3');
  });
  it('an expired entry counts as granted; its end date shows that it has run out', () => {
    expect(permitAsDocument({ location: 'Pier 9', permitType: 'Film permit', issuedBy: '', expiry: '2025-01-01', status: 'expired' }, places).status).toBe('done');
  });
  it('an entry already copied is found again by title, place and end date, so a second run links instead of copying', () => {
    const fields = permitAsDocument({ location: 'Pier 9', permitType: 'Film permit', issuedBy: '', expiry: '2027-01-31', status: 'approved' }, places);
    expect(sameAsCopy({ title: 'Film permit — Pier 9', location_id: 'loc-1', expires_on: '2027-01-31' }, fields)).toBe(true);
    expect(sameAsCopy({ title: 'Film permit — Pier 9', location_id: 'loc-1', expires_on: null }, fields)).toBe(false);
  });
});

describe('a permit entry already linked to its place', () => {
  it('copies with the place it links to, even when its text names another', () => {
    const two = [...places, { id: 'loc-2', name: 'Rooftop' }];
    expect(permitAsDocument({ location: 'Pier 9', location_id: 'loc-2', permitType: 'Film permit', issuedBy: '', expiry: '', status: 'pending' }, two).location_id).toBe('loc-2');
  });
  it('falls back to the name when the linked place is gone', () => {
    expect(permitAsDocument({ location: 'Pier 9', location_id: 'gone', permitType: '', issuedBy: '', expiry: '', status: 'pending' }, places).location_id).toBe('loc-1');
  });
});
