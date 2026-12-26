// What a fact can say about a thing (BACKLOG 3.88, slice 16, branch 16-T): a small core list of predicates, each with plain words and
// the kind of value it takes, which a pack may extend. An unknown predicate still reads, as its own words. Pure.

export type FactValueType = 'text' | 'number' | 'minutes' | 'date' | 'thing';
export interface Predicate { key: string; words: string; type: FactValueType }

export const CORE_PREDICATES: Readonly<Record<string, Omit<Predicate, 'key'>>> = {
  time_of_day: { words: 'time of day', type: 'text' },
  story_day: { words: 'story day', type: 'number' },
  period: { words: 'period', type: 'text' },
  duration: { words: 'length', type: 'minutes' },
  key: { words: 'key', type: 'text' },
  tempo: { words: 'tempo', type: 'number' },
  word_count: { words: 'word count', type: 'number' },
  date: { words: 'date', type: 'date' },
  place: { words: 'place', type: 'thing' },
};

const KEY = /^[a-z][a-z0-9_.]{0,63}$/;
export const isPredicateKey = (k: string): boolean => KEY.test(k);

/** A predicate's words and value type: the pack's own first, then the core list; anything else reads as its key in words, as text. */
export function predicateOf(key: string, pack: Readonly<Record<string, Omit<Predicate, 'key'>>> = {}): Predicate {
  const known = pack[key] ?? CORE_PREDICATES[key];
  if (known) return { key, ...known };
  return { key, words: key.replace(/[._]+/g, ' ').trim(), type: 'text' };
}

/** The predicates a project offers in "Add a fact": the core list and the pack's, the pack's words winning, sorted by words. */
export function predicatesFor(pack: Readonly<Record<string, Omit<Predicate, 'key'>>> = {}): Predicate[] {
  const keys = new Set([...Object.keys(CORE_PREDICATES), ...Object.keys(pack).filter(isPredicateKey)]);
  return [...keys].map((k) => predicateOf(k, pack)).sort((a, b) => a.words.localeCompare(b.words));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A typed value checked for its predicate's type, or null with why it was refused. */
export function factValue(type: FactValueType, raw: string): { value: string | number; error: null } | { value: null; error: string } {
  const t = raw.trim();
  if (!t) return { value: null, error: 'Add a value.' };
  switch (type) {
    case 'number': { const n = Number(t); return Number.isFinite(n) ? { value: n, error: null } : { value: null, error: 'This needs a number.' }; }
    case 'minutes': { const n = Number(t); return Number.isInteger(n) && n >= 0 ? { value: n, error: null } : { value: null, error: 'This needs a whole number of minutes.' }; }
    case 'date': return /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(`${t}T00:00:00Z`)) ? { value: t, error: null } : { value: null, error: 'This needs a date.' };
    case 'thing': return UUID.test(t) ? { value: t.toLowerCase(), error: null } : { value: null, error: 'Pick a thing in the project.' };
    default: return t.length <= 300 ? { value: t, error: null } : { value: null, error: 'Keep it under 300 characters.' };
  }
}
