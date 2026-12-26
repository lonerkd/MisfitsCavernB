// The shoot, packaged for the editor: for each scene that was shot, which take of each shot to use (the script supervisor's circled
// takes), what sound recorded and what the camera reports say, which cards are safe, and what the editor cannot use yet. Pure: the
// view supplies the records it already holds (the script supervisor's takes, camera and sound reports, the media offload log, the
// scenes and planned shots). Nothing here is invented: a scene with no record is not in the package.

import type { ScriptTake } from './lined-script';

export interface PkgScene { id: string; scene_number: number; heading?: string | null; title?: string | null }
export interface PkgShot { id: string; scene_id: string; shot_number: string; description?: string | null }
export interface PkgCamera { scene_ids?: string[]; scene?: string; shot?: string; lens?: string; camera?: string; media?: string; notes?: string }
export interface PkgSound { scene_ids?: string[]; scene?: string; take?: string; mic?: string; wildTrack?: string; roomTone?: string; notes?: string }
export interface PkgOffload { card: string; camera?: string; status: 'pending' | 'verified' | 'archived' | string }

export interface PackageInput {
  scenes: PkgScene[];
  shots: PkgShot[];
  takes: ScriptTake[];
  camera: PkgCamera[];
  sound: PkgSound[];
  offloads: PkgOffload[];
  /** The script supervisor's log (scriptNotes records); optional, so a caller without it gets a package without that section. */
  scriptNotes?: ScriptTake[];
}

/** One take the script supervisor selected (circled), as the editor needs it. `duration_s` is read defensively: it may not exist on every record. */
export interface SupervisorTake {
  id: string; take: string; slate: string; shot: string; lens: string;
  from_line: number | null; to_line: number | null; off_camera: boolean; duration_s: number | null;
}

export interface PackageShot { shot_id: string | null; shot: string; description: string; takes: number; selected: ScriptTake | null }
export interface PackageScene {
  scene_id: string; scene_number: number; heading: string;
  shots: PackageShot[];
  takes: number;
  cameraReports: number;
  soundReports: number;
  roomTone: boolean;
  wildTrack: boolean;
  soundNotes: string[];
  /** The supervisor's selected takes for this scene, in the log's order. */
  supervisor: SupervisorTake[];
}
export interface EditorPackage {
  scenes: PackageScene[];
  offloads: { total: number; pending: string[]; verified: number; archived: number };
  /** What the editor cannot use yet, in the words a producer would say it. */
  attention: string[];
  /** There is something to hand over and nothing is missing. */
  ready: boolean;
}

/** Does a record belong to this scene: by its link, or (an unlinked record) by the scene number it names. */
function inScene(r: { scene_ids?: string[]; scene?: string }, scene: PkgScene): boolean {
  if (r.scene_ids && r.scene_ids.length > 0) return r.scene_ids.includes(scene.id);
  return (r.scene ?? '').split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean).includes(String(scene.scene_number));
}

const yes = (v: string | undefined) => /^(y|yes|true|done|recorded|✓)/i.test((v ?? '').trim());

export function editorPackage(i: PackageInput): EditorPackage {
  const scenes: PackageScene[] = [];
  const attention: string[] = [];
  for (const sc of [...i.scenes].sort((a, b) => a.scene_number - b.scene_number)) {
    const takes = i.takes.filter((t) => inScene(t, sc));
    const camera = i.camera.filter((r) => inScene(r, sc));
    const sound = i.sound.filter((r) => inScene(r, sc));
    if (takes.length + camera.length + sound.length + (i.scriptNotes ?? []).filter((t) => inScene(t, sc)).length === 0) continue; // not shot (or not recorded): not in the package

    const planned = i.shots.filter((x) => x.scene_id === sc.id);
    const shots: PackageShot[] = [];
    for (const sh of planned) {
      const mine = takes.filter((t) => t.shot_id === sh.id);
      if (mine.length === 0) continue;
      shots.push({ shot_id: sh.id, shot: sh.shot_number, description: (sh.description ?? '').trim(), takes: mine.length, selected: mine.find((t) => t.circle) ?? null });
    }
    const loose = takes.filter((t) => !t.shot_id || !planned.some((x) => x.id === t.shot_id));
    if (loose.length) shots.push({ shot_id: null, shot: 'No shot linked', description: '', takes: loose.length, selected: loose.find((t) => t.circle) ?? null });

    const label = `Scene ${sc.scene_number}`;
    const logged = (i.scriptNotes ?? []).filter((t) => inScene(t, sc));
    const shotName = (id?: string | null) => planned.find((x) => x.id === id)?.shot_number ?? '';
    const supervisor: SupervisorTake[] = logged.filter((t) => t.circle).map((t) => {
      const d = Number((t as { duration_s?: unknown }).duration_s);
      return {
        id: t.id, take: t.take, slate: t.slate ?? '', shot: shotName(t.shot_id), lens: t.lens ?? '',
        from_line: t.from_line ?? null, to_line: t.to_line ?? null, off_camera: !!t.off_camera,
        duration_s: Number.isFinite(d) && d > 0 ? d : null,
      };
    });
    for (const sh of shots) {
      if (!sh.selected) attention.push(`${label}, ${sh.shot_id ? `shot ${sh.shot}` : 'takes with no shot'}: ${sh.takes} take${sh.takes === 1 ? '' : 's'} logged, none selected.`);
    }
    // The supervisor's own log: a planned shot with takes and none circled (said once, even where the takes above already named it).
    for (const sh of planned) {
      const mine = logged.filter((t) => t.shot_id === sh.id);
      if (mine.length === 0 || mine.some((t) => t.circle)) continue;
      if (attention.some((a) => a.startsWith(`${label}, shot ${sh.shot_number}:`))) continue;
      attention.push(`${label}, shot ${sh.shot_number} has takes and none circled in the script supervisor's log.`);
    }
    if (takes.length > 0 && sound.length === 0) attention.push(`${label}: takes are logged but there is no sound report.`);

    scenes.push({
      scene_id: sc.id, scene_number: sc.scene_number, heading: (sc.heading || sc.title || '').trim(),
      shots, takes: takes.length, cameraReports: camera.length, soundReports: sound.length,
      roomTone: sound.some((s) => yes(s.roomTone)), wildTrack: sound.some((s) => yes(s.wildTrack)),
      soundNotes: sound.map((s) => (s.notes ?? '').trim()).filter(Boolean),
      supervisor,
    });
  }
  const pending = i.offloads.filter((o) => o.status === 'pending').map((o) => o.card).filter(Boolean);
  if (pending.length) attention.push(`${pending.length} card${pending.length === 1 ? ' is' : 's are'} not verified yet: ${pending.join(', ')}.`);
  return {
    scenes,
    offloads: { total: i.offloads.length, pending, verified: i.offloads.filter((o) => o.status === 'verified').length, archived: i.offloads.filter((o) => o.status === 'archived').length },
    attention,
    ready: scenes.length > 0 && attention.length === 0,
  };
}

