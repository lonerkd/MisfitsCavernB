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
