import { describe, it, expect } from 'vitest';
import { locationCostPlan, locationSyncDiff, locationCategory, LOCATION_PREFIX } from './location-costs';
import { accountFor } from '@/lib/industry/accounts';

describe('the location cost plan', () => {
  it('one line per priced place, sorted, with the total to the cent', () => {
    const p = locationCostPlan([{ name: 'Warehouse', cost: 1200.5 }, { name: 'Diner', cost: '300' }]);
    expect(p.lines.map((l) => [l.category, l.amount])).toEqual([['Locations · Diner', 300], ['Locations · Warehouse', 1200.5]]);
    expect(p.total).toBe(1500.5);
  });
  it('an unknown or zero cost is listed as unpriced, never written as a zero line', () => {
    const p = locationCostPlan([{ name: 'Beach', cost: null }, { name: 'Roof', cost: 0 }, { name: 'Barn', cost: '' }, { name: 'Pier', cost: 90 }]);
    expect(p.lines.map((l) => l.name)).toEqual(['Pier']);
    expect(p.unpriced).toEqual(['Barn', 'Beach', 'Roof']);
  });
  it('a repeated name counts once, case aside; blanks are skipped', () => {
    const p = locationCostPlan([{ name: 'Diner', cost: 100 }, { name: ' diner ', cost: 999 }, { name: '  ', cost: 5 }]);
    expect(p.lines).toHaveLength(1);
    expect(p.total).toBe(100);
  });
  it('a location line is filed under 2400 Locations by its group, with no override', () => {
    expect(accountFor({ category: locationCategory('Diner'), description: 'Locations' })?.number).toBe(2400);
  });
});

describe('the sync diff', () => {
  const plan = locationCostPlan([{ name: 'Diner', cost: 300 }, { name: 'Pier', cost: 90 }]);
  it('adds, changes and removes only lines the sync owns', () => {
    const d = locationSyncDiff([
      { id: '1', category: 'Locations · Diner', amount: '250' },
      { id: '2', category: 'Locations · Old barn', amount: 10 },
      { id: '3', category: 'Catering', amount: 5000 },
    ], plan);
    expect(d.add.map((l) => l.name)).toEqual(['Pier']);
    expect(d.change).toEqual([{ id: '1', category: 'Locations · Diner', was: 250, amount: 300 }]);
    expect(d.remove.map((r) => r.id)).toEqual(['2']);
    expect(LOCATION_PREFIX).toBe('Locations · ');
  });
  it('is empty when the budget already matches', () => {
    const d = locationSyncDiff(plan.lines.map((l, i) => ({ id: String(i), category: l.category, amount: l.amount })), plan);
    expect(d).toEqual({ add: [], change: [], remove: [] });
  });
});
