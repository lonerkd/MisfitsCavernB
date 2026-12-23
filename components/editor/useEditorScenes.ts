'use client';

// The editor's view of the scene index: which stored scene each heading on the
// page is, kept in sync as the writer works, plus per-scene notes and colours.
//
// Scripts inside a project use public.scenes (shared with the crew, visible in
// the Studio). A personal script has no scene index, so its notes, colours and
// read times are kept with the script (script_metadata.scene_marks, for every
// device and co-writer) with a copy on this device for the first paint — and
// move into the index automatically once the script joins a project.

import { useCallback, useEffect, useEffectEvent, useMemo, useRef } from 'react';
import { alignSceneIds, normalizeHeading, type ParsedSceneInput } from '@/lib/studio/scene-sync';
import { studio, useSceneIndexSync, useScriptScenes, type SceneRow } from '@/lib/studio';
import { readDeviceValue, useDeviceValue, writeDeviceValue } from '@/lib/hooks/useDeviceValue';
import { isScriptId, readShared, syncShared, tellSharedFailure, updateShared } from '@/lib/scriptos/script-shared';
import type { Json } from '@/lib/supabase/database.types';

const notesKey = (scriptId: string) => `mc_scene_notes_${scriptId}`;
const colorsKey = (scriptId: string) => `mc_scene_colors_${scriptId}`;
const readsKey = (scriptId: string) => `mc_scene_reads_${scriptId}`;

const NONE: Record<string, string> = {};
function parse(raw: string | null): Record<string, string> {
  try { return JSON.parse(raw || '{}') || NONE; } catch { return NONE; }
}
function readLocal(key: string): Record<string, string> {
  return parse(readDeviceValue(key));
}
function writeLocal(key: string, value: Record<string, string>) {
  writeDeviceValue(key, Object.keys(value).length ? JSON.stringify(value) : null);
}
type Marks = { notes: Record<string, string>; colors: Record<string, string>; reads: Record<string, string> };
const strMap = (v: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k, x] of Object.entries(v)) if (typeof x === 'string') out[k] = x;
  return out;
};
const toMarks = (v: Json | null): Marks | null => (v && typeof v === 'object' && !Array.isArray(v)
  ? { notes: strMap(v.notes), colors: strMap(v.colors), reads: strMap(v.reads) } : null);
const deviceMarks = (scriptId: string): Marks => ({ notes: readLocal(notesKey(scriptId)), colors: readLocal(colorsKey(scriptId)), reads: readLocal(readsKey(scriptId)) });
const sameMap = (a: Record<string, string>, b: Record<string, string>) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k]);
const MARKS = {
  fromJson: toMarks,
  toJson: (m: Marks) => m as unknown as Json,
  // The first time a device meets the script's copy, the device's own entries win where both hold one (they are the ones not yet given).
  merge: (d: Marks, sc: Marks): Marks => ({ notes: { ...sc.notes, ...d.notes }, colors: { ...sc.colors, ...d.colors }, reads: { ...sc.reads, ...d.reads } }),
  same: (a: Marks, b: Marks) => sameMap(a.notes, b.notes) && sameMap(a.colors, b.colors) && sameMap(a.reads, b.reads),
};

/** A per-scene map saved on this device for a personal script. */
function useLocalMap(key: string | null): Record<string, string> {
  const raw = useDeviceValue(key);
  return useMemo(() => parse(raw), [raw]);
}

