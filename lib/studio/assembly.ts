// The Assembly list (BACKLOG 3.51, slice 20): the takes the script supervisor circled, in script order, beside each cut in Post, so
// the editor can lay them in. Scene, shot, take, slate, length, the lines each covers. Exports as a table (CSV through the print kit)
// and as a plain marker list with a running timecode estimated from the logged lengths. Nothing is written to a cut, and no EDL or
// XML is made: those need a real file to check against. Pure.

import { formatDuration, type ScriptTake } from './lined-script';

export interface AssemblyScene { id: string; scene_number: number; heading?: string | null; title?: string | null }
export interface AssemblyShot { id: string; scene_id: string; shot_number: string; order_index?: number | null }

export interface AssemblyRow {
  take_id: string;
  scene: string;
  scene_number: number | null;
  shot: string;
  take: string;
  slate: string;
  duration_s: number | null;
  /** "lines 3–8", "line 4" or ''. */
  lines: string;
  off_camera: boolean;
  /** The continuity photo's title, when the take has one and the caller knows it. */
  photo: string;
}

export interface Assembly {
  rows: AssemblyRow[];
  takes: number;
  /** The logged lengths summed, in seconds (takes with no length add nothing). */
  runTime: number;
  /** Takes with no logged length, so the run time is short by them. */
  unlogged: number;
  /** The day's scenes that have takes and none circled, by number. */
  uncircledScenes: number[];
}

const takeNumber = (t: string) => { const n = Number.parseInt(t, 10); return Number.isFinite(n) ? n : 1e9; };
const positiveSeconds = (v: unknown): number | null => { const d = Number(v); return Number.isFinite(d) && d > 0 ? d : null; };

/**
 * The circled takes in script order: scene number, then the shot's planned order (its order_index, else its number), then the take
 * number. A circled take with no linked scene sorts last under the scene number it names. `photoTitle` names a continuity photo by id.
 */
export function assemblyList(
  takes: ScriptTake[], scenes: AssemblyScene[], shots: AssemblyShot[], photoTitle: (mediaId: string) => string | null = () => null,
): Assembly {
  const sceneById = new Map(scenes.map((s) => [s.id, s]));
  const shotById = new Map(shots.map((s) => [s.id, s]));
  const circled = takes.filter((t) => t.circle);
  const sceneOf = (t: ScriptTake) => (t.scene_ids?.[0] ? sceneById.get(t.scene_ids[0]) : undefined);
  const sceneNum = (t: ScriptTake) => sceneOf(t)?.scene_number ?? (Number.parseInt((t.scene ?? '').trim(), 10) || null);
  const shotOrder = (t: ScriptTake) => {
    const sh = t.shot_id ? shotById.get(t.shot_id) : undefined;
    return { idx: sh?.order_index ?? 1e9, name: sh?.shot_number ?? '' };
  };
  const sorted = [...circled].sort((a, b) => {
    const sa = sceneNum(a) ?? 1e9, sb = sceneNum(b) ?? 1e9;
    if (sa !== sb) return sa - sb;
    const oa = shotOrder(a), ob = shotOrder(b);
    if (oa.idx !== ob.idx) return oa.idx - ob.idx;
    const byName = oa.name.localeCompare(ob.name, undefined, { numeric: true });
    return byName || takeNumber(a.take) - takeNumber(b.take);
  });

  const rows = sorted.map((t): AssemblyRow => {
    const from = t.from_line == null ? null : Number(t.from_line);
    const to = t.to_line == null ? from : Number(t.to_line);
    const lines = from && Number.isFinite(from) ? (to && to !== from ? `lines ${Math.min(from, to)}–${Math.max(from, to)}` : `line ${from}`) : '';
    const n = sceneNum(t);
    return {
      take_id: t.id, scene: n != null ? String(n) : (t.scene ?? '').trim(), scene_number: n,
      shot: shotOrder(t).name || (t.shot_id ? 'A shot' : ''), take: t.take, slate: t.slate ?? '',
      duration_s: positiveSeconds(t.duration_s), lines, off_camera: !!t.off_camera,
      photo: t.media_id ? (photoTitle(t.media_id) ?? '') : '',
    };
  });

  const withTakes = new Set(takes.map((t) => t.scene_ids?.[0]).filter((x): x is string => !!x));
  const withCircle = new Set(circled.map((t) => t.scene_ids?.[0]).filter((x): x is string => !!x));
  const uncircledScenes = [...withTakes].filter((id) => !withCircle.has(id)).map((id) => sceneById.get(id)?.scene_number).filter((n): n is number => n != null).sort((a, b) => a - b);

  return {
    rows, takes: rows.length,
    runTime: rows.reduce((s, r) => s + (r.duration_s ?? 0), 0),
    unlogged: rows.filter((r) => r.duration_s == null).length,
    uncircledScenes,
  };
}

/** Seconds as HH:MM:SS:FF at the given frame rate (frames 00: the lengths are logged in whole seconds). */
export function timecode(seconds: number, startHour = 1): string {
  const total = Math.max(0, Math.round(seconds)) + startHour * 3600;
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:00`;
}

/**
 * The plain marker list: a header line saying the timecode is estimated, then one line per take, tab-separated: the running timecode
 * (from 01:00:00:00, the usual programme start), scene/shot/take, slate. A take with no logged length adds no time after it.
 */
export function markerText(a: Assembly, title: string): string {
  const out = [`# ${title.replace(/[\r\n]+/g, ' ').trim() || 'Assembly'}: selected takes. Timecode estimated from logged durations.`];
  let at = 0;
  for (const r of a.rows) {
    out.push(`${timecode(at)}\t${r.scene || '?'}/${r.shot || '?'}/${r.take}\t${r.slate}`.replace(/[\r\n]+/g, ' '));
    at += r.duration_s ?? 0;
  }
  return out.join('\n') + '\n';
}

/** The table the print kit prints and turns into CSV. */
export function assemblyTable(a: Assembly): { columns: Array<{ key: string; label: string }>; rows: Array<Record<string, string>>; totals: Record<string, string> } {
  return {
    columns: [
      { key: 'scene', label: 'Scene' }, { key: 'shot', label: 'Shot' }, { key: 'take', label: 'Take' }, { key: 'slate', label: 'Slate' },
      { key: 'duration', label: 'Length' }, { key: 'lines', label: 'Lines' }, { key: 'photo', label: 'Photo' },
    ],
    rows: a.rows.map((r) => ({
      scene: r.scene, shot: r.shot, take: r.take, slate: r.slate, duration: formatDuration(r.duration_s),
      lines: `${r.lines}${r.off_camera ? `${r.lines ? ', ' : ''}off camera` : ''}`, photo: r.photo,
    })),
    totals: { scene: `${a.takes} take${a.takes === 1 ? '' : 's'}`, shot: '', take: '', slate: '', duration: formatDuration(a.runTime), lines: '', photo: '' },
  };
}
