/**
 * Chart of accounts as data (BACKLOG 3.79 (d)). One table of standard budget accounts, each with a fixed number, and a pure helper that
 * files budget lines under them. The numbers never depend on what else is in a budget, so a line's account is the same in every project
 * and every time it is read. They are ours (above the line 1xxx, below 2xxx, after the line 3xxx), not Movie Magic's or the AICP's: the
 * project holds no chart, so a line is filed by its group name (what a budget template writes into the line's description) or, failing
 * that, by its own name. A line that matches nothing is never guessed at: it comes back unmapped, with a warning that says which.
 */

export interface AccountDef {
  /** Stable. Never renumber an account; add a new number instead. */
  number: number;
  name: string;
  /** Above the line: story, producers, direction and cast. */
  above: boolean;
  /** Other spellings that file a line here (compared in lower case, `&` as `and`, punctuation ignored). The name itself always matches. */
  aliases?: readonly string[];
}

export const CHART_OF_ACCOUNTS: readonly AccountDef[] = [
  { number: 1100, name: 'Story and rights', above: true },
  { number: 1200, name: 'Producers', above: true },
  { number: 1300, name: 'Direction', above: true, aliases: ['Director'] },
  { number: 1400, name: 'Cast', above: true },
  { number: 2100, name: 'Crew', above: false },
  { number: 2200, name: 'Art and wardrobe', above: false },
  { number: 2300, name: 'Equipment', above: false },
  { number: 2400, name: 'Locations', above: false },
  { number: 2500, name: 'Transport', above: false },
  { number: 2600, name: 'Catering', above: false },
  { number: 2700, name: 'Visual effects', above: false },
  { number: 2800, name: 'Post-production', above: false },
  { number: 2900, name: 'Music', above: false },
  { number: 3100, name: 'Insurance', above: false },
  { number: 3200, name: 'Delivery', above: false },
  { number: 3900, name: 'Contingency', above: false },
];

const norm = (t: string | null | undefined): string => (t ?? '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();

const BY_KEY = new Map<string, AccountDef>();
for (const a of CHART_OF_ACCOUNTS) for (const n of [a.name, ...(a.aliases ?? [])]) BY_KEY.set(norm(n), a);

/** The account a line belongs to: its group (description) first, then its own name. null when neither is on the chart. */
export function accountFor(line: { category: string; description?: string | null }): AccountDef | null {
  return BY_KEY.get(norm(line.description)) ?? BY_KEY.get(norm(line.category)) ?? null;
}

export interface Sums { planned: number; committed: number; paid: number; left: number }
export interface AccountedLine extends Sums { id: string; category: string; description?: string | null }
export interface AccountGroup<L> { account: AccountDef; lines: L[]; subtotal: Sums }
export interface ChartResult<L> {
  /** Accounts that have at least one line, in account-number order. */
  accounts: AccountGroup<L>[];
  /** Lines that match no account, in their original order. Shown blank, never given a number. */
  unmapped: L[];
  unmappedSubtotal: Sums;
  /** One sentence per unmapped line, for the screen to show. Empty when everything is filed. */
  warnings: string[];
}

const cents = (v: number) => Math.round(v * 100) / 100;
const sums = (rows: Sums[]): Sums => ({
  planned: cents(rows.reduce((n, l) => n + l.planned, 0)), committed: cents(rows.reduce((n, l) => n + l.committed, 0)),
  paid: cents(rows.reduce((n, l) => n + l.paid, 0)), left: cents(rows.reduce((n, l) => n + l.left, 0)),
});

/** Files budget lines under their accounts. The subtotals add up to the budget's own totals, because every line lands in exactly one place. */
export function groupByAccount<L extends AccountedLine>(lines: readonly L[]): ChartResult<L> {
  const filed = new Map<number, L[]>();
  const unmapped: L[] = [];
  for (const l of lines) {
    const a = accountFor(l);
    if (!a) { unmapped.push(l); continue; }
    filed.set(a.number, [...(filed.get(a.number) ?? []), l]);
  }
  const accounts = CHART_OF_ACCOUNTS.filter((a) => filed.has(a.number)).map((account) => {
    const ls = filed.get(account.number)!;
    return { account, lines: ls, subtotal: sums(ls) };
  });
  return {
    accounts, unmapped, unmappedSubtotal: sums(unmapped),
    warnings: unmapped.map((l) => `“${l.category}” is not on the chart of accounts, so it has no account number.`),
  };
}
