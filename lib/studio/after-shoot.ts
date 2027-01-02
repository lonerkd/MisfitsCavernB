// What is still asked of a performer once the shoot is over (build pack slice 18, "After the shoot"). Pure.
// Inputs are rows the person can already read through RLS: their castings, the projects' sound spotting items and
// call sheets. Only ADR and walla lines for a character they play, not yet approved, count as asked of them.

export interface Casting { project_id: string; character_id: string }
export interface SpotRow {
  id: string;
  project_id: string;
  character_id?: string | null;
  scene: string;
  tc: string;
  kind: string;
  note: string;
  status: string;
}
export interface SheetRow {
  id: string;
  project_id: string;
  shoot_date: string | null;
  scene_ids?: string[] | null;
  /** Marked a pickup day on the call sheet (`call_sheets.pickup`): not part of the principal shoot. */
  pickup?: boolean | null;
}

export interface AfterShoot {
  project_id: string;
  adr: SpotRow[];
  pickup: { date: string; sheet_id: string } | null;
  clear: boolean;
}

const ASKED = new Set(['ADR', 'walla']);

/**
 * One entry per project the person plays a role on, where the shoot is over (the last principal day, or else the
 * last dated call sheet, is before today), an open ADR or walla line names one of their characters, or a pickup is
 * coming. The principal shoot ends on the last dated sheet that is not marked a pickup day (unless `principalEnd` says).
 * `pickup` is the first sheet from today on that is marked a pickup day and calls the person (`calledOn`, the sheets with their
 * own call) or holds one of `myScenes`; an unmarked sheet dated after the principal end that holds one of `myScenes` counts too.
 * `clear` is true when the shoot is over and nothing is open.
 */
export function afterShoot(input: {
  castings: readonly Casting[];
  spots: readonly SpotRow[];
  sheets: readonly SheetRow[];
  today: string;
  myScenes?: ReadonlyMap<string, ReadonlySet<string>>;
  principalEnd?: ReadonlyMap<string, string>;
  /** The sheets that carry the performer's own call (by their name or their character's). */
  calledOn?: ReadonlySet<string>;
}): AfterShoot[] {
  const { castings, spots, sheets, today } = input;
  const mine = new Map<string, Set<string>>();
  for (const c of castings) {
    if (!mine.has(c.project_id)) mine.set(c.project_id, new Set());
    mine.get(c.project_id)!.add(c.character_id);
  }
  const out: AfterShoot[] = [];
  for (const [pid, chars] of mine) {
    const dated = sheets.filter((s) => s.project_id === pid && s.shoot_date).sort((a, b) => a.shoot_date!.localeCompare(b.shoot_date!));
    const principal = dated.filter((s) => !s.pickup);
    const end = input.principalEnd?.get(pid) ?? principal[principal.length - 1]?.shoot_date ?? null;
    const over = end !== null && end < today;
    const adr = spots
      .filter((s) => s.project_id === pid && s.character_id && chars.has(s.character_id) && ASKED.has(s.kind) && s.status !== 'approved')
      .sort((a, b) => a.scene.localeCompare(b.scene, undefined, { numeric: true }) || a.tc.localeCompare(b.tc));
    const scenes = input.myScenes?.get(pid);
    const holdsMine = (s: SheetRow) => !!scenes && (s.scene_ids ?? []).some((id) => scenes.has(id));
    const later = dated.find((s) => s.shoot_date! >= today && (
      (s.pickup && (input.calledOn?.has(s.id) || holdsMine(s)))
      || (!s.pickup && !!end && s.shoot_date! > end && holdsMine(s))
    ));
    const pickup = later ? { date: later.shoot_date!, sheet_id: later.id } : null;
    if (!over && adr.length === 0 && pickup === null) continue;
    out.push({ project_id: pid, adr, pickup, clear: over && adr.length === 0 && pickup === null });
  }
  return out;
}
