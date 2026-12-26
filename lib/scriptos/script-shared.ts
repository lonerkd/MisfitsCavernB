'use client';

// Small things kept with a script for everyone who works on it (public.script_metadata, readable and writable by the
// script's members): the character warnings dismissed as "on purpose", and a personal script's scene notes, colours and
// table-read times (a project script keeps those in the scene index instead). Each device also keeps a copy, read while
// rendering, so the editor paints at once and works offline.
//
// How a device's copy and the script's meet: the first time a device opens the script after this existed, or after one of
// its saves did not land, the two are joined and the result saved, so nothing kept on one device is lost (a dismissal kept
// only on that device comes back once, even if a co-writer had shown that warning again meanwhile); otherwise the script's
// copy wins. Every change is one step (add a dismissal, set one scene's note) applied to the script's current copy, so two
// writers changing different things do not erase each other.

import { supabase } from '@/lib/supabase/client';
import type { Json } from '@/lib/supabase/database.types';

export type SharedField = 'warning_dismissals' | 'scene_marks' | 'read_bookmarks';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Only a stored script has a row to keep things with; anything else (a world page, a draft not saved yet) stays on the device. */
export const isScriptId = (id: string | null | undefined): id is string => !!id && UUID.test(id);

const flag = (kind: 'synced' | 'dirty', field: SharedField, scriptId: string) => `mc_shared_${kind}_${field}_${scriptId}`;
function getFlag(key: string): boolean { try { return localStorage.getItem(key) === '1'; } catch { return false; } }
function setFlag(key: string, on: boolean) { try { if (on) localStorage.setItem(key, '1'); else localStorage.removeItem(key); } catch { /* blocked */ } }

/** Why a save did not reach the script: offline (or the script is not stored yet) is expected and quiet; anything else is said. */
export class SharedSaveError extends Error {
  constructor(message: string, readonly quiet: boolean) { super(message); }
}

/** The script's value, or null when nothing is kept with it yet. Throws when it cannot be read. */
export async function readShared(scriptId: string, field: SharedField): Promise<Json | null> {
  const { data, error } = await supabase.from('script_metadata').select(field).eq('script_id', scriptId).maybeSingle();
  if (error) throw new Error(error.message);
  const row = data as Record<string, Json> | null;
  return row ? row[field] ?? null : null;
}

async function put(scriptId: string, field: SharedField, value: Json) {
  const row: { script_id: string; updated_at: string; scene_marks?: NonNullable<Json>; warning_dismissals?: NonNullable<Json>; read_bookmarks?: NonNullable<Json> } = { script_id: scriptId, updated_at: new Date().toISOString() };
  if (field === 'scene_marks') row.scene_marks = value ?? {}; else if (field === 'read_bookmarks') row.read_bookmarks = value ?? []; else row.warning_dismissals = value ?? [];
  const { error } = await supabase.from('script_metadata').upsert(row, { onConflict: 'script_id' });
  if (error) throw new SharedSaveError(error.message, error.code === '23503'); // 23503: the script is not stored yet
}

// One read-change-write at a time on this page, so this page's own changes never cross.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(run: () => Promise<T>): Promise<T> {
  const next = queue.then(run);
  queue = next.catch(() => undefined);
  return next;
}
const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

export interface SharedCodec<T> { fromJson: (v: Json | null) => T | null; toJson: (v: T) => Json }

/**
 * Applies one change to the script's current copy and saves it; resolves with the value saved (for the device's copy).
 * When it cannot (offline, not stored, refused), the device is marked to give its copy next time and it throws a SharedSaveError.
 */
export function updateShared<T>(scriptId: string, field: SharedField, change: (current: T | null) => T, codec: SharedCodec<T>): Promise<T> {
  return serial(async () => {
    const dirty = flag('dirty', field, scriptId);
    if (offline()) { setFlag(dirty, true); throw new SharedSaveError('offline', true); }
    try {
      const next = change(codec.fromJson(await readShared(scriptId, field)));
      await put(scriptId, field, codec.toJson(next));
      setFlag(dirty, false);
      setFlag(flag('synced', field, scriptId), true);
      return next;
    } catch (e) {
      setFlag(dirty, true);
      throw e instanceof SharedSaveError ? e : new SharedSaveError(e instanceof Error ? e.message : String(e), offline());
    }
  });
}

/**
 * The value this device should show for the script, saving the joined value when the device brings something new.
 * `device()` is read inside the queue, so a change made on this page while waiting its turn is in it.
 * Throws when the script's copy cannot be read or the joined value cannot be saved.
 */
export function syncShared<T>(scriptId: string, field: SharedField, device: () => T, opts: SharedCodec<T> & {
  merge: (device: T, script: T) => T;
  same: (a: T, b: T) => boolean;
}): Promise<T> {
  return serial(async () => {
    if (offline()) throw new SharedSaveError('offline', true);
    const script = opts.fromJson(await readShared(scriptId, field));
    const join = getFlag(flag('dirty', field, scriptId)) || !getFlag(flag('synced', field, scriptId));
    if (!join) return script ?? device();
    const mine = device();
    const value = script == null ? mine : opts.merge(mine, script);
    if (script == null || !opts.same(value, script)) await put(scriptId, field, opts.toJson(value));
    setFlag(flag('dirty', field, scriptId), false);
    setFlag(flag('synced', field, scriptId), true);
    return value;
  });
}

let told = false;
/** Says once per page that a change could not reach the script (never for offline or a script not stored yet: it is given later). */
export function tellSharedFailure(e: unknown, say: (message: string) => void) {
  if (told || (e instanceof SharedSaveError && e.quiet)) return;
  told = true;
  say('Could not save that with the script, so it is kept on this device and given again next time.');
}
