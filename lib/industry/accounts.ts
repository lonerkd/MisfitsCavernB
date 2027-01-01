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

/**
 * A project's own say over the chart, stored in `projects.settings.accountOverrides` (owner only): a line's id → the account number the
 * owner filed it under. Precedence, first that applies: 1) the line's override, when it names an account on the chart; 2) the chart's
 * default by the line's group (description); 3) the default by the line's own name; 4) no account, with a warning. Dropping the entry is
 * the reset. An override naming a number that is not on the chart is ignored, never guessed at.
 */
export type AccountOverrides = Readonly<Record<string, number>>;

const BY_NUMBER = new Map(CHART_OF_ACCOUNTS.map((a) => [a.number, a]));

/** Reads what the settings hold: only string keys with a number that is on the chart survive. */
export function parseOverrides(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, n] of Object.entries(raw as Record<string, unknown>)) if (typeof n === 'number' && BY_NUMBER.has(n)) out[id] = n;
  return out;
}
export const withOverride = (o: AccountOverrides, id: string, number: number): Record<string, number> => (BY_NUMBER.has(number) ? { ...o, [id]: number } : { ...o });
export const withoutOverride = (o: AccountOverrides, id: string): Record<string, number> => { const { [id]: _gone, ...rest } = o; return rest; };
/** Drops overrides of lines that are gone, so deleted lines do not pile up in the settings. */
export const pruneOverrides = (o: AccountOverrides, ids: readonly string[]): Record<string, number> => Object.fromEntries(Object.entries(o).filter(([id]) => ids.includes(id)));

/** The account a line belongs to by default: its group (description) first, then its own name. null when neither is on the chart. */
export function accountFor(line: { category: string; description?: string | null }): AccountDef | null {
  return BY_KEY.get(norm(line.description)) ?? BY_KEY.get(norm(line.category)) ?? null;
}

/** The account every line is filed under (null = none, never a guess), by the precedence above. The one resolver the screen, print and exports share. */
export function accountsByLine(lines: readonly Pick<AccountedLine, 'id' | 'category' | 'description'>[], overrides?: AccountOverrides | null): Map<string, AccountDef | null> {
  const out = new Map<string, AccountDef | null>();
  for (const l of lines) out.set(l.id, (overrides ? BY_NUMBER.get(overrides[l.id] as number) : undefined) ?? accountFor(l));
  return out;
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
  /** Ids of the lines filed by an override (so the screen can offer a reset). */
  overridden: string[];
}

const cents = (v: number) => Math.round(v * 100) / 100;
const sums = (rows: Sums[]): Sums => ({
  planned: cents(rows.reduce((n, l) => n + l.planned, 0)), committed: cents(rows.reduce((n, l) => n + l.committed, 0)),
  paid: cents(rows.reduce((n, l) => n + l.paid, 0)), left: cents(rows.reduce((n, l) => n + l.left, 0)),
});

/** Files budget lines under their accounts. The subtotals add up to the budget's own totals, because every line lands in exactly one place. */
export function groupByAccount<L extends AccountedLine>(lines: readonly L[], overrides?: AccountOverrides | null): ChartResult<L> {
  const filed = new Map<number, L[]>();
  const unmapped: L[] = [];
  const overridden: string[] = [];
  for (const l of lines) {
    const forced = overrides ? BY_NUMBER.get(overrides[l.id] as number) : undefined;
    if (forced) overridden.push(l.id);
    const a = forced ?? accountFor(l);
    if (!a) { unmapped.push(l); continue; }
    filed.set(a.number, [...(filed.get(a.number) ?? []), l]);
  }
  const accounts = CHART_OF_ACCOUNTS.filter((a) => filed.has(a.number)).map((account) => {
    const ls = filed.get(account.number)!;
    return { account, lines: ls, subtotal: sums(ls) };
  });
  return {
    accounts, unmapped, unmappedSubtotal: sums(unmapped),
    overridden,
    warnings: unmapped.map((l) => `“${l.category}” is not on the chart of accounts, so it has no account number.`),
  };
}

/** The one sentence an export or a print gives for lines with no account; null when there are none. */
export function noAccountWarning(names: readonly string[]): string | null {
  if (!names.length) return null;
  return `${names.length} ${names.length === 1 ? 'line has' : 'lines have'} no account: ${names.join(', ')}.`;
}

/** A contract line as the chart files it (contract_lines): its own account number, else its budget line's. */
export interface ContractLineForChart { id: string; amount: number; budget_item_id: string | null; account_number: number | null }

/**
 * The account a contract line is filed under: the number the line names when it is on the chart, else the account of the
 * budget line it draws on (the chart's default, with the project's overrides), else none. Never a guess: an unknown number
 * and a line with no budget line are both null.
 */
export function contractLineAccount(line: Pick<ContractLineForChart, 'budget_item_id' | 'account_number'>, byLine: ReadonlyMap<string, AccountDef | null>): AccountDef | null {
  if (line.account_number != null) return BY_NUMBER.get(line.account_number) ?? null;
  return line.budget_item_id ? byLine.get(line.budget_item_id) ?? null : null;
}

/** What a project's contracts commit on each account (account number → total), and what is filed under none. */
export function contractTotalsByAccount(lines: readonly ContractLineForChart[], byLine: ReadonlyMap<string, AccountDef | null>): { byAccount: Map<number, number>; unfiled: number } {
  const byAccount = new Map<number, number>();
  let unfiled = 0;
  for (const l of lines) {
    const a = contractLineAccount(l, byLine);
    if (a) byAccount.set(a.number, cents((byAccount.get(a.number) ?? 0) + l.amount));
    else unfiled = cents(unfiled + l.amount);
  }
  return { byAccount, unfiled };
}

/** Whether a number is an account on the chart (what a contract line's own number must be). */
export const isChartAccount = (n: number): boolean => BY_NUMBER.has(n);
