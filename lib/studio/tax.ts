// Tax jurisdictions (money slice 4): profiles a project adopts instead of typing rates from memory. A 'tax' profile is a
// percent ON spend — adopted as one of the project's own fringes, so the fringe engine (per-line, capped, database-kept)
// carries it; here it is only estimated, with the fringe engine's own per-line rounding. A 'credit' profile is a percent
// BACK on its basis (the Alberta credit is on labour): computed here on the real lines and written as a negative budget
// line, so the plan shows the money coming back. Pure.

import { fringeOn, lineCost } from './fringes';

export interface TaxProfileLike {
  name: string;
  kind: 'tax' | 'credit';
  basis: 'all_lines' | 'labour';
  percent: number | string;
}

type LineLike = { kind?: string | null; amount: number | string | null; fringe_amount?: number | string | null };

/** The credit a profile earns on a base, to the cent (the fringe engine's rounding). */
export function creditOn(base: number, percent: number | string): number {
  return fringeOn(base, { percent: Number(percent) || 0, cap_per_line: null });
}

/** What a credit profile's basis is worth in these lines: labour profiles count the labour lines only, at their full cost. */
export function creditBase(lines: ReadonlyArray<LineLike>, profile: Pick<TaxProfileLike, 'basis'>): number {
  const rows = profile.basis === 'labour' ? lines.filter((l) => l.kind === 'labour') : lines;
  return rows.reduce((s, l) => s + lineCost(l), 0);
}

/** The credit these lines earn under a profile; 0 for a tax profile, or when nothing is eligible. */
export function creditForLines(lines: ReadonlyArray<LineLike>, profile: TaxProfileLike): number {
  if (profile.kind !== 'credit') return 0;
  return creditOn(creditBase(lines, profile), profile.percent);
}

/**
 * What a tax profile would add if its fringe were applied to every line: each line's fringe rounds on its own, as the
 * database computes it, so the estimate sums per-line figures rather than rounding the total once.
 */
export function estimatedTax(lines: ReadonlyArray<LineLike>, profile: TaxProfileLike): number {
  if (profile.kind !== 'tax') return 0;
  const sum = lines.reduce((s, l) => s + fringeOn(lineCost(l), { percent: Number(profile.percent) || 0, cap_per_line: null }), 0);
  return Math.round(sum * 100) / 100;
}

/** The budget line category a credit is written under, so the sync finds its own line again. */
export const creditCategory = (profileName: string) => `Tax credit · ${profileName}`;
