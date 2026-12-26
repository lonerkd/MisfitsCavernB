import { describe, it, expect } from 'vitest';
import { cateringDoc } from './catering-print';
import { printHtml } from '@/lib/print/kit';

const plan = (o: Partial<{ headcount: number; mealTime: string; status: 'planned' | 'ordered' | 'delivered'; vendor: string; dietary: string; notes: string; late: boolean }> = {}) =>
  ({ headcount: 40, mealTime: '13:00', status: 'ordered' as const, vendor: 'Harbor Catering', dietary: '3 vegan', notes: 'Truck at the north gate', ...o });

describe('the printed meal plan', () => {
  it('lists each planned day with its meal, vendor and dietary needs', () => {
    const html = printHtml(cateringDoc({ project: 'The Pier', generated: 'd', days: [
      { day: 1, date: '2026-03-02', plan: plan() }, { day: 2, date: '2026-03-03', plan: null },
    ] }));
    for (const s of ['Harbor Catering', '3 vegan', 'Ordered', '13:00', '<dt>Days planned</dt><dd>1 of 2</dd>', '1 shoot day has no meal plan yet.']) expect(html).toContain(s);
    expect(html).not.toContain('2026-03-03</td>');
  });
  it('repeats a missed first-meal deadline, and says when nothing is planned', () => {
    expect(printHtml(cateringDoc({ project: 'P', generated: 'd', days: [{ day: 1, date: null, plan: plan({ late: true }) }] }))).toContain('Ordered (late)');
    const empty = printHtml(cateringDoc({ project: 'P', generated: 'd', days: [{ day: 1, date: '2026-03-02', plan: null }] }));
    expect(empty).toContain('No meal is planned yet.');
  });
  it('escapes what people typed', () => {
    expect(printHtml(cateringDoc({ project: 'P', generated: 'd', days: [{ day: 1, date: null, plan: plan({ notes: '<script>x</script>' }) }] }))).not.toContain('<script>x</script>');
  });
});
