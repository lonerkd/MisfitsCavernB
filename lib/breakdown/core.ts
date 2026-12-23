// The breakdown, pure: finding elements in the script, suggesting tags, and
// costing it. No network. The data lives in breakdown_categories,
// breakdown_elements and scene_elements (see the 20260927010000 migration);
// suggestions come from the script but are only ever offered, never written.

import { noticeElements } from './notice';
import { extractElementsFromAction } from '@/lib/scriptos/parser';

export type BreakdownCategory = {
  id: string;
  project_id: string;
  key: string;
  label: string;
  color: string;
  position: number;
  unit_cost: number;
  created_at: string;
};

export type ElementStatus = 'needed' | 'sourcing' | 'ready';
export const ELEMENT_STATUSES: ElementStatus[] = ['needed', 'sourcing', 'ready'];

export type BreakdownElement = {
  id: string;
  project_id: string;
  category_id: string;
  name: string;
  notes: string | null;
  status: ElementStatus;
  cost: number | null;
  assigned_to: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type SceneElementTag = {
  scene_id: string;
  element_id: string;
  project_id: string;
  created_by: string | null;
  created_at: string;
};

/** The identity of a name: "The Revolver", "the revolver's" and "REVOLVER" differ; "revolver" == "Revolver". */
export function nameKey(name: string): string {
  return name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

export interface Mention {
  start: number;
  end: number;
  /** The element (or name) the text refers to. */
  name: string;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A name as a pattern matching its accented letters composed ("é") or decomposed ("e" + U+0301) in the text. */
function accentTolerant(name: string): string {
  return Array.from(name.normalize('NFC'), (ch) => {
    const decomposed = ch.normalize('NFD');
    return decomposed === ch ? escapeRe(ch) : `(?:${escapeRe(ch)}|${escapeRe(decomposed)})`;
  }).join('');
}

/**
 * Where each name appears in `text` — whole words, any case, allowing a
 * plural or possessive ("revolver", "Revolvers", "REVOLVER'S"). Longer names
 * win where they overlap ("red scarf" over "scarf").
 */
export function findMentions(text: string, names: string[]): Mention[] {
  const unique = Array.from(new Set(names.map((n) => n.trim()).filter(Boolean))).sort((a, b) => b.length - a.length);
  const taken: Mention[] = [];
  for (const name of unique) {
    const pattern = accentTolerant(name).replace(/\s+/g, '\\s+');
    // \p{M}: a combining accent belongs to its word, so "cafe" is not found inside a decomposed "café".
    const re = new RegExp(`(?<![\\p{L}\\p{N}\\p{M}])${pattern}(?:'s|’s|s|es)?(?![\\p{L}\\p{N}\\p{M}])`, 'giu');
    for (const m of Array.from(text.matchAll(re))) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (taken.some((t) => start < t.end && end > t.start)) continue;
      taken.push({ start, end, name });
    }
  }
  return taken.sort((a, b) => a.start - b.start);
}

// The parser's element hints, mapped to the category keys projects start with.
// A project that renamed or removed a key falls back to its first category.
const HINT_TO_KEY: Record<string, string> = { props: 'props', wardrobe: 'wardrobe', vehicles: 'vehicles', sfx: 'sound', vfx: 'vfx' };

export interface Suggestion {
  name: string;
  categoryId: string;
  /**
   * `mentioned`: in this project, named here but not tagged. `remembered`:
   * tagged in another of your projects and named here. `detected`: new, and
   * CAPITALISED in the action (the industry convention for flagging elements).
   * `noticed`: new, named in plain words a breakdown always cares about
   * ("draws a revolver", "the horse bolts", "falls down the stairs": `notice.ts`).
   */
  reason: 'mentioned' | 'remembered' | 'detected' | 'noticed';
  elementId?: string;
  /** For `noticed`: the word as written, when it is not the name ("punches" for Fight). */
  word?: string;
}

/** Something tagged before, in another project (breakdown_memory()). */
export type RememberedElement = { name: string; category_key: string; projects: number };

/** Memory by first word, so a scene only checks names that could be in it. */
export type BreakdownMemory = { byKey: Map<string, RememberedElement>; byFirstWord: Map<string, RememberedElement[]> };

export function indexMemory(rows: RememberedElement[]): BreakdownMemory {
  const byKey = new Map<string, RememberedElement>();
  const byFirstWord = new Map<string, RememberedElement[]>();
  for (const r of rows) {
    const k = nameKey(r.name);
    if (!k || byKey.has(k)) continue;
    byKey.set(k, r);
    const first = nameKey(r.name.trim().split(/\s+/)[0] ?? '');
    if (!first) continue;
    const list = byFirstWord.get(first);
    if (list) list.push(r); else byFirstWord.set(first, [r]);
  }
  return { byKey, byFirstWord };
}

export const EMPTY_MEMORY: BreakdownMemory = { byKey: new Map(), byFirstWord: new Map() };

/** Remembered names that could appear in `text` (their first word does, allowing a plural or possessive). */
function memoryCandidates(text: string, memory: BreakdownMemory): RememberedElement[] {
  if (!memory.byFirstWord.size) return [];
  const out = new Set<RememberedElement>();
  for (const word of text.match(/[\p{L}\p{N}\p{M}'’]+/gu) ?? []) {
    const k = nameKey(word);
    for (const key of [k, k.replace(/(s|es)$/, '')]) {
      for (const r of memory.byFirstWord.get(key) ?? []) out.add(r);
    }
  }
  return Array.from(out);
}

/**
 * What to offer for one scene: project elements its action mentions but that
 * aren't tagged here, then new things the writer CAPITALISED (the industry
 * convention for flagging elements), minus anything tagged or dismissed.
 */
export function suggestForScene(input: {
  actionText: string;
  characters: string[];
  taggedElementIds: Set<string>;
  elements: BreakdownElement[];
  categories: BreakdownCategory[];
  dismissed: Set<string>;
  /** What this team has tagged in other projects. */
  memory?: BreakdownMemory;
  /** The reader's confidence in this scene's read (0-100). When low, only
   *  high-certainty suggestions (mentioned, remembered) are offered; the
   *  speculative "detected" ones (capitalised words) are suppressed. */
  confidence?: number;
}): Suggestion[] {
  const { actionText, characters, taggedElementIds, elements, categories, dismissed } = input;
  const memory = input.memory ?? EMPTY_MEMORY;
  const confidence = input.confidence ?? 100;
  const lowConfidence = confidence < 70;
  const categoryByKey = new Map(categories.map((c) => [c.key, c]));
  if (!categories.length || !actionText.trim()) return [];
  const out: Suggestion[] = [];
  const seen = new Set<string>();
  const byKey = new Map(elements.map((e) => [nameKey(e.name), e]));

  const mentioned = new Set(findMentions(actionText, elements.map((e) => e.name)).map((m) => nameKey(m.name)));
  for (const e of elements) {
    const k = nameKey(e.name);
    seen.add(k);
    if (taggedElementIds.has(e.id) || dismissed.has(k) || !mentioned.has(k)) continue;
    out.push({ name: e.name, categoryId: e.category_id, reason: 'mentioned', elementId: e.id });
  }

  // Named here, tagged in another project: filed where it was filed then.
  const candidates = memoryCandidates(actionText, memory);
  const characterKeys = new Set(characters.map(nameKey));
  for (const m of findMentions(actionText, candidates.map((r) => r.name))) {
    const k = nameKey(m.name);
    const r = memory.byKey.get(k);
    const category = r && categoryByKey.get(r.category_key);
    if (!r || !category || seen.has(k) || dismissed.has(k) || characterKeys.has(k)) continue;
    seen.add(k);
    out.push({ name: r.name, categoryId: category.id, reason: 'remembered' });
  }

  // New and capitalised: filed where this team filed it before, else by the parser's hint.
  // Suppressed when the scene's read is doubtful (low confidence), since capitalised
  // words in a misread scene are not reliable element hints.
  if (!lowConfidence) {
  const fallback = categories.find((c) => c.key === 'props') ?? [...categories].sort((a, b) => a.position - b.position)[0];
  // Words already inside something offered ("TRENCH COAT" → "Trench coat") aren't offered again alone.
  const covered = new Set(out.flatMap((x) => x.name.split(/\s+/).map(nameKey)));
  const detected = extractElementsFromAction(actionText, characters);
  for (const [hint, names] of Object.entries(detected)) {
    const hinted = categories.find((c) => c.key === HINT_TO_KEY[hint]) ?? fallback;
    for (const raw of names) {
      const k = nameKey(raw);
      if (!k || seen.has(k) || dismissed.has(k) || byKey.has(k) || covered.has(k)) continue;
      seen.add(k);
      const remembered = memory.byKey.get(k);
      const category = (remembered && categoryByKey.get(remembered.category_key)) || hinted;
      out.push({ name: remembered?.name ?? titleCase(raw), categoryId: category.id, reason: remembered ? 'remembered' : 'detected' });
    }
  }
  // Named in plain words: filed where this team filed it before, else in the category the word list gives (skipped
  // when the project has no such category: a stunt is not a prop).
  for (const n of noticeElements(actionText, characters)) {
    const k = nameKey(n.name);
    if (!k || seen.has(k) || dismissed.has(k) || byKey.has(k) || covered.has(k) || covered.has(nameKey(n.word))) continue;
    const remembered = memory.byKey.get(k);
    const category = (remembered && categoryByKey.get(remembered.category_key)) || categoryByKey.get(n.key);
    if (!category) continue;
    seen.add(k);
    covered.add(k);
    out.push({ name: remembered?.name ?? n.name, categoryId: category.id, reason: remembered ? 'remembered' : 'noticed', ...(nameKey(n.word) === k ? {} : { word: n.word }) });
  }
  }
  return out;
}

/** "REVOLVER" → "Revolver"; mixed case is kept as written. */
export function titleCase(s: string): string {
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s/-])(\p{L})/gu, (_, p: string, c: string) => p + c.toUpperCase());
}

export interface CategoryCost {
  category: BreakdownCategory;
  elements: number;
  amount: number;
  /** Elements with no cost of their own in a category with no unit cost. */
  unpriced: number;
  /** The part of `amount` that rests on the category's unit cost (elements with no cost of their own), not on a figure someone entered. */
  estimated: number;
}

/**
 * The breakdown's cost per category: each element's cost, or its category's unit cost.
 *
 * The unit-cost fallback is a default estimate, not a quote. `estimated` reports how much of
 * `amount` rests on it, so a caller that writes `amount` somewhere binding (the budget's
 * "Push to budget") can tell the person — see BreakdownView.pushToBudget.
 */
export function costByCategory(categories: BreakdownCategory[], elements: BreakdownElement[]): CategoryCost[] {
  return [...categories]
    .sort((a, b) => a.position - b.position)
    .map((category) => {
      const own = elements.filter((e) => e.category_id === category.id);
      const unitCost = Number(category.unit_cost) || 0;
      return {
        category,
        elements: own.length,
        amount: own.reduce((sum, e) => sum + (e.cost != null ? Number(e.cost) : unitCost), 0),
        unpriced: own.filter((e) => e.cost == null && unitCost === 0).length,
        estimated: own.filter((e) => e.cost == null).length * unitCost,
      };
    })
    .filter((c) => c.elements > 0);
}

export interface SceneGroup {
  category: BreakdownCategory;
  elements: BreakdownElement[];
}

/** A scene's tagged elements, grouped by category in the project's order. */
export function groupForScene(sceneId: string, tags: SceneElementTag[], elements: BreakdownElement[], categories: BreakdownCategory[]): SceneGroup[] {
  const ids = new Set(tags.filter((t) => t.scene_id === sceneId).map((t) => t.element_id));
  const mine = elements.filter((e) => ids.has(e.id));
  return [...categories]
    .sort((a, b) => a.position - b.position)
    .map((category) => ({ category, elements: mine.filter((e) => e.category_id === category.id).sort((a, b) => a.name.localeCompare(b.name)) }))
    .filter((g) => g.elements.length > 0);
}

/** A key for a new category from its label ("Hair & Makeup" → "hair-makeup"), unique among `taken`. */
export function categoryKey(label: string, taken: Set<string>): string {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || 'category';
  let key = base;
  for (let i = 2; taken.has(key); i++) key = `${base}-${i}`;
  return key;
}

export interface CostLine { amount: number; elements: number; unpriced: number }

const priceOf = (e: BreakdownElement, unitCostOf: Map<string, number>) => (e.cost != null ? Number(e.cost) : unitCostOf.get(e.category_id) ?? 0);

/**
 * What each scene needs, in money: the elements tagged in it, each at its own price or its category's unit cost. An element that
 * several scenes use counts in each of them (it is what that scene needs), so scene costs do not add up to the project total.
 */
export function costByScene(sceneIds: string[], tags: SceneElementTag[], elements: BreakdownElement[], categories: BreakdownCategory[]): Map<string, CostLine> {
  return costOfScenes(sceneIds.map((id) => [id, [id]] as const), tags, elements, categories);
}

/**
 * What each group of scenes (a shoot day) needs: an element used by two scenes in the same group is counted once, because it is
 * bought or hired once for that day. The same element on two days counts on both (it is needed on both).
 */
export function costOfScenes(groups: ReadonlyArray<readonly [string, string[]]>, tags: SceneElementTag[], elements: BreakdownElement[], categories: BreakdownCategory[]): Map<string, CostLine> {
  const unitCostOf = new Map(categories.map((c) => [c.id, Number(c.unit_cost) || 0]));
  const byId = new Map(elements.map((e) => [e.id, e]));
  const out = new Map<string, CostLine>();
  for (const [key, sceneIds] of groups) {
    const scenes = new Set(sceneIds);
    const ids = new Set(tags.filter((t) => scenes.has(t.scene_id)).map((t) => t.element_id));
    const line: CostLine = { amount: 0, elements: 0, unpriced: 0 };
    for (const id of ids) {
      const e = byId.get(id);
      if (!e) continue;
      const price = priceOf(e, unitCostOf);
      line.elements += 1;
      line.amount += price;
      if (e.cost == null && price === 0) line.unpriced += 1;
    }
    out.set(key, line);
  }
  return out;
}
