// Provenance (BACKLOG 3.88, slice 5): where a thing came from. Every kind of thing sits on a tier, from a spark someone kept to what is
// released, and four reserved link kinds say how one thing grew from another. `walkProvenance` follows those links breadth first from
// one thing, through loaders the caller supplies (under the reader's own access), and keeps only what the reader may see. Pure: no
// database here, so the rules are tested on their own.

export type Tier = 'spark' | 'reference' | 'concept' | 'craft' | 'constraint' | 'release';
export const TIERS: readonly Tier[] = ['spark', 'reference', 'concept', 'craft', 'constraint', 'release'];
export const TIER_ORDER: Record<Tier, number> = { spark: 0, reference: 1, concept: 2, craft: 3, constraint: 4, release: 5 };
export const TIER_LABEL: Record<Tier, string> = { spark: 'Spark', reference: 'Reference', concept: 'Concept', craft: 'Craft', constraint: 'Constraint', release: 'Release' };

export const PROVENANCE_KINDS = ['derived_from', 'informed_by', 'constrained_by', 'released_as'] as const;
export type ProvenanceKind = (typeof PROVENANCE_KINDS)[number];
export const isProvenanceKind = (k: string): k is ProvenanceKind => (PROVENANCE_KINDS as readonly string[]).includes(k);

const CORE_TIER: Record<string, Tier> = {
  spark: 'spark',
  ad_reference: 'reference',
  note: 'concept', document: 'concept', character: 'concept', location: 'concept',
  scene: 'craft',
  shoot_day: 'constraint', task: 'constraint', brand_rule: 'constraint',
  deliverable: 'release',
};

/**
 * A thing's tier. A Library row (entity kind `media`) is a reference, or a concept when it is a written note. An open kind takes its
 * definition's tier, else concept; anything unknown is concept.
 */
export function tierOf(entityKind: string, opts: { mediaKind?: string | null; kindDef?: { tier?: Tier } | null } = {}): Tier {
  if (entityKind === 'media') return opts.mediaKind === 'note' ? 'concept' : 'reference';
  return CORE_TIER[entityKind] ?? opts.kindDef?.tier ?? 'concept';
}

/** A `derived_from` link from an earlier tier to a later one (a scene derived from a release): allowed, and shown. Other kinds never are. */
export function isBackwards(kind: string, fromTier: Tier, toTier: Tier): boolean {
  return kind === 'derived_from' && TIER_ORDER[fromTier] < TIER_ORDER[toTier];
}

export interface ProvenanceLink { id: string; from_entity: string; to_entity: string; kind: string }
export interface ProvenanceEntity { id: string; kind: string; label: string; mediaKind?: string | null }
export interface ProvenanceNode { id: string; kind: string; label: string; tier: Tier }
export interface ProvenanceEdge { from: string; to: string; kind: ProvenanceKind; backwards: boolean }

export interface WalkDeps {
  /** Provenance links touching any of these ids, at most `limit`. */
  links: (frontier: string[], limit: number) => Promise<ProvenanceLink[]>;
  /** The entities with these ids that the reader can read. */
  entities: (ids: string[]) => Promise<ProvenanceEntity[]>;
  /** Of these entities, the ids the reader may see (row-scoped kinds narrower than the project). */
  visible: (entities: ProvenanceEntity[]) => Promise<Set<string>>;
  /** An open kind's definition, for its tier. */
  kindDef?: (kind: string) => { tier?: Tier } | null;
}

export const MAX_DEPTH = 6;
export const MAX_NODES = 200;
export const LINKS_PER_STEP = 500;

/** Depth from a query string: 1 to 6, default 3. */
export function walkDepth(raw: string | null | undefined): number {
  const n = Number.parseInt(String(raw ?? ''), 10);
  return Number.isFinite(n) ? Math.min(MAX_DEPTH, Math.max(1, n)) : 3;
}

/**
 * The chain around a root, one level a step, both directions. Only the four reserved kinds are followed; a node the reader may not see
 * is dropped with its edges and not walked through. Stops at `depth` levels or 200 nodes (then `truncated`). Null when the root itself
 * is not visible.
 */
export async function walkProvenance(rootId: string, depth: number, deps: WalkDeps): Promise<{ root: string; nodes: ProvenanceNode[]; edges: ProvenanceEdge[]; truncated: boolean } | null> {
  const toNode = (e: ProvenanceEntity): ProvenanceNode => ({ id: e.id, kind: e.kind, label: e.label, tier: tierOf(e.kind, { mediaKind: e.mediaKind, kindDef: deps.kindDef?.(e.kind) ?? null }) });
  const [root] = await deps.entities([rootId]);
  if (!root || !(await deps.visible([root])).has(root.id)) return null;

  const nodes = new Map<string, ProvenanceNode>([[root.id, toNode(root)]]);
  const edges = new Map<string, ProvenanceEdge>();
  const pending: ProvenanceLink[] = [];
  let frontier = [root.id];
  let truncated = false;

  for (let level = 0; level < Math.min(depth, MAX_DEPTH) && frontier.length; level++) {
    const links = (await deps.links(frontier, LINKS_PER_STEP)).filter((l) => isProvenanceKind(l.kind));
    if (links.length >= LINKS_PER_STEP) truncated = true;
    pending.push(...links);
    const fresh = [...new Set(links.flatMap((l) => [l.from_entity, l.to_entity]))].filter((id) => !nodes.has(id));
    const read = fresh.length ? await deps.entities(fresh) : [];
    const seen = read.length ? await deps.visible(read) : new Set<string>();
    const next: string[] = [];
    for (const e of read) {
      if (!seen.has(e.id)) continue;
      if (nodes.size >= MAX_NODES) { truncated = true; break; }
      nodes.set(e.id, toNode(e));
      next.push(e.id);
    }
    frontier = next;
  }

  for (const l of pending) {
    const a = nodes.get(l.from_entity), b = nodes.get(l.to_entity);
    if (!a || !b || edges.has(l.id)) continue;
    edges.set(l.id, { from: a.id, to: b.id, kind: l.kind as ProvenanceKind, backwards: isBackwards(l.kind, a.tier, b.tier) });
  }
  return { root: root.id, nodes: [...nodes.values()], edges: [...edges.values()], truncated };
}

/** The chain grouped by tier, in tier order, for "Where this came from" (the root left out). */
export function byTier(nodes: readonly ProvenanceNode[], rootId: string): Array<{ tier: Tier; label: string; nodes: ProvenanceNode[] }> {
  return TIERS.map((tier) => ({ tier, label: TIER_LABEL[tier], nodes: nodes.filter((n) => n.tier === tier && n.id !== rootId) })).filter((g) => g.nodes.length);
}
