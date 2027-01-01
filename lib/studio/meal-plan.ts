// What the call sheet already says about a day's meals: how many are called, and when the first meal falls due.
// The meal plan starts from these instead of a typed number, and says so when the plan and the sheet part ways.

import { INDUSTRY_RULES, mealDueBy } from '@/lib/industry/rules';
import { sheetOfDay, type DayRef } from '@/lib/film/on-day';

export interface SheetCall { call_sheet_id: string; character_id?: string | null; character_name?: string | null; crew_user_id?: string | null }
export interface SheetLite { id: string; shoot_day: number; shoot_day_id?: string | null; general_call: string | null }
export interface MealSuggestion { headcount: number; mealTime: string; generalCall: string | null }

/** When the first meal falls due after the general call, by the production's rule; null when the call time is not a clock time. */
export function firstMealBy(generalCall: string | null | undefined, afterHours: number = INDUSTRY_RULES.mealAfterHours): string | null {
  const m = /^\s*(\d{1,2}):(\d{2})/.exec(generalCall ?? '');
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return mealDueBy(`${m[1]}:${m[2]}`, afterHours);
}

/**
 * Whether a saved meal time ("13:30", "1:30 pm") falls after the first-meal deadline; the deadline itself is on time.
 * Clock times carry no date, so one up to six hours before the call reads as before it, and anything else as after it.
 * Text that is not a time says nothing.
 */
export function mealIsLate(mealTime: string | null | undefined, generalCall: string | null | undefined, afterHours: number = INDUSTRY_RULES.mealAfterHours): boolean {
  const meal = /^\s*(\d{1,2}):(\d{2})\s*(?:([ap])\.?m\.?)?\s*$/i.exec(mealTime ?? '');
  const call = /^\s*(\d{1,2}):(\d{2})/.exec(generalCall ?? '');
  if (!meal || !call || !firstMealBy(generalCall, afterHours)) return false;
  const half = meal[3]?.toLowerCase();
  const hour = half ? (Number(meal[1]) % 12) + (half === 'p' ? 12 : 0) : Number(meal[1]);
  if (Number(meal[1]) > (half ? 12 : 23) || Number(meal[2]) > 59) return false;
  const since = (hour * 60 + Number(meal[2]) - (Number(call[1]) * 60 + Number(call[2])) + 1440) % 1440;
  return since > afterHours * 60 && since < 18 * 60;
}

/** People called on the day's sheet: each cast character and each crew member once, however many calls name them. */
export function mealSuggestion(day: number | DayRef, sheets: readonly SheetLite[], calls: readonly SheetCall[], afterHours?: number): MealSuggestion | null {
  const sheet = sheetOfDay(sheets, day);
  if (!sheet) return null;
  const who = new Set<string>();
  for (const c of calls) {
    if (c.call_sheet_id !== sheet.id) continue;
    const key = c.crew_user_id ? `u:${c.crew_user_id}` : c.character_id ? `c:${c.character_id}` : c.character_name ? `n:${c.character_name.trim().toUpperCase()}` : '';
    if (key) who.add(key);
  }
  if (who.size === 0) return null;
  return { headcount: who.size, mealTime: firstMealBy(sheet.general_call, afterHours) ?? '', generalCall: sheet.general_call };
}
