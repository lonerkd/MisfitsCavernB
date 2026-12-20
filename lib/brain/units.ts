// The brain's read of the things a project keeps (episodes, cuts, guests…): per kind, how many units still lack an answer to
// a question their kind declares (lib/os/kinds `unitCoverage`). Pure; the caller loads the items and the formats.

import { formatKindsOf } from '../formats/core';
import type { ProjectFormat } from '../formats/core';
import { kindDefOf, kindsFor, unitCoverage } from '../os/kinds';
import { toPacks } from '../os/packs';

export interface UnitGap { kind: string; plural: string; open: number; total: number; next: { unit: string; field: string } }

export function unitGaps(
  format: string | null | undefined,
  settings: unknown,
  formats: ReadonlyArray<ProjectFormat>,
  items: ReadonlyArray<{ id: string; kind: string; label: string; fields: Record<string, string | number | boolean> }>,
): UnitGap[] {
  const s = (settings && typeof settings === 'object' ? settings : {}) as { kinds?: unknown; packs?: unknown };
  const kinds = kindsFor(format, s.kinds, toPacks(s.packs, format), formatKindsOf(formats));
  const out: UnitGap[] = [];
  for (const kind of [...new Set(items.map((i) => i.kind))]) {
    const def = kindDefOf(kinds, kind);
    const units = items.filter((i) => i.kind === kind);
    const cover = unitCoverage(def, units);
    const open = units.filter((u) => cover.missing[u.id].length > 0);
    if (!open.length) continue;
    out.push({ kind, plural: def.plural, open: open.length, total: units.length, next: { unit: open[0].label, field: cover.missing[open[0].id][0] } });
  }
  return out;
}
