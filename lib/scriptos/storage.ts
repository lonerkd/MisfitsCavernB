
import { supabase } from '@/lib/supabase/client';
import { get, set, del, keys } from 'idb-keyval';
import { awaitOSUser, osState, SCRIPT_POINTER_PREFIX } from '@/lib/os';
import { broadcastMergedUpdate, type BroadcastClient } from './broadcast';
import { decodeScriptTextUpdate, isScriptLive, mergeServerIntoLocal, scriptTextStateKey, unionWithoutBase, type PersistedScriptText } from './cowriting';

export interface StoredScript {
  id: string;
  title: string;
  content: string;
  format?: string;
  createdAt: string;
  updatedAt: string;
  user_id?: string;
  project_id?: string;
  syncPending?: boolean;
  /** Made on this device and not yet accepted by the server. The live editor only updates a row, so the queue has to
   * create this one even while it is open; a script deleted elsewhere never carries this and is not brought back. */
  unsent?: boolean;
  /** Who copied it to this device with Keep offline: the copies a person sees offline are their own. */
  /**
   * The accounts on this device that read this copy with their own access (opened it online, or kept its project
   * offline). Offline, a copy opens only for its writer or one of these: a shared device holds other people's copies.
   * An older copy holds one id as a string.
   */
  kept_by?: string[] | string;
}

// ── Offline deletes (tombstones) ─────────────────────────────────────────────
// A local list of script ids deleted while offline, replayed against the server
// on the next sync so a delete never resurrects on reconnect — and so deleted
// content never lingers on the server.

const TOMBSTONE_KEY = 'mc_deleted_scripts';

async function getDeletedIds(): Promise<string[]> {
  try { return (await get<string[]>(TOMBSTONE_KEY)) || []; } catch { return []; }
}

async function setDeletedIds(ids: string[]): Promise<void> {
  try { await set(TOMBSTONE_KEY, ids); } catch { /* storage unavailable */ }
}

// ── Offline Queue / Sync Manager ─────────────────────────────────────────────

/** What the editor footer shows about the offline queue. */
/** One script's state on this device; `synced` means nothing of it is waiting here. */
export type DocSync = 'synced' | 'offline' | 'queued' | 'syncing' | 'failed';

export interface SyncStatus {
  /** The scripts with words waiting on this device, by id; absent until the device has been read. */
  docs?: Record<string, 'queued' | 'syncing' | 'failed'>;
  /** Scripts saved on this device and not yet on the server. */
  pending: number;
  /** Deletes made offline and not yet replayed on the server. */
  deletes: number;
  /** A sync pass is running now. */
  syncing: boolean;
  /** Epoch ms of the next automatic retry; null when none is waiting. */
  nextRetryAt: number | null;
  /** Failed passes in a row; 0 after a clean one. */
  attempts: number;
  /** The browser's own idea of connectivity. */
  online: boolean;
}

const RETRY_BASE_MS = 15000;
const RETRY_MAX_MS = 5 * 60 * 1000;

/** 15 s, 30 s, 60 s … capped at 5 min, for the nth failed pass in a row. */
export function retryDelayMs(attempts: number): number {
  return Math.min(RETRY_BASE_MS * 2 ** Math.max(0, attempts - 1), RETRY_MAX_MS);
}

/** Whether the network is up. Node 21+ defines a global `navigator` with no `onLine`, so the server must read "no answer" as
    online: reading it as offline made the server draw an "Offline" chip the browser then disagreed with (React error #418). */
export function readOnline(nav: { onLine?: boolean } | undefined = typeof navigator === 'undefined' ? undefined : navigator): boolean {
  return nav?.onLine !== false;
}

let status: SyncStatus = {
  pending: 0, deletes: 0, syncing: false, nextRetryAt: null, attempts: 0,
  online: readOnline(),
};
const listeners = new Set<() => void>();

function patchStatus(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch };
  listeners.forEach((l) => l());
}

export function getSyncStatus(): SyncStatus { return status; }