export function useEditorScenes(
  script: { id: string; project_id?: string | null } | null,
  parsed: ParsedSceneInput[],
  onError: (message: string) => void,
) {
  const scriptId = script?.id ?? null;
  const indexedId = script?.project_id ? script.id : null;
  const scenes = useScriptScenes(indexedId);
  const sync = useSceneIndexSync(indexedId, indexedId ? parsed : null, 2500);

  // Stored scene for each heading on the page (null = new, not synced yet).
  const rows = useMemo<Array<SceneRow | null>>(() => {
    if (!indexedId) return parsed.map(() => null);
    const ids = alignSceneIds(scenes.rows, parsed, () => '');
    const byId = new Map(scenes.rows.map((r) => [r.id, r]));
    return ids.map((id) => (id ? byId.get(id) ?? null : null));
  }, [indexedId, scenes.rows, parsed]);

  // Device-only notes/colours for personal scripts (keyed by heading).
  const local = {
    notes: useLocalMap(scriptId && notesKey(scriptId)),
    colors: useLocalMap(scriptId && colorsKey(scriptId)),
  };
  const keyAt = useCallback((i: number) => normalizeHeading(parsed[i]?.heading), [parsed]);

  // A personal script: bring this device's copy in line with the script's (lib/scriptos/script-shared). A failed read keeps
  // the device's. A change made while it was on its way is applied after it, so that change's answer is what shows.
  const personalId = !indexedId && isScriptId(scriptId) ? scriptId : null;
  const edits = useRef(0);
  const showMarks = (id: string, m: Marks) => { writeLocal(notesKey(id), m.notes); writeLocal(colorsKey(id), m.colors); writeLocal(readsKey(id), m.reads); };
  useEffect(() => {
    if (!personalId) return;
    let alive = true;
    const at = edits.current;
    syncShared(personalId, 'scene_marks', () => deviceMarks(personalId), MARKS)
      .then((m) => { if (alive && edits.current === at) showMarks(personalId, m); })
      .catch(() => {});
    return () => { alive = false; };
  }, [personalId]);
  /** One scene's note, colour or read time, applied to the script's current marks (a co-writer's other changes are kept). */
  const share = useCallback((map: keyof Marks, key: string, value: string | null) => {
    if (!personalId) return;
    const mine = ++edits.current;
    updateShared<Marks>(personalId, 'scene_marks', (current) => {
      const m: Marks = current ?? { notes: {}, colors: {}, reads: {} };
      const next = { ...m[map] };
      if (value === null) delete next[key]; else next[key] = value;
      return { ...m, [map]: next };
    }, MARKS)
      .then((m) => { if (edits.current === mine) showMarks(personalId, m); })
      .catch((e) => tellSharedFailure(e, onError));
  }, [personalId, onError]);

  const notes = parsed.map((_, i) => (indexedId ? rows[i]?.note ?? '' : local.notes[keyAt(i)] ?? ''));

  // Table-read time per scene: shared on project scripts, this device's otherwise.
  const localReads = useLocalMap(scriptId && readsKey(scriptId));
  const reads = parsed.map((_, i) => {
    const v = indexedId ? rows[i]?.read_seconds : Number(localReads[keyAt(i)]);
    return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
  });
  const colors = parsed.map((_, i) => (indexedId ? rows[i]?.color ?? null : local.colors[keyAt(i)] ?? null));

  const update = useCallback(async (i: number, patch: Partial<Pick<SceneRow, 'note' | 'color' | 'read_seconds' | 'read_at'>>): Promise<boolean> => {
    const row = rows[i];
    if (!row) { onError('This scene is still being saved — try again in a moment.'); return false; }
    scenes.upsertLocal({ ...row, ...patch });
    try {
      scenes.upsertLocal(await studio.updateScene(row.id, patch));
      return true;
    } catch (e) {
      scenes.upsertLocal(row);
      onError(e instanceof Error ? e.message : 'Could not save the scene');
      return false;
    }
  }, [rows, scenes, onError]);

  const setNote = useCallback(async (i: number, note: string): Promise<boolean> => {
    const value = note.trim();
    if (indexedId) {
      if ((rows[i]?.note ?? '') === value) return true;
      return update(i, { note: value || null });
    }
    if (!scriptId) return false;
    const next = { ...readLocal(notesKey(scriptId)) };
    if (value) next[keyAt(i)] = value; else delete next[keyAt(i)];
    writeLocal(notesKey(scriptId), next);
    share('notes', keyAt(i), value || null);
    return true;
  }, [indexedId, scriptId, rows, update, keyAt, share]);

  /** Record how long scene i ran at a table read. */
  const saveRead = useCallback((i: number, seconds: number) => {
    const value = Math.round(Math.min(36000, Math.max(0.1, seconds)) * 10) / 10;
    if (indexedId) { void update(i, { read_seconds: value, read_at: new Date().toISOString() }); return; }
    if (!scriptId) return;
    writeLocal(readsKey(scriptId), { ...readLocal(readsKey(scriptId)), [keyAt(i)]: String(value) });
    share('reads', keyAt(i), String(value));
  }, [indexedId, scriptId, update, keyAt, share]);

  /** Toggle a colour tag: the same colour again clears it. */
  const tag = useCallback(async (i: number, color: string): Promise<boolean> => {
    if (indexedId) {
      return update(i, { color: rows[i]?.color === color ? null : color });
    }
    if (!scriptId) return false;
    const next = { ...readLocal(colorsKey(scriptId)) };
    if (next[keyAt(i)] === color) delete next[keyAt(i)]; else next[keyAt(i)] = color;
    writeLocal(colorsKey(scriptId), next);
    share('colors', keyAt(i), next[keyAt(i)] ?? null);
    return true;
  }, [indexedId, scriptId, rows, update, keyAt, share]);

  // Once per script: move notes/colours kept while it was personal (on this
  // device, and with the script) into the shared scene index, then forget both
  // copies — only after every write lands.
  const migrated = useRef<string | null>(null);
  // Read when the script's copy answers, not when the move started: typing while it is on its way must not cancel it.
  const latest = useEffectEvent(() => ({ parsed, rows }));
  useEffect(() => {
    if (!indexedId || migrated.current === indexedId || scenes.status !== 'ready' || sync.state !== 'synced') return;
    migrated.current = indexedId;
    (async () => {
      const kept = toMarks(isScriptId(indexedId) ? await readShared(indexedId, 'scene_marks') : null);
      const oldNotes = { ...kept?.notes, ...readLocal(notesKey(indexedId)) };
      const oldColors = { ...kept?.colors, ...readLocal(colorsKey(indexedId)) };
      if (!Object.keys(oldNotes).length && !Object.keys(oldColors).length) return;
      const { parsed, rows } = latest();
      const claimed = new Set<string>();
      const writes: Array<Promise<unknown>> = [];
      parsed.forEach((sc, i) => {
        const key = normalizeHeading(sc.heading);
        const row = rows[i];
        if (!row || claimed.has(key)) return;
        claimed.add(key);
        const patch: Partial<Pick<SceneRow, 'note' | 'color'>> = {};
        if (oldNotes[key] && !row.note) patch.note = oldNotes[key];
        if (oldColors[key] && !row.color) patch.color = oldColors[key];
        if (Object.keys(patch).length) writes.push(studio.updateScene(row.id, patch).then((r) => scenes.upsertLocal(r)));
      });
      await Promise.all(writes);
      writeLocal(notesKey(indexedId), {}); writeLocal(colorsKey(indexedId), {});
      if (kept && (Object.keys(kept.notes).length || Object.keys(kept.colors).length)) await updateShared<Marks>(indexedId, 'scene_marks', (cur) => ({ notes: {}, colors: {}, reads: cur?.reads ?? {} }), MARKS);
    })().catch(() => { migrated.current = null; });
  }, [indexedId, scenes.status, sync.state, scenes]);

  return { indexed: !!indexedId, rows, notes, colors, reads, saveRead, setNote, tag, sync, scenes };
}
