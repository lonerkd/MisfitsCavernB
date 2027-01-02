// The canvas (BACKLOG 3.80, workstream D): the pure parts. A mood board is the project's canvas: a card holds a library
// item, a note, any thing the project keeps (an `entities` row: a scene, a character, a place, a track, a guest…) or a
// person. A line between two cards is a link in the project's graph; a frame groups cards; a board can branch from a thing
// and be folded back into the board it came from. Positions are percentages of the board, as for every card.

import { MIN_W, SIZES, clamp, clampPoint, nextSpot } from './boards';

const KIND_WORDS: Record<string, string> = { shoot_day: 'Shoot day', ad_reference: 'Ad reference', brand_rule: 'Brand rule' };
/** A kind in words, where the app's kind names (lib/film/links.ts, which loads the database client) cannot go: the shared page. */
export const readableKind = (kind: string): string => KIND_WORDS[kind] ?? kind.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** What a card holds (exactly one, `mood_board_items_one_thing`). */
export type CardKind = 'media' | 'note' | 'thing' | 'person';

export interface CardRow {
  id: string;
  board_id: string;
  x: number;
  y: number;
  w: number;
  z: number;
  media_id: string | null;
  note: string | null;
  entity_id?: string | null;
  person_id?: string | null;
  group_id?: string | null;
}

export function cardKind(c: Pick<CardRow, 'media_id' | 'note' | 'entity_id' | 'person_id'>): CardKind {
  if (c.entity_id) return 'thing';
  if (c.person_id) return 'person';
  if (c.media_id) return 'media';
  return 'note';
}

/** The graph node a card stands for (a library item is an entity too, under its own id), or null for a note or a person. */
export const nodeOf = (c: Pick<CardRow, 'media_id' | 'entity_id'>): string | null => c.entity_id ?? c.media_id ?? null;

export interface LinkRow { id: string; from_entity: string; to_entity: string; kind: string }

export interface BoardLine {
  /** The link the line draws. */
  linkId: string;
  from: string;
  to: string;
  kind: string;
}

/**
 * The lines a board draws: every link of the project whose two ends both sit on the board, one line per pair of cards
 * (two links between the same two things draw once; the first in id order). A thing shown on two cards draws to each.
 */
