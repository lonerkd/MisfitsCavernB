// What the Changes page's "Waiting for review" section shows (BACKLOG 3.88 slice 12; build pack 10-13, 3.3). Pure: the
// section hands over the sandboxes and changes the API returned, and gets back the groups, who made each one and each
// change as a plain sentence, with the fields it moves. A reviewer reads "Add an item: Opening scene", never a table name.
import { columnWord, kindWord } from './columns';

export interface ReviewSandbox {
  id: string; owner_id: string; agent_id: string | null; name: string; state: string; shared: boolean;
  submitted_at: string | null; updated_at: string; counts: { staged: number; conflict: number; applied: number };
}
export interface ReviewChange {
  id: number; table: string; row_id: string; op: string; status: string;
  patch: unknown; base?: unknown; conflict: unknown; row_scoped?: boolean;
}
export interface FieldMove { field: string; before: string | null; after: string | null; hidden: boolean }
export interface ConflictField { field: string; base: string | null; now: string | null; yours: string | null }

/** Waiting for review: anyone's, submitted. Shared drafts: someone else's, open and shared, read-only here. */
export function reviewGroups<T extends ReviewSandbox>(items: readonly T[], me: string | null): { waiting: T[]; drafts: T[] } {
  const byNewest = (a: T, b: T) => (b.submitted_at ?? b.updated_at).localeCompare(a.submitted_at ?? a.updated_at);
  return {
    waiting: items.filter((s) => s.state === 'in_review').sort(byNewest),
    drafts: items.filter((s) => s.state === 'open' && s.shared && s.owner_id !== me).sort(byNewest),
  };
}

/** Who made it: "Notes bot, for Jordan" for an agent's, the person's name for their own. */
export function madeBy(s: Pick<ReviewSandbox, 'owner_id' | 'agent_id'>, people: ReadonlyMap<string, string>, agents: ReadonlyMap<string, string>): string {
  const person = people.get(s.owner_id) ?? 'Someone';
  if (!s.agent_id) return person;
  return `${agents.get(s.agent_id) ?? 'An agent'}, for ${person}`;
}

/** "3 changes", and "1 needs attention" when any is in conflict. */
export function countLine(c: ReviewSandbox['counts']): string {
  const n = c.staged + c.conflict + c.applied;
  const base = `${n} change${n === 1 ? '' : 's'}`;
  return c.conflict ? `${base}, ${c.conflict} need${c.conflict === 1 ? 's' : ''} attention` : base;
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});
/** A value as a reviewer reads it: text as is, anything else as compact JSON, cut to 120 characters. */
export function shown(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return s.length > 120 ? `${s.slice(0, 119)}…` : s;
}
const article = (w: string) => (/^[aeiou]/i.test(w) ? 'an' : 'a');

/** The sandbox registry's words for a row, where the event log's differ (a Library note is not a file). */
const REVIEW_KIND: Record<string, string> = { media: 'Library item', mood_board_items: 'board card' };

/** A row's own name, where it has one: an item's label, a board's or an element's name, a Library item's title. */
function nameOf(o: Record<string, unknown>): string | null {
  for (const k of ['label', 'name', 'title']) { const v = o[k]; if (typeof v === 'string' && v.trim()) return v.trim(); }
  return null;
}

/** One change as a sentence: "Add an item: Opening scene", "Change the label of an item", "Remove a link". */
export function changeSentence(c: Pick<ReviewChange, 'table' | 'op' | 'patch' | 'base' | 'row_scoped'>): string {
  const kind = REVIEW_KIND[c.table] ?? kindWord(c.table);
  const patch = obj(c.patch);
  if (c.op === 'insert') {
    const name = c.row_scoped ? null : nameOf(patch);
    const label = name ? `: ${name}` : '';
    return `Add ${article(kind)} ${kind}${label}`;
  }
  if (c.op === 'delete') return `Remove ${article(kind)} ${kind}`;
  const fields = [...new Set(Object.keys(patch).map((k) => columnWord(c.table, k)))];
  const was = nameOf(obj(c.base));
  const named = was ? `“${was}”` : `${article(kind)} ${kind}`;
  if (!fields.length) return `Change ${named}`;
  const list = fields.length === 1 ? fields[0] : `${fields.slice(0, -1).join(', ')} and ${fields[fields.length - 1]}`;
  return `Change the ${list} of ${named}`;
}

/** The fields an update moves, before and after. A row-scoped table's values stay back (Π18): only its field names show. */
export function fieldMoves(c: Pick<ReviewChange, 'table' | 'op' | 'patch' | 'base'>, rowScoped = false): FieldMove[] {
  if (c.op !== 'update') return [];
  const patch = obj(c.patch);
  const base = obj(c.base);
  // Columns that share a word (a card's x and y are its position) read as one move with both values.
  const out = new Map<string, { before: unknown[]; after: unknown[] }>();
  for (const k of Object.keys(patch)) {
    const w = columnWord(c.table, k);
    const m = out.get(w) ?? { before: [], after: [] };
    m.before.push(base[k]); m.after.push(patch[k]);
    out.set(w, m);
  }
  const both = (vs: unknown[]) => (vs.length === 1 ? shown(vs[0]) : vs.every((v) => v == null) ? null : vs.map((v) => shown(v) ?? 'empty').join(', '));
  return [...out].map(([field, m]) => ({
    field,
    before: rowScoped ? null : both(m.before),
    after: rowScoped ? null : both(m.after),
    hidden: rowScoped,
  }));
}

/** A change in conflict: each field's three values as the database stored them (base, now, proposed). */
export function conflictFields(c: Pick<ReviewChange, 'table' | 'conflict'>): ConflictField[] {
  const cols = obj(c.conflict).columns;
  if (!Array.isArray(cols)) return [];
  return cols.map((x) => {
    const o = obj(x);
    return { field: columnWord(c.table, String(o.name ?? '')), base: shown(o.base), now: shown(o.current), yours: shown(o.yours) };
  });
}

/** What a conflict says when it names no field (a duplicate, a refused row, the row gone). */
export function conflictWhy(c: Pick<ReviewChange, 'conflict'>): string | null {
  const kind = obj(c.conflict).kind;
  if (kind === 'duplicate') return 'This would make a second copy of something already there.';
  if (kind === 'not_permitted') return 'This change is not one the project lets through.';
  if (kind === 'gone') return 'What this changes has been removed since.';
  if (kind === 'stale_base') return 'This was read too long ago to compare. Stage it again from the current version.';
  if (kind === 'busy') return 'The project was busy. Try again.';
  if (kind === 'invalid') return 'A value here is not one this field takes.';
  if (kind === 'missing_target') return 'This points at something that is not in this project.';
  return null;
}