export function subscribeSyncStatus(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** What a script's row says (null before the device has been read: nothing is claimed). */
export function docSync(s: SyncStatus, id: string): DocSync | null {
  if (!s.docs) return null;
  const waiting = s.docs[id];
  if (!waiting) return 'synced';
  return s.online ? waiting : 'offline';
}

// The scripts whose upload is in flight, and those whose last upload was refused or never arrived (this session only).
const uploading = new Set<string>();
const refused = new Set<string>();

/** Recount the queue from the device store. */
export async function refreshSyncStatus(): Promise<void> {
  try {
    let pending = 0;
    const docs: NonNullable<SyncStatus['docs']> = {};
    for (const k of await keys()) {
      if (typeof k === 'string' && k.startsWith('script_')) {
        const script = await get<StoredScript>(k);
        if (script?.syncPending) {
          pending++;
          const id = k.slice('script_'.length);
          docs[id] = uploading.has(id) ? 'syncing' : refused.has(id) ? 'failed' : 'queued';
        }
      }
    }
    patchStatus({ docs, pending, deletes: (await getDeletedIds()).length });
  } catch { /* storage unavailable — keep the last known counts */ }
}

let retryTimer: ReturnType<typeof setTimeout> | null = null;

const sameBytes = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * A script this device holds a shared document for (co-writing, ADR 0008) is merged with the server's, never
 * written over it: a collaborator may have written since this device went offline, and the plain text upload
 * below would erase their edits. 'plain' means there is nothing to merge with (a script the server has not
 * seen, or one never written as a shared document): the plain upload is right. 'failed' means try again later.
 */
async function reconcileWithServer(script: StoredScript, userId: string): Promise<'merged' | 'plain' | 'failed'> {
  const stateKey = scriptTextStateKey(script.id);
  const local = await get<PersistedScriptText>(stateKey);
  if (!local?.state?.length) return 'plain';

  // Three tries: if somebody writes between our read and our write, read again and merge theirs in too.
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: row, error } = await supabase.from('scripts').select('yjs_state, updated_at').eq('id', script.id).maybeSingle();
    if (error) { console.error(`[Offline Sync] Could not read ${script.id} to merge with:`, error); return 'failed'; }
    if (!row) return 'plain';
    // A shared document the server holds but this device cannot read is not "nothing to merge with": writing the
    // queued text over it would erase what the document says. Keep the script queued instead.
    if (row.yjs_state && !decodeScriptTextUpdate(row.yjs_state)) {
      console.error(`[Offline Sync] The shared document stored for ${script.id} cannot be read; keeping the script queued.`);
      return 'failed';
    }
    const merged = mergeServerIntoLocal(local, row.yjs_state);
    if (!merged) return 'plain';

    const write = supabase.from('scripts').update({
      title: script.title,
      content: merged.content,
      yjs_state: merged.yjsState,
      format: script.format,
      last_edited_by: userId,
      updated_at: new Date().toISOString(),
    }).eq('id', script.id);
    // The row's timestamp is nullable: a null one is still a guard (`is null`), never "no guard".
    const { data: written, error: writeError } = await (row.updated_at ? write.eq('updated_at', row.updated_at) : write.is('updated_at', null)).select('id');
    if (writeError) { console.error(`[Offline Sync] Failed to sync ${script.id}:`, writeError); return 'failed'; }
    if (!written?.length) continue;

    // Keep this device in step with the server, unless the writer has gone on since (their newer copy is the truth here).
    const current = await get<PersistedScriptText>(stateKey);
    if (current && sameBytes(current.state, local.state)) await set(stateKey, merged.persisted);
    const latest = await get<StoredScript>(`script_${script.id}`);
    if (latest && latest.updatedAt === script.updatedAt) await set(`script_${script.id}`, { ...latest, content: merged.content, syncPending: false, unsent: false });
    // Open editors elsewhere see the merge now instead of at their next save; the queue does not wait for it.
    void broadcastMergedUpdate(supabase as unknown as BroadcastClient, script.id, merged.yjsState);
    return 'merged';
  }
  return 'failed';
}

