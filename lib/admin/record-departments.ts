// Which departments write which production record (public.production_record_departments).
// The database decides with it (internal.can_write_record); this only names things. Pure.

import type { RecordKind } from '@/lib/supabase/productionRecords';

/** Every record type ('*' in the table). */
export const EVERY_KIND = '*';

// Not in the map: safety (anyone on the crew logs it), purchase orders and claims (follow "Edit the budget").
type MappedKind = Exclude<RecordKind, 'safety' | 'purchaseOrders' | 'claims'>;

const LABELS: Record<MappedKind, string> = {
  cameraReports: 'Camera reports', soundReports: 'Sound reports', scriptNotes: 'Script notes', directorNotes: 'Director notes',
  vfxShots: 'VFX shots', costumes: 'Costumes', makeup: 'Makeup', stills: 'Stills', extras: 'Extras', editorial: 'Editorial handoff',
  rehearsals: 'Rehearsals', risks: 'Risk register', cues: 'Music cues', spotting: 'Sound spotting', comms: 'Comms plan',
  gear: 'Gear', wraps: 'Wrap reports', scouts: 'Location scouts', permits: 'Permits', mediaOffloads: 'Media offloads',
};

export const MAPPED_KINDS: ReadonlyArray<{ kind: string; label: string }> = [
  { kind: EVERY_KIND, label: 'Every record type' },
  ...Object.entries(LABELS).map(([kind, label]) => ({ kind, label })).sort((a, b) => a.label.localeCompare(b.label)),
];

export interface DepartmentRow { kind: string; department: string }

/** The departments of each kind, sorted. */
export function byKind(rows: ReadonlyArray<DepartmentRow>): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const r of rows) map.set(r.kind, [...(map.get(r.kind) ?? []), r.department].sort((a, b) => a.localeCompare(b)));
  return map;
}
