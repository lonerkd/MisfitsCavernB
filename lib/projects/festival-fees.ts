// What a project's festival submissions cost: the fees on the tracker, split into what is still to pay
// (a planned submission is not sent yet) and what is committed (sent, however it came out: the fee is gone).
import type { FestivalRow } from '@/lib/supabase/project-hub';

/** The budget line the tracker's total is pushed to; the same name finds it again. */
export const FESTIVAL_FEES_CATEGORY = 'Festival fees';

export interface FestivalFees { total: number; toPay: number; paid: number; counted: number }

export function festivalFees(rows: Pick<FestivalRow, 'fee' | 'status'>[]): FestivalFees {
  let toPay = 0, paid = 0, counted = 0;
  for (const f of rows) {
    if (f.fee === undefined || !Number.isFinite(f.fee) || f.fee < 0) continue;
    counted += 1;
    if (f.status === 'planned') toPay += f.fee; else paid += f.fee;
  }
  return { total: toPay + paid, toPay, paid, counted };
}

/** A submission link only if it is a web address a person can open. */
export function submissionUrl(raw: string): string | undefined {
  const t = raw.trim();
  if (!t) return undefined;
  const withScheme = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(withScheme);
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.toString() : undefined;
  } catch { return undefined; }
}

/** How to bring the budget's festival-fee line(s) to the tracker's total: the first line takes the total,
 *  any duplicate lines (a double push, a hand-made copy) go to zero so the budget never counts the fees
 *  twice, and no line at all means make one. A total of zero is a real answer: the line is zeroed, not
 *  left saying last month's fees. Pure. */
export function festivalFeeLinePlan(
  lines: Array<{ id: string; category: string; amount: number | string }>,
  total: number,
): { create: boolean; update: Array<{ id: string; amount: number }> } {
  const mine = lines.filter((b) => b.category === FESTIVAL_FEES_CATEGORY);
  if (mine.length === 0) return { create: true, update: [] };
  return {
    create: false,
    update: mine
      .map((b, i) => ({ id: b.id, amount: i === 0 ? total : 0 }))
      .filter((u, i) => Number(mine[i].amount) !== u.amount),
  };
}