export function boardLines(cards: readonly CardRow[], links: readonly LinkRow[]): BoardLine[] {
  const byNode = new Map<string, string[]>();
  for (const c of cards) {
    const n = nodeOf(c);
    if (n) byNode.set(n, [...(byNode.get(n) ?? []), c.id]);
  }
  const seen = new Set<string>();
  const out: BoardLine[] = [];
  for (const l of [...links].sort((a, b) => a.id.localeCompare(b.id))) {
    const froms = byNode.get(l.from_entity);
    const tos = byNode.get(l.to_entity);
    if (!froms || !tos) continue;
    for (const from of froms) for (const to of tos) {
      if (from === to) continue;
      const key = from < to ? `${from}|${to}` : `${to}|${from}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ linkId: l.id, from, to, kind: l.kind });
    }
  }
  return out;
}

/** The centre of a card, in percent of the board (its height is unknown: assume it is about as tall as it is wide). */
export const cardCentre = (c: Pick<CardRow, 'x' | 'y' | 'w'>): { x: number; y: number } => ({ x: c.x + c.w / 2, y: c.y + Math.min(c.w, 30) / 2 });

export interface GroupRow { id: string; board_id: string; label: string; x: number; y: number; w: number; h: number }

/** The frame a card dropped with its centre at `point` lands in: the smallest frame that holds the point, or null. */
export function groupAt(point: { x: number; y: number }, groups: readonly GroupRow[]): GroupRow | null {
  let best: GroupRow | null = null;
  for (const g of groups) {
    const inside = point.x >= g.x && point.x <= g.x + g.w && point.y >= g.y && point.y <= g.y + g.h;
    if (inside && (!best || g.w * g.h < best.w * best.h)) best = g;
  }
  return best;
}

/** A frame kept on the board: its corner inside, its size between the limits and no larger than the room left. */
export function clampGroup(g: { x: number; y: number; w: number; h: number }): { x: number; y: number; w: number; h: number } {
  const w = clamp(g.w, 5, 100);
  const h = clamp(g.h, 5, 100);
  return { x: clamp(g.x, 0, 100 - w), y: clamp(g.y, 0, 100 - h), w, h };
}

/** Moving a frame by (dx, dy) moves its cards with it; a frame or a card that would leave the board stops at the edge. */
export function moveGroup<T extends Pick<CardRow, 'id' | 'x' | 'y' | 'w'>>(
  g: GroupRow, members: readonly T[], dx: number, dy: number,
): { group: { x: number; y: number }; cards: Array<{ id: string; x: number; y: number }> } {
  const box = clampGroup({ ...g, x: g.x + dx, y: g.y + dy });
  const rx = box.x - g.x, ry = box.y - g.y;
  const r = (n: number) => Math.round(n * 10) / 10;
  return {
    group: { x: r(box.x), y: r(box.y) },
    cards: members.map((c) => { const p = clampPoint(c.x + rx, c.y + ry, c.w); return { id: c.id, x: r(p.x), y: r(p.y) }; }),
  };
}

/** The frames drawn inside `g` (fully within its box, smaller than it), at any depth. Nesting is the frames' geometry: nothing is stored. */
export function nestedFrames(g: GroupRow, groups: readonly GroupRow[]): GroupRow[] {
  const inside = (a: GroupRow, o: GroupRow) =>
    a.id !== o.id && a.w * a.h < o.w * o.h && a.x >= o.x && a.y >= o.y && a.x + a.w <= o.x + o.w && a.y + a.h <= o.y + o.h;
  const out: GroupRow[] = [];
  const seen = new Set([g.id]);
  const walk = (o: GroupRow) => {
    for (const a of groups) if (!seen.has(a.id) && inside(a, o)) { seen.add(a.id); out.push(a); walk(a); }
  };
  walk(g);
  return out;
}

/**
 * Moving a frame moves what is inside it: its cards, the frames drawn within it and their cards, all by the same step (the
 * outer frame stops at the board's edge, so everything inside stays on the board).
 */
export function moveFrameTree<T extends Pick<CardRow, 'id' | 'x' | 'y' | 'w' | 'group_id'>>(
  g: GroupRow, groups: readonly GroupRow[], cards: readonly T[], dx: number, dy: number,
): { group: { x: number; y: number }; nested: Array<{ id: string; x: number; y: number }>; cards: Array<{ id: string; x: number; y: number }> } {
  const inner = nestedFrames(g, groups);
  const ids = new Set([g.id, ...inner.map((f) => f.id)]);
  const box = clampGroup({ ...g, x: g.x + dx, y: g.y + dy });
  const rx = box.x - g.x, ry = box.y - g.y;
  const r = (n: number) => Math.round(n * 10) / 10;
  return {
    group: { x: r(box.x), y: r(box.y) },
    nested: inner.map((f) => ({ id: f.id, x: r(f.x + rx), y: r(f.y + ry) })),
    cards: cards.filter((c) => c.group_id && ids.has(c.group_id)).map((c) => { const p = clampPoint(c.x + rx, c.y + ry, c.w); return { id: c.id, x: r(p.x), y: r(p.y) }; }),
  };
}

/** A new frame drawn around the cards it should hold (a margin of 2), or a default frame where there is room. */
export function frameAround(cards: readonly Pick<CardRow, 'x' | 'y' | 'w'>[]): { x: number; y: number; w: number; h: number } {
  if (!cards.length) return { x: 5, y: 5, w: 40, h: 30 };
  const m = 2;
  const x0 = Math.min(...cards.map((c) => c.x)) - m;
  const y0 = Math.min(...cards.map((c) => c.y)) - m - 4; // room for the label
  const x1 = Math.max(...cards.map((c) => c.x + c.w)) + m;
  const y1 = Math.max(...cards.map((c) => c.y + Math.min(c.w, 30))) + m;
  return clampGroup({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
}

export interface EntityRow { id: string; kind: string; label: string }

/** Things that can be placed: everything the project keeps but the library (it has its own picker), not already on the board, matching every word. */
export function placeCandidates(entities: readonly EntityRow[], onBoard: ReadonlySet<string>, query: string, limit = 40): EntityRow[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return entities
    .filter((e) => e.kind !== 'media' && !onBoard.has(e.id))
    .filter((e) => words.every((w) => e.label.toLowerCase().includes(w) || e.kind.replace(/_/g, ' ').includes(w)))
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.label.localeCompare(b.label))
    .slice(0, limit);
}

export interface SeedCard { entity_id: string | null; media_id: string | null; x: number; y: number; w: number; z: number }

/**
 * What "Branch from here" starts a board with: the thing in the middle and what it is linked to around it, in a ring
 * (twelve at most, nearest first by the order given). A library item goes on as a library card, so it shows its picture.
 */
export function branchSeed(originId: string, links: readonly LinkRow[], entities: readonly EntityRow[], max = 12): SeedCard[] {
  const kindOf = new Map(entities.map((e) => [e.id, e.kind]));
  const neighbours: string[] = [];
  for (const l of links) {
    const other = l.from_entity === originId ? l.to_entity : l.to_entity === originId ? l.from_entity : null;
    if (other && other !== originId && kindOf.has(other) && !neighbours.includes(other)) neighbours.push(other);
  }
  const card = (id: string, x: number, y: number, w: number, z: number): SeedCard =>
    kindOf.get(id) === 'media' ? { entity_id: null, media_id: id, x, y, w, z } : { entity_id: id, media_id: null, x, y, w, z };
  const w = SIZES.small;
  const centre = clampPoint(50 - SIZES.medium / 2, 40, SIZES.medium);
  const out: SeedCard[] = [card(originId, centre.x, centre.y, SIZES.medium, 1)];
  const ring = neighbours.slice(0, max);
  ring.forEach((id, n) => {
    const a = (2 * Math.PI * n) / ring.length - Math.PI / 2;
    const p = clampPoint(50 + Math.cos(a) * 36 - w / 2, 45 + Math.sin(a) * 36 - w / 2, w);
    out.push(card(id, Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, w, 0));
  });
  return out;
}

export interface BoardRow { id: string; name: string; parent_board_id?: string | null; origin_entity_id?: string | null; folded_at?: string | null }

/** The boards a board branched from, the oldest first, ending with the board itself (a loop in bad data stops). */
export function trailOf<B extends BoardRow>(board: B, boards: readonly B[]): B[] {
  const byId = new Map(boards.map((b) => [b.id, b]));
  const out: B[] = [board];
  const seen = new Set([board.id]);
  let cur = board;
  while (cur.parent_board_id && byId.has(cur.parent_board_id) && !seen.has(cur.parent_board_id)) {
    cur = byId.get(cur.parent_board_id)!;
    seen.add(cur.id);
    out.unshift(cur);
  }
  return out;
}

/** The branches of a board, open ones first, then folded, newest first within each. */
export function branchesOf<B extends BoardRow & { created_at: string }>(boardId: string, boards: readonly B[]): B[] {
  return boards
    .filter((b) => b.parent_board_id === boardId)
    .sort((a, b) => Number(!!a.folded_at) - Number(!!b.folded_at) || b.created_at.localeCompare(a.created_at));
}

/** The name a branch starts with: "<thing>: a branch", within the 120 characters a board name may have. */
export const branchName = (label: string): string => {
  const base = label.trim() || 'Untitled';
  const tail = ': a branch';
  return (base.length + tail.length > 120 ? base.slice(0, 120 - tail.length - 1) + '…' : base) + tail;
};

export interface FoldCard { media_id: string | null; note: string | null; entity_id: string | null; person_id: string | null; x: number; y: number; w: number; z: number }

/** What a card is, for "is this already there?": the same library item, thing or person, or a note with the same words. */
const identity = (c: Pick<CardRow, 'media_id' | 'note' | 'entity_id' | 'person_id'>): string =>
  c.entity_id ? `e:${c.entity_id}` : c.person_id ? `p:${c.person_id}` : c.media_id ? `m:${c.media_id}` : `n:${(c.note ?? '').trim()}`;

/**
 * Folding a branch back in: the branch's cards the parent does not have yet, laid out in free spots of the parent (at
 * their branch size), stacked above what is there. The lines need nothing: they are links of the project, so they show
 * on the parent as soon as both ends are on it.
 */
export function foldPlan(branch: readonly CardRow[], parent: readonly CardRow[]): FoldCard[] {
  const have = new Set(parent.map(identity));
  const placed: Array<{ x: number; y: number; w: number }> = parent.map((c) => ({ x: c.x, y: c.y, w: c.w }));
  let z = parent.reduce((m, c) => Math.max(m, c.z), 0);
  const out: FoldCard[] = [];
  for (const c of [...branch].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const id = identity(c);
    if (have.has(id)) continue;
    have.add(id);
    const w = clamp(c.w, MIN_W, 40);
    const spot = nextSpot(placed, w);
    placed.push({ ...spot, w });
    out.push({ media_id: c.media_id, note: c.note, entity_id: c.entity_id ?? null, person_id: c.person_id ?? null, ...spot, w, z: ++z });
  }
  return out;
}

/**
 * The board a branch started from the open card should fold back into: the oldest board the person can see that holds the
 * thing as a card, preferring a board that is not itself a branch that was folded in already. Null when no board holds it
 * (the branch then has no parent, as before).
 */
export function parentBoardFor<B extends BoardRow & { created_at: string; access?: string }>(
  node: string, cards: ReadonlyArray<Pick<CardRow, 'board_id' | 'media_id' | 'entity_id'>>, boards: readonly B[],
): B | null {
  const holding = new Set(cards.filter((c) => nodeOf(c) === node).map((c) => c.board_id));
  const open = boards.filter((b) => holding.has(b.id) && !b.folded_at).sort((a, z) => a.created_at.localeCompare(z.created_at));
  return open.find((b) => !b.parent_board_id) ?? open[0] ?? null;
}