export async function syncPendingScripts() {
  const user = await awaitOSUser();
  if (!user) return;

  // A pass that starts now supersedes any waiting retry.
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  patchStatus({ syncing: true, nextRetryAt: null });
  let failed = false;

  try {
    // Replay offline deletes first — a delete wins over any queued upsert.
    // The tombstone holds an id only (no content); the server's RLS decides
    // whether this person may delete the row, so a replay can't touch others'.
    const tombstoned = await getDeletedIds();
    for (const sid of tombstoned) {
      const { error } = await supabase.from('scripts').delete().eq('id', sid);
      if (!error) await setDeletedIds((await getDeletedIds()).filter((x) => x !== sid));
      else failed = true;
    }

    const allKeys = await keys();
    for (const k of allKeys) {
      if (typeof k === 'string' && k.startsWith('script_')) {
        const script = await get<StoredScript>(k);
        if (script && script.syncPending && (script.unsent || !isScriptLive(script.id))) {
          uploading.add(script.id);
          if (status.docs) patchStatus({ docs: { ...status.docs, [script.id]: 'syncing' } });
          const how = await reconcileWithServer(script, user.id);
          if (how === 'failed') { failed = true; refused.add(script.id); uploading.delete(script.id); continue; }
          if (how === 'merged') { refused.delete(script.id); uploading.delete(script.id); continue; }
          const baseData = {
            id: script.id,
            title: script.title,
            content: script.content,
            format: script.format,
            last_edited_by: user.id,
            updated_at: script.updatedAt,
            project_id: script.project_id
          };

          // A script the server already holds is never written over: a collaborator (or this person's other device) may
          // have written to its text column since this copy was last in step, and a plain upload would erase their words.
          // With no common ancestor to compare against, both sides' words are kept (`unionWithoutBase`), written only if
          // nobody has written since the read; otherwise the pass tries again.
          const { data: held, error: heldError } = await supabase.from('scripts').select('content, updated_at').eq('id', script.id).maybeSingle();
          let error: unknown = heldError;
          if (!heldError && held) {
            const column = typeof held.content === 'string' ? held.content : '';
            if (column !== script.content) {
              const guarded = supabase.from('scripts').update({
                content: unionWithoutBase(script.content, column),
                title: script.title,
                format: script.format,
                last_edited_by: user.id,
                updated_at: new Date().toISOString(),
              }).eq('id', script.id);
              const { data: written, error: writeError } = await (held.updated_at ? guarded.eq('updated_at', held.updated_at) : guarded.is('updated_at', null)).select('id');
              error = writeError ?? (written?.length ? null : new Error('The script changed while it was being merged.'));
            } // the same text: the server already has it
          } else if (!heldError && !held && !script.unsent) {
            // A script that was uploaded before and is not there now was deleted elsewhere (or is hidden from this person):
            // recreating it would undo that. The device keeps its copy, marked as not synced, and nothing is retried.
            console.warn(`[Offline Sync] ${script.id} is no longer on the server; keeping the device's copy and not uploading it.`);
            uploading.delete(script.id);
            refused.add(script.id);
            continue;
          } else if (!heldError) {
            ({ error } = await supabase.from('scripts').upsert([{
              ...baseData,
              created_by: script.user_id || user.id,
              status: 'draft'
            }]));
          }

          uploading.delete(script.id);
          if (!error) {
            refused.delete(script.id);
            // Only clear the flag if the writer hasn't saved newer text while this
            // upload was in flight — otherwise we'd overwrite it with this snapshot.
            const latest = await get<StoredScript>(k);
            if (latest && latest.updatedAt === script.updatedAt) {
              await set(k, { ...latest, syncPending: false, unsent: false });
            } else if (latest) {
              await set(k, { ...latest, unsent: false });
            }
          } else {
            failed = true;
            refused.add(script.id);
            console.error(`[Offline Sync] Failed to sync ${script.id}:`, error);
          }
        }
      }
    }
  } catch (e) {
    failed = true;
    console.error('[Offline Sync] Pass failed:', e);
  } finally {
    uploading.clear(); // a pass that threw leaves nothing "syncing"
    patchStatus({ syncing: false, attempts: failed ? status.attempts + 1 : 0 });
    await refreshSyncStatus();
    if (failed) scheduleScriptSync(retryDelayMs(status.attempts));
  }
}

