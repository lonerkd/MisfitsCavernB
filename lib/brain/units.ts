// The brain's read of the things a project keeps (episodes, cuts, guests…): per kind, how many units still lack an answer to
// a question their kind declares (lib/os/kinds `unitCoverage`). Pure; the caller loads the items and the formats.

import { formatKindsOf } from '../formats/core';
import type { ProjectFormat } from '../formats/core';
import { kindDefOf, kindsFor, unitCoverage } from '../os/kinds';
import { toPacks } from '../os/packs';
import type { Dept } from '../guides/steps';

/**
 * Which departments answer a kind's questions (derived from the existing crafts' departments, lib/guides/steps `departmentOf`).
 * A format's own kind line may name its departments instead (Admin › Formats). A kind not named either way is everyone's. A viewer who holds a craft is shown the gaps of their own department's kinds and of the
 * unnamed kinds; the owner (and a viewer with no craft) sees them all.
 */
export const KIND_DEPARTMENTS: Record<string, ReadonlyArray<Dept>> = {
  chapter: ['writing'], comic_page: ['writing', 'art'], reader: ['writing'], submission: ['writing', 'production'],
  track: ['sound'], session: ['sound'], release: ['sound', 'production'], collaborator: ['sound', 'production'],
  concept: ['art'], round: ['art'], asset: ['art', 'post'], thumbnail: ['art', 'post'], short: ['post'],
  guest: ['production'], interview: ['production', 'direction'], sponsor: ['production'], source: ['production', 'writing'],
  level: ['art', 'direction'], quest: ['writing', 'direction'], mechanic: ['direction'],
};

export interface UnitGap { kind: string; plural: string; open: number; total: number; next: { unit: string; field: string } }

export function unitGaps(
  format: string | null | undefined,
  settings: unknown,
  formats: ReadonlyArray<ProjectFormat>,
  items: ReadonlyArray<{ id: string; kind: string; label: string; fields: Record<string, string | number | boolean> }>,
  /** The viewer's department; null for the owner or someone with no craft: every kind shows. */
  dept: Dept | null = null,
): UnitGap[] {
  const s = (settings && typeof settings === 'object' ? settings : {}) as { kinds?: unknown; packs?: unknown };
  const kinds = kindsFor(format, s.kinds, toPacks(s.packs, format), formatKindsOf(formats));
  const out: UnitGap[] = [];
  for (const kind of [...new Set(items.map((i) => i.kind))]) {
    const def = kindDefOf(kinds, kind);
    const owners = def.departments ?? KIND_DEPARTMENTS[kind];
    if (dept && dept !== 'other' && owners && !owners.includes(dept)) continue;
    const units = items.filter((i) => i.kind === kind);
    const cover = unitCoverage(def, units);
    const open = units.filter((u) => cover.missing[u.id].length > 0);
    if (!open.length) continue;
    out.push({ kind, plural: def.plural, open: open.length, total: units.length, next: { unit: open[0].label, field: cover.missing[open[0].id][0] } });
  }
  return out;
}
