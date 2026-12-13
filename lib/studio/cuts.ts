// Every cut, named (Run D D6): a cut has a kind, a parent it came from, and
// optionally the finishing deliverable it satisfies — so "every cut" is a
// lineage, not a pile of rows someone remembered to name well. Pure.

export const CUT_KINDS = ['rough', 'fine', 'locked', 'trailer', 'social', 'screener', 'other'] as const;
export type CutKind = (typeof CUT_KINDS)[number];

export const CUT_KIND_LABEL: Record<CutKind, string> = {
  rough: 'Rough cut',
  fine: 'Fine cut',
  locked: 'Locked cut',
  trailer: 'Trailer',
  social: 'Social cut',
  screener: 'Screener',
  other: 'Other cut',
};

export const cutKindOf = (kind: string | null | undefined): CutKind =>
  (CUT_KINDS as readonly string[]).includes(kind ?? '') ? (kind as CutKind) : 'rough';

export interface CutLike {
  id: string;
  title: string;
  kind?: string | null;
  parent_cut_id?: string | null;
  deliverable_key?: string | null;
  created_at: string;
}

/** Cuts grouped by kind, in kind order, oldest first inside a group; empty groups left out. */
export function groupCuts<T extends CutLike>(cuts: readonly T[]): Array<{ kind: CutKind; label: string; cuts: T[] }> {
  return CUT_KINDS
    .map((kind) => ({
      kind,
      label: CUT_KIND_LABEL[kind],
      cuts: cuts.filter((c) => cutKindOf(c.kind) === kind)
        .slice().sort((a, b) => a.created_at.localeCompare(b.created_at)),
    }))
    .filter((g) => g.cuts.length > 0);
}

/** "from Rough cut v2" when the parent is on this project, else null. */
export function lineageLabel(cut: CutLike, cuts: readonly CutLike[]): string | null {
  if (!cut.parent_cut_id) return null;
  const parent = cuts.find((c) => c.id === cut.parent_cut_id);
  return parent ? `from ${parent.title}` : null;
}

/** The cut that satisfies a finishing deliverable, newest first; null when none is linked. */
export function cutForDeliverable<T extends CutLike>(cuts: readonly T[], deliverableKey: string): T | null {
  const linked = cuts.filter((c) => c.deliverable_key === deliverableKey)
    .slice().sort((a, b) => b.created_at.localeCompare(a.created_at));
  return linked[0] ?? null;
}
