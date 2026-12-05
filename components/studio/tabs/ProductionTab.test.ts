import { describe, expect, it } from 'vitest';
import { PRODUCTION_VIEWS } from '@/lib/os/progress';
import { FINISH_STEPS } from '@/lib/os/finish';
import { GROUPS, VIEWS } from './ProductionTab';

describe('the Production tab’s tool list', () => {
  it('has a chip for every production view, once', () => {
    expect(VIEWS.map((v) => v.id).sort()).toEqual([...PRODUCTION_VIEWS].sort());
  });
  it('files every tool under a group that is shown, and no group is empty', () => {
    for (const v of VIEWS) expect(GROUPS).toContain(v.group);
    for (const g of GROUPS) expect(VIEWS.some((v) => v.group === g)).toBe(true);
  });
  it('keeps each group a scannable size', () => {
    for (const g of GROUPS) expect(VIEWS.filter((v) => v.group === g).length).toBeLessThanOrEqual(10);
  });
  it('names the groups in the order of the job', () => {
    expect([...GROUPS]).toEqual(['Story & planning', 'Prep · plan', 'Prep · places & people', 'Prep · departments', 'Shoot · the day', 'Shoot · logs', 'After the shoot', 'Office']);
  });
  it('lists the tools in the order of the job, a group at a time', () => {
    const order = VIEWS.map((v) => GROUPS.indexOf(v.group));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });
  it('files every Production view a finishing-path step opens under After the shoot', () => {
    const opened = Object.values(FINISH_STEPS).flatMap((d) => (d.place && d.place.kind === 'studio' && d.place.tab === 'production' && d.place.view ? [d.place.view] : []));
    expect(opened.length).toBeGreaterThan(0);
    for (const id of opened) expect(VIEWS.find((v) => v.id === id)?.group).toBe('After the shoot');
  });
});
