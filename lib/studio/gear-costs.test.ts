import { describe, it, expect } from 'vitest';
import { gearCostPlan, gearSyncDiff, gearCategory, GEAR_PREFIX } from './gear-costs';
import { accountFor } from '@/lib/industry/accounts';

describe('the equipment cost plan', () => {
  it('one line per priced item, sorted, with the total to the cent', () => {
    const p = gearCostPlan([{ name: 'Camera kit', cost: 1200.5 }, { name: 'Light kit', cost: '300' }]);
    expect(p.lines.map((l) => [l.category, l.amount])).toEqual([['Equipment · Camera kit', 1200.5], ['Equipment · Light kit', 300]]);
    expect(p.total).toBe(1500.5);
  });
  it('an unknown or zero cost is listed as unpriced, never written as a zero line', () => {
    const p = gearCostPlan([{ name: 'Dolly', cost: null }, { name: 'Gimbal', cost: 0 }, { name: 'Mic', cost: '' }, { name: 'Tripod', cost: 90 }]);
    expect(p.lines.map((l) => l.name)).toEqual(['Tripod']);
    expect(p.unpriced).toEqual(['Dolly', 'Gimbal', 'Mic']);
  });
  it('a repeated name counts once, case aside; blanks are skipped', () => {
    const p = gearCostPlan([{ name: 'Light kit', cost: 100 }, { name: ' light kit ', cost: 999 }, { name: '  ', cost: 5 }]);
    expect(p.lines).toHaveLength(1);
    expect(p.total).toBe(100);
  });
  it('an equipment line is filed under 2300 Equipment by its group, with no override', () => {
    expect(accountFor({ category: gearCategory('Light kit'), description: 'Equipment' })?.number).toBe(2300);
  });
});

describe('the sync diff', () => {
  const plan = gearCostPlan([{ name: 'Light kit', cost: 300 }, { name: 'Tripod', cost: 90 }]);
  it('adds, changes and removes only lines the sync owns', () => {
    const d = gearSyncDiff([
      { id: '1', category: 'Equipment · Light kit', amount: '250' },
      { id: '2', category: 'Equipment · Old barn', amount: 10 },
      { id: '3', category: 'Catering', amount: 5000 },
    ], plan);
    expect(d.add.map((l) => l.name)).toEqual(['Tripod']);
    expect(d.change).toEqual([{ id: '1', category: 'Equipment · Light kit', was: 250, amount: 300 }]);
    expect(d.remove.map((r) => r.id)).toEqual(['2']);
    expect(GEAR_PREFIX).toBe('Equipment · ');
  });
  it('is empty when the budget already matches', () => {
    const d = gearSyncDiff(plan.lines.map((l, i) => ({ id: String(i), category: l.category, amount: l.amount })), plan);
    expect(d).toEqual({ add: [], change: [], remove: [] });
  });
});
