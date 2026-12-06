// The money and rights around a film that are not budget lines: who is financing it, which insurance policies are
// bound and when they end, and who is selling or distributing it. Owner-only lists on the project's settings
// (like the festival tracker), so nothing here is a record crew can see or write.
import type { ProjectSettings } from '@/lib/types/settings';

export const DEAL_KINDS = ['financing', 'insurance', 'distribution'] as const;
export type DealKind = (typeof DEAL_KINDS)[number];

export interface Deal { id: string; party: string; status: string; amount?: number; date?: string; notes?: string }

export const DEAL_STATUSES: Record<DealKind, readonly string[]> = {
  financing: ['pursuing', 'committed', 'received', 'declined'],
  insurance: ['quoted', 'bound', 'expired'],
  distribution: ['pitched', 'offer', 'signed', 'declined'],
};

/** What each list is called, what its party and date mean, and an example for the field. */
export const DEAL_COPY: Record<DealKind, { title: string; party: string; date: string; example: string; empty: string }> = {
  financing: { title: 'Financing', party: 'Investor, grant or deferral', date: 'Money due', example: 'Telefilm grant', empty: 'No financing tracked yet' },
  insurance: { title: 'Insurance policies', party: 'Policy and insurer', date: 'Expires', example: 'Production package, Aviva', empty: 'No policies tracked yet' },
  distribution: { title: 'Distribution and sales', party: 'Distributor or sales agent', date: 'Answer by', example: 'Mongrel Media, Canada', empty: 'No distributors tracked yet' },
};

const DAY = 86_400_000;
const dayNumber = (iso: string): number | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY) : null;
};

/** One list, read defensively: anything malformed is skipped, an unknown status is dropped with its row. */
export function dealList(settings: ProjectSettings | null | undefined, kind: DealKind): Deal[] {
  const raw: unknown = settings?.deals?.[kind];
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((d): Deal[] => {
    if (!d || typeof d !== 'object') return [];
    if (typeof d.id !== 'string' || typeof d.party !== 'string' || !DEAL_STATUSES[kind].includes(d.status)) return [];
    return [{
      id: d.id, party: d.party, status: d.status,
      ...(typeof d.amount === 'number' && Number.isFinite(d.amount) && d.amount >= 0 ? { amount: d.amount } : {}),
      ...(typeof d.date === 'string' && d.date ? { date: d.date } : {}),
      ...(typeof d.notes === 'string' && d.notes ? { notes: d.notes } : {}),
    }];
  });
}

/** Money that is promised or in: financing that is committed or received. */
export function financingTotal(list: Deal[]): { secured: number; received: number } {
  let secured = 0, received = 0;
  for (const d of list) {
    if (d.amount === undefined) continue;
    if (d.status === 'committed' || d.status === 'received') secured += d.amount;
    if (d.status === 'received') received += d.amount;
  }
  return { secured, received };
}

/** A line to put beside a deal when its date needs attention: a bound policy running out, an offer waiting on an answer. */
export function dealWatch(kind: DealKind, d: Pick<Deal, 'status' | 'date'>, today: Date = new Date()): { text: string; warn: boolean } | null {
  if (!d.date) return null;
  const due = dayNumber(d.date);
  if (due === null) return null;
  const left = due - Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / DAY);
  const live = (kind === 'insurance' && d.status === 'bound') || (kind === 'distribution' && d.status === 'offer') || (kind === 'financing' && d.status === 'committed');
  if (!live) return null;
  const verb = kind === 'insurance' ? 'expires' : kind === 'distribution' ? 'answer due' : 'due';
  if (left < 0) return { text: `${verb} ${-left} day${left === -1 ? '' : 's'} ago`, warn: true };
  if (left === 0) return { text: `${verb} today`, warn: true };
  return { text: `${verb} in ${left} day${left === 1 ? '' : 's'}`, warn: left <= 30 };
}
