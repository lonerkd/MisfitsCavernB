// The printed meal plan: one row per shoot day that has a plan, for the person who orders the food. Built on the print kit. Pure.
import type { PrintDoc } from '@/lib/print/kit';

export interface MealPrintRow {
  day: number;
  date: string | null;
  headcount: number;
  mealTime: string;
  status: 'planned' | 'ordered' | 'delivered';
  vendor: string;
  dietary: string;
  notes: string;
  /** The first-meal deadline was missed (the screen says so; the print repeats it). */
  late?: boolean;
}

export interface CateringPrintInput {
  project: string;
  accent?: string | null;
  logo?: string | null;
  /** Every dated shoot day, in date order, with its plan when it has one. */
  days: Array<{ day: number; date: string | null; plan: Omit<MealPrintRow, 'day' | 'date'> | null }>;
  generated: string;
}

const STATUS = { planned: 'Planned', ordered: 'Ordered', delivered: 'Delivered' } as const;

export function cateringDoc(i: CateringPrintInput): PrintDoc {
  const planned = i.days.filter((d) => d.plan);
  const heads = planned.reduce((t, d) => t + (d.plan?.headcount ?? 0), 0);
  const missing = i.days.length - planned.length;
  return {
    title: 'Catering and meals',
    kind: i.project,
    accent: i.accent, logo: i.logo,
    meta: [['Days planned', `${planned.length} of ${i.days.length}`], ['Meals', planned.length ? heads : null]],
    blocks: [
      {
        type: 'table',
        columns: [
          { key: 'day', label: 'Day', width: '7%' }, { key: 'date', label: 'Date', width: '12%' },
          { key: 'headcount', label: 'People', width: '8%' }, { key: 'mealTime', label: 'Meal', width: '8%' },
          { key: 'status', label: 'Status', width: '10%' }, { key: 'vendor', label: 'Vendor' },
          { key: 'dietary', label: 'Dietary' }, { key: 'notes', label: 'Notes' },
        ],
        rows: planned.map((d) => ({
          day: d.day, date: d.date ?? '', headcount: d.plan!.headcount, mealTime: d.plan!.mealTime || '',
          status: STATUS[d.plan!.status] + (d.plan!.late ? ' (late)' : ''),
          vendor: d.plan!.vendor, dietary: d.plan!.dietary, notes: d.plan!.notes,
        })),
        empty: 'No meal is planned yet.',
      },
      ...(missing > 0 ? [{ type: 'note' as const, text: `${missing} shoot day${missing === 1 ? ' has' : 's have'} no meal plan yet.`, tone: 'warn' as const }] : []),
    ],
    footer: i.project,
    generated: i.generated,
  };
}