// Retry unsynced edits shortly after a failed save. The 'online' event alone
// misses the common case: a request that failed while the browser still
// considered itself online (a blip, a dropped connection), which never fires it.
export function scheduleScriptSync(delayMs = RETRY_BASE_MS) {
  if (typeof window === 'undefined' || retryTimer) return;
  patchStatus({ nextRetryAt: Date.now() + delayMs });
  retryTimer = setTimeout(() => {
    retryTimer = null;
    syncPendingScripts().catch(console.error);
  }, delayMs);
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    patchStatus({ online: true });
    // Back online: syncPendingScripts cancels a waiting retry and runs now.
    syncPendingScripts().catch(console.error);
  });
  window.addEventListener('offline', () => patchStatus({ online: false }));
}

// ── Storage APIs ─────────────────────────────────────────────────────────────

export async function getAllScripts(projectId?: string): Promise<StoredScript[]> {
  const user = await awaitOSUser();
  if (!user) return [];
  const deleted = new Set(await getDeletedIds());

  let query = supabase
    .from('scripts')
    .select('*')
    .eq('created_by', user.id)
    .order('updated_at', { ascending: false });

  if (projectId) {
    query = query.eq('project_id', projectId);
  }

  const { data, error } = await query;

  if (error || !data) {
    console.warn('[Offline Sync] Failed to fetch scripts from Supabase. Falling back to local cache.');

    const allKeys = await keys();
    const localScripts: StoredScript[] = [];
    for (const k of allKeys) {
      if (typeof k === 'string' && k.startsWith('script_')) {
        const script = await get<StoredScript>(k);
        if (script && !deleted.has(script.id) && mayOpenLocal(script, user.id) && (!projectId || script.project_id === projectId)) {
          localScripts.push(script);
        }
      }
    }
    return localScripts.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  const scripts: StoredScript[] = data
    .filter((s: any) => !deleted.has(s.id))
    .map((s: any) => ({
    id: s.id,
    title: s.title,
    content: s.content ?? '',
    format: s.format ?? undefined,
    createdAt: s.created_at ?? '',
    updatedAt: s.updated_at ?? '',
    user_id: s.created_by ?? undefined,
    project_id: s.project_id ?? undefined,
    syncPending: false
  }));

  for (let i = 0; i < scripts.length; i++) {
    const s = scripts[i];
    const local = await get<StoredScript>(`script_${s.id}`);

    if (local?.syncPending) {
      // Unsynced local edits are newer than the server copy: show them, never
      // the stale server text (which the next autosave would then write back
      // over the writer's work).
      scripts[i] = { ...local, format: local.format ?? s.format };
    } else {
      await set(`script_${s.id}`, s);
    }
  }
  if (scripts.some((s) => s.syncPending)) scheduleScriptSync(0);

  const allKeys = await keys();
  for (const k of allKeys) {
    if (typeof k === 'string' && k.startsWith('script_')) {
      const script = await get<StoredScript>(k);
      if (script && script.syncPending && !scripts.find(x => x.id === script.id)) {
        if (script.user_id === user.id && (!projectId || script.project_id === projectId)) {
          scripts.push(script);
        }
      }
    }
  }

  return scripts.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

/** Whether this account may open this device's copy: its writer, or an account that read it with its own access. */
export function mayOpenLocal(s: Pick<StoredScript, 'user_id' | 'kept_by'>, userId: string): boolean {
  if (s.user_id === userId) return true;
  return Array.isArray(s.kept_by) ? s.kept_by.includes(userId) : s.kept_by === userId;
}

/** The keepers list with this account in it. */
function withKeeper(kept: StoredScript['kept_by'], userId: string | undefined): string[] | undefined {
  const list = Array.isArray(kept) ? kept : kept ? [kept] : [];
  if (!userId) return list.length ? list : undefined;
  return list.includes(userId) ? list : [...list, userId];
}

export async function getScript(id: string): Promise<StoredScript | null> {

  const local = await get<StoredScript>(`script_${id}`);

  if (!navigator.onLine) {
    // Only a copy this account may open: on a shared device a ?script= link must not open another account's copy.
    if (!local) return null;
    const user = await awaitOSUser();
    return user && mayOpenLocal(local, user.id) ? local : null;
  }

  const { data, error } = await supabase
    .from('scripts')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) {
    return local || null;
  }

  const remote: StoredScript = {
    id: data.id,
    title: data.title,
    content: data.content ?? '',
    format: data.format ?? undefined,
    createdAt: data.created_at ?? '',
    updatedAt: data.updated_at ?? '',
    user_id: data.created_by ?? undefined,
    project_id: data.project_id ?? undefined,
    syncPending: false,
  };
  // This account read it with its own access: it may open this copy offline later.
  const keepers = withKeeper(local?.kept_by, (await awaitOSUser())?.id);
  if (keepers) remote.kept_by = keepers;

  if (!local || !local.syncPending) {
    await set(`script_${id}`, remote);
  }

  return local?.syncPending ? local : remote;
}

/**
 * The scripts that can be compared with the open one, read now: every script of its project that this person can read
 * (without a project, their own loose scripts), each with the text it has this moment. Edits saved on this device and not
 * yet on the server win over the server's text. Throws when the server cannot be read: an old copy would compare as current.
 */
export async function readCompareScripts(projectId: string | undefined, exceptId: string | undefined): Promise<{ id: string; title: string; content: string }[]> {
  const user = await awaitOSUser();
  if (!user) throw new Error('Sign in to read your scripts');
  const base = supabase.from('scripts').select('id, title, content');
  const scoped = projectId ? base.eq('project_id', projectId) : base.is('project_id', null).eq('created_by', user.id);
  const { data, error } = await scoped.order('updated_at', { ascending: false });
  if (error || !data) throw new Error(error?.message || 'Could not read the other scripts');

  const found = new Map(data.map((s) => [s.id, { id: s.id, title: s.title, content: s.content ?? '' }]));
  for (const k of await keys()) {
    if (typeof k !== 'string' || !k.startsWith('script_')) continue;
    const local = await get<StoredScript>(k);
    if (!local?.syncPending || !local.id) continue;
    // One the server does not have yet is added only when it is this person's, in the same place.
    const mineHere = local.user_id === user.id && (local.project_id ?? undefined) === projectId;
    if (found.has(local.id) || mineHere) found.set(local.id, { id: local.id, title: local.title, content: local.content ?? '' });
  }
  for (const id of [...(await getDeletedIds()), exceptId ?? '']) found.delete(id);
  return [...found.values()];
}

export async function saveScript(script: Partial<StoredScript>): Promise<StoredScript | null> {
  const user = await awaitOSUser();
  if (!user) return null;

  const isNew = !script.id;
  const scriptId = script.id || crypto.randomUUID();
  const now = new Date().toISOString();
  const existing = isNew ? null : await get<StoredScript>(`script_${scriptId}`);

  const unifiedData: StoredScript = {
    id: scriptId,
    title: script.title ?? existing?.title ?? 'Untitled',
    content: script.content ?? existing?.content ?? '',
    format: script.format ?? existing?.format,
    createdAt: script.createdAt ?? existing?.createdAt ?? now,
    updatedAt: now,
    user_id: script.user_id ?? existing?.user_id ?? user.id,
    project_id: script.project_id ?? existing?.project_id,
    syncPending: true,
    ...(isNew || existing?.unsent ? { unsent: true } : {})
  };

  await set(`script_${scriptId}`, unifiedData);

  // While the editor holds this script's shared document open it is the one writer to the server (it merges and
  // saves, and flags this copy as waiting again if a save fails: `markScriptPending`), so this copy counts as
  // synced; flagging it here would show "waiting to sync" for a script that is being saved live.
  if (!isNew && !existing?.unsent && navigator.onLine && isScriptLive(scriptId)) {
    unifiedData.syncPending = false;
    await set(`script_${scriptId}`, unifiedData);
    await refreshSyncStatus();
    return unifiedData;
  }

  if (navigator.onLine) {
    const baseData = {
      id: unifiedData.id,
      title: unifiedData.title,
      content: unifiedData.content,
      format: unifiedData.format,
      last_edited_by: user.id,
      updated_at: unifiedData.updatedAt,
      project_id: unifiedData.project_id
    };

    // A script this device holds a shared document for is merged with the server's, never written over it: the
    // editor's autosave would otherwise put plain text beside a shared document that disagrees with it.
    if (!isNew) {
      const how = await reconcileWithServer(unifiedData, user.id);
      if (how === 'merged') {
        refused.delete(scriptId);
        unifiedData.syncPending = false;
        delete unifiedData.unsent;
        await refreshSyncStatus();
        return unifiedData;
      }
      if (how === 'failed') {
        refused.add(scriptId);
        scheduleScriptSync();
        await refreshSyncStatus();
        return unifiedData;
      }
    }

    let error;
    if (isNew) {
      const res = await supabase.from('scripts').insert([{ ...baseData, created_by: user.id, status: 'draft' }]).select().single();
      error = res.error;
    } else {
      const res = await supabase.from('scripts').update(baseData).eq('id', scriptId).select().single();
      error = res.error;
    }

    if (!error) {
      refused.delete(scriptId);
      delete unifiedData.unsent;
      const latest = await get<StoredScript>(`script_${scriptId}`);
      if (!latest || latest.updatedAt === unifiedData.updatedAt) {
        unifiedData.syncPending = false;
        await set(`script_${scriptId}`, unifiedData);
      } else if (latest.unsent) {
        await set(`script_${scriptId}`, { ...latest, unsent: false });
      }
    } else {
      refused.add(scriptId);
      console.warn('[Offline Sync] Supabase save failed, will sync later.', error);
      scheduleScriptSync();
    }
  }

  await refreshSyncStatus();
  return unifiedData;
}

export async function deleteScript(id: string): Promise<boolean> {
  await del(`script_${id}`);
  await del(scriptTextStateKey(id));
  // Record the intent so the server-side delete is replayed on next sync.
  const tombstones = await getDeletedIds();
  if (!tombstones.includes(id)) await setDeletedIds([...tombstones, id]);

  if (navigator.onLine) {
    const { error } = await supabase.from('scripts').delete().eq('id', id);
    if (!error) await setDeletedIds((await getDeletedIds()).filter((x) => x !== id));
    await refreshSyncStatus();
    return !error;
  }

  await refreshSyncStatus();
  return true;
}

export async function createNewScript(title: string = 'Untitled', projectId?: string): Promise<StoredScript | null> {
  return saveScript({ title, content: '', project_id: projectId });
}

/** A screenplay in the picker: no text, so a project with long scripts lists in one small request. */
export interface ScriptChoice { id: string; title: string; updatedAt: string; format?: string; project_id?: string }

/**
 * The screenplays a person can open from the editor: a project's own (everyone on it, by the table's row-level security), or,
 * with no project, the person's own. Newest first. Never reads `content`.
 */
export async function listScriptChoices(projectId?: string): Promise<ScriptChoice[]> {
  const user = await awaitOSUser();
  if (!user) return [];
  const deleted = new Set(await getDeletedIds());
  // Without a connection the list is the copies on this device (a project kept offline holds all of its scripts).
  if (typeof navigator !== 'undefined' && !navigator.onLine) return localScriptChoices(projectId, user.id, deleted);
  let q = supabase.from('scripts').select('id,title,updated_at,format,project_id').order('updated_at', { ascending: false }).limit(200);
  q = projectId ? q.eq('project_id', projectId) : q.eq('created_by', user.id);
  const { data, error } = await q;
  // Online and refused or failed: nothing (a copy on the device is not proof the person may still open it).
  if (error || !data) return [];
  const listed = data.filter((s) => !deleted.has(s.id)).map((s) => ({
    id: s.id, title: s.title, updatedAt: s.updated_at ?? '', format: s.format ?? undefined, project_id: s.project_id ?? undefined,
  }));
  // A script written without a connection, or whose upload was refused, is not in the server's answer yet: without
  // it here it looks lost. As in `readCompareScripts`, only this person's own, in the same place.
  const onServer = new Set(data.map((s) => s.id));
  const unsent = (await localScriptChoices(projectId, user.id, deleted, true)).filter((c) => !onServer.has(c.id));
  return unsent.length ? [...unsent, ...listed].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : listed;
}

/** The screenplays this device holds a copy of, in a project (or the person's loose ones), newest first. */
async function localScriptChoices(projectId: string | undefined, userId: string, deleted: Set<string>, unsentOnly = false): Promise<ScriptChoice[]> {
  const out: ScriptChoice[] = [];
  for (const k of await keys()) {
    if (typeof k !== 'string' || !k.startsWith('script_')) continue;
    const s = await get<StoredScript>(k);
    if (!s?.id || deleted.has(s.id)) continue;
    // Only this person's: one they wrote, or one they kept offline (a shared device holds other people's copies too).
    const mine = unsentOnly ? s.syncPending === true && s.user_id === userId : mayOpenLocal(s, userId);
    const here = projectId ? s.project_id === projectId : !s.project_id;
    if (mine && here) out.push({ id: s.id, title: s.title, updatedAt: s.updatedAt ?? '', format: s.format, project_id: s.project_id });
  }
  return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/**
 * Copy every script of a project to this device, so the editor opens and writes them without a connection (the offline
 * queue sends the edits later). A copy holding edits not yet sent is never overwritten. Returns the ids kept.
 */
export async function keepProjectScripts(projectId: string): Promise<string[]> {
  const user = await awaitOSUser();
  if (!user) throw new Error('Sign in to keep a project offline');
  const PAGE = 500;
  const rows: Array<{ id: string; title: string; content: string | null; format: string | null; created_at: string | null; updated_at: string | null; created_by: string | null; project_id: string | null }> = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from('scripts')
      .select('id, title, content, format, created_at, updated_at, created_by, project_id').eq('project_id', projectId)
      .order('id').range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  const deleted = new Set(await getDeletedIds());
  const ids: string[] = [];
  for (const d of rows) {
    if (deleted.has(d.id)) continue;
    const local = await get<StoredScript>(`script_${d.id}`);
    // Another account that keeps it on this device stays a keeper: one marker per account, not the last one only.
    if (local?.syncPending) {
      const keepers = withKeeper(local.kept_by, user.id);
      if (keepers !== local.kept_by) await set(`script_${d.id}`, { ...local, kept_by: keepers });
    } else {
      await set(`script_${d.id}`, {
        id: d.id, title: d.title, content: d.content ?? '', format: d.format ?? undefined, createdAt: d.created_at ?? '',
        updatedAt: d.updated_at ?? '', user_id: d.created_by ?? undefined, project_id: d.project_id ?? undefined, syncPending: false,
        kept_by: withKeeper(local?.kept_by, user.id),
      } satisfies StoredScript);
    }
    ids.push(d.id);
  }
  return ids;
}

function scriptPointerKey(): string {
  const projectId = osState().project.active?.id || 'personal';
  return `${SCRIPT_POINTER_PREFIX}${projectId}`;
}

export function getCurrentScriptId(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(scriptPointerKey());
}

export function setCurrentScriptId(id: string): void {
  try { localStorage.setItem(scriptPointerKey(), id); } catch { /* private window: the choice just is not remembered */ }
}

/** The screenplay last opened in this project on this device (or with no project): what the editor reopens. */
export function rememberedScriptId(projectId: string | null | undefined): string | null {
  if (typeof window === 'undefined') return null;
  try { return localStorage.getItem(`${SCRIPT_POINTER_PREFIX}${projectId || 'personal'}`); } catch { return null; }
}

export async function importScriptFromText(text: string, title: string, projectId?: string): Promise<StoredScript | null> {
  return saveScript({
    title,
    content: text,
    project_id: projectId
  });
}

/** The live editor could not save this script to the server: it is waiting again, and the island says so. */
export async function markScriptPending(id: string): Promise<void> {
  const local = await get<StoredScript>(`script_${id}`);
  if (!local) return;
  refused.add(id);
  if (!local.syncPending) await set(`script_${id}`, { ...local, syncPending: true });
  await refreshSyncStatus();
}

/** The live editor wrote this script to the server: clear its waiting flag if the device holds nothing newer. */
export async function markScriptSynced(id: string, content: string): Promise<void> {
  const local = await get<StoredScript>(`script_${id}`);
  if (local?.syncPending && local.content === content) {
    refused.delete(id);
    await set(`script_${id}`, { ...local, syncPending: false, unsent: false });
    await refreshSyncStatus();
  }
}