// The package as a numbered version the editor acknowledges (BACKLOG 3.51, slice 20). Each Send to editor writes one `editorial`
// record "Package v{n}" with a compact summary; the editor's "I have this package" is a change acknowledgement keyed `pkg:{id}`.

/** What a sent package keeps: counts and ids, never text that could grow past the record's size bound. */
export interface PackageSummary {
  scenes: Array<{ id: string; number: number; shots: number; selected: number }>;
  attention: string[];
  offloads: { total: number; verified: number };
  /** How many confirmed Editorial crew were told when it was sent. */
  told: number;
  sent_at: string;
}

/** The record's data is checked under this many bytes (`production_records_data_check`); the summary stays well inside it. */
export const PACKAGE_BYTES = 16_000;

/** The next package number: one more than the highest version among the editorial records that are packages. */
export function nextPackageVersion(records: ReadonlyArray<{ version?: string | null; package?: unknown }>): number {
  let top = 0;
  for (const r of records) {
    if (!r.package) continue;
    const n = Number.parseInt(String(r.version ?? '').replace(/^v/i, ''), 10);
    if (Number.isFinite(n) && n > top) top = n;
  }
  return top + 1;
}

/** The compact summary of a package, trimmed (attention lines first, then the last scenes) until it fits `PACKAGE_BYTES`. */
export function packageSummary(pkg: EditorPackage, told: number, sentAt: string): PackageSummary {
  const out: PackageSummary = {
    scenes: pkg.scenes.map((s) => ({ id: s.scene_id, number: s.scene_number, shots: s.shots.length, selected: s.shots.filter((x) => x.selected).length })),
    attention: pkg.attention.map((a) => a.slice(0, 200)),
    offloads: { total: pkg.offloads.total, verified: pkg.offloads.verified },
    told: Math.max(0, Math.floor(told)),
    sent_at: sentAt,
  };
  const size = () => new TextEncoder().encode(JSON.stringify(out)).length;
  while (size() > PACKAGE_BYTES && out.attention.length) out.attention.pop();
  while (size() > PACKAGE_BYTES && out.scenes.length) out.scenes.pop();
  return out;
}

/** The editorial record a send writes. */
export function packageRecord(a: { version: number; summary: PackageSummary }) {
  return {
    item: `Package v${a.version}`,
    version: String(a.version),
    recipient: 'Editorial',
    status: 'sent' as const,
    scene: a.summary.scenes.map((s) => s.number).join(', '),
    scene_ids: a.summary.scenes.map((s) => s.id),
    package: a.summary,
  };
}

/** The acknowledgement key for a package (change_acknowledgements.note_id, at most 80 characters). */
export const packageAckId = (itemId: string): string => `pkg:${itemId}`.slice(0, 80);

/** Who has the package, and how many of those told have not said so yet. */
export function packageReceipts(acks: ReadonlyArray<{ note_id: string; user_id: string }>, itemId: string, told: number, nameOf: (userId: string) => string): { received: string[]; waiting: number } {
  const id = packageAckId(itemId);
  const who = [...new Set(acks.filter((a) => a.note_id === id).map((a) => a.user_id))];
  return { received: who.map(nameOf), waiting: Math.max(0, told - who.length) };
}
