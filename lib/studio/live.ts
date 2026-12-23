'use client';

// useLiveRows: a list that is loaded once and then kept current by Realtime.
//
// Order matters for correctness: subscribe first, then load, so a change made
// between the two is never lost. Realtime echoes of our own writes are merged
// idempotently (newer updated_at wins), and every (re)connect reloads, so a
// dropped socket can't leave the list silently stale.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/client';
import { forgetCopies, loadCopy, saveCopy } from './live-cache';
import { isNetworkError } from './onset-offline';
import { clearStale, markStale } from './stale-copy';

/** Before signing out: this device forgets the saved copies of the account that is leaving. */
export async function forgetMyCopies(): Promise<void> {
  const u = await sessionUser();
  if (u) forgetCopies(u);
}

export type LiveStatus = 'loading' | 'ready' | 'error';

type Row = Record<string, unknown>;

export interface LiveRowsOptions<T extends Row> {
  /** Null disables the hook (nothing selected yet). */
  scope: string | null;
  table: string;
  /** Realtime filter for INSERT/UPDATE, e.g. `project_id=eq.<id>`. */
  filter: string;
  load: () => Promise<T[]>;
  keyOf: (row: Partial<T>) => string;
  /** Rows that should not be in the list (e.g. soft-removed scenes). */
  exclude?: (row: T) => boolean;
  /** Names this list's saved offline copy when another list reads the same table at the same scope with a
   *  different load/exclude (active scenes vs omitted scenes; all post notes vs line-pinned ones): without it
   *  the two copies overwrite each other and one view opens empty offline. Defaults to the table name. */
  copy?: string;
  sort?: (a: T, b: T) => number;
}

export interface LiveRows<T> {
  rows: T[];
  status: LiveStatus;
  error: string | null;
  reload: () => Promise<void>;
  /** Apply a row we just wrote, without waiting for its Realtime echo. */
  upsertLocal: (row: T) => void;
  removeLocal: (key: string) => void;
}

function newer(a: Row | undefined, b: Row): boolean {
  const ta = a?.updated_at as string | undefined;
  const tb = b.updated_at as string | undefined;
  return !ta || !tb || tb >= ta;
}

const EMPTY: Row[] = [];

/** How long a tab stays in the background before its lists let their Realtime channels go. */
export const HIDDEN_RELEASE_MS = 60_000;

/** The signed-in account, from the session kept on this device (it answers without signal). */
async function sessionUser(): Promise<string | null> {
  try { return (await supabase.auth?.getSession())?.data.session?.user.id ?? null; } catch { return null; }
}

export function useLiveRows<T extends Row>(opts: LiveRowsOptions<T>): LiveRows<T> {
  // The rows, tagged with the scope they're for: a new scope starts empty and
  // loading without a reset (its subscription and first load set it).
  const [data, setData] = useState<{ scope: string | null; rows: T[]; status: LiveStatus; error: string | null } | null>(null);
  const mine = data && data.scope === opts.scope ? data : null;
  const rows = mine?.rows ?? (EMPTY as T[]);
  const status: LiveStatus = mine?.status ?? (opts.scope ? 'loading' : 'ready');
  const error = mine?.error ?? null;
  const optsRef = useRef(opts);
  useLayoutEffect(() => { optsRef.current = opts; });
  /** Changes this scope's rows (starting from none if they were another scope's). */
  const setRows = useCallback((change: (prev: T[]) => T[]) => setData((d) => {
    const scope = optsRef.current.scope;
    const prev = d && d.scope === scope ? d : { scope, rows: [] as T[], status: (scope ? 'loading' : 'ready') as LiveStatus, error: null };
    const next = change(prev.rows);
    return next === prev.rows && d === prev ? d : { ...prev, rows: next };
  }), []);
  const generation = useRef(0);
  // Writes applied locally, so a reload that started before them can't erase
  // them (its snapshot may predate the write).
  const localWrites = useRef(new Map<string, { at: number; row: T | null }>());

  const finish = useCallback((list: T[]) => {
    const { exclude, sort } = optsRef.current;
    const kept = exclude ? list.filter((r) => !exclude(r)) : list;
    return sort ? [...kept].sort(sort) : kept;
  }, []);

  const reload = useCallback(async () => {
    const gen = generation.current;
    const startedAt = Date.now();
    try {
      const data = await optsRef.current.load();
      if (gen !== generation.current) return;
      const { keyOf } = optsRef.current;
      const merged = new Map(data.map((r) => [keyOf(r), r] as const));
      localWrites.current.forEach((w, key) => {
        if (w.at < startedAt) { localWrites.current.delete(key); return; }
        if (w.row) merged.set(key, w.row);
        else merged.delete(key);
      });
      const rows = finish(Array.from(merged.values()));
      const { scope, table, copy } = optsRef.current;
      setData({ scope, rows, status: 'ready', error: null });
      if (scope) {
        clearStale(`${copy ?? table}:${scope}`);
        void sessionUser().then((u) => { if (u) saveCopy(u, copy ?? table, scope, rows); });
      }
    } catch (e) {
      if (gen !== generation.current) return;
      const { scope, table, copy: copyName } = optsRef.current;
      const message = e instanceof Error ? e.message : (e as { message?: string } | null)?.message || 'Could not load';
      // No rows yet and no connection (a refusal is not a reason to show old rows): the copy this account saved last time, marked as a copy, is better than an empty list.
      let copy: { rows: T[]; savedAt: string } | null = null;
      if (scope && isNetworkError(new Error(message), typeof navigator === 'undefined' || navigator.onLine)) {
        const u = await sessionUser();
        if (gen !== generation.current) return;
        copy = u ? loadCopy<T>(u, copyName ?? table, scope) : null;
      }
      setData((d) => {
        const have = d && d.scope === scope ? d.rows : [];
        if (copy && scope && have.length === 0) {
          markStale(`${copyName ?? table}:${scope}`, copy.savedAt);
          return { scope, rows: finish(copy.rows), status: 'ready', error: null };
        }
        return { scope, rows: have, status: 'error', error: message };
      });
    }
  }, [finish]);

  const upsertLocal = useCallback((row: T) => {
    const key = optsRef.current.keyOf(row);
    localWrites.current.set(key, { at: Date.now(), row });
    setRows((prev) => {
      const i = prev.findIndex((r) => optsRef.current.keyOf(r) === key);
      if (i === -1) return finish([...prev, row]);
      if (!newer(prev[i], row)) return prev;
      const next = [...prev];
      next[i] = { ...prev[i], ...row };
      return finish(next);
    });
  }, [finish, setRows]);

  const removeLocal = useCallback((key: string) => {
    localWrites.current.set(key, { at: Date.now(), row: null });
    setRows((prev) => prev.filter((r) => optsRef.current.keyOf(r) !== key));
  }, [setRows]);

  const { scope, table, filter, copy } = opts;
  useEffect(() => {
    generation.current++;
    localWrites.current.clear();
    if (!scope) return;

    const onChange = (payload: RealtimePostgresChangesPayload<T>) => {
      if (payload.eventType === 'DELETE') {
        const old = payload.old as Partial<T>;
        if (old) removeLocal(optsRef.current.keyOf(old));
      } else if (payload.new) {
        upsertLocal(payload.new as T);
      }
    };

    const open = (): RealtimeChannel => supabase
      .channel(`live:${table}:${scope}:${Math.random().toString(36).slice(2)}`, { config: { private: true } })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table, filter }, onChange)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table, filter }, onChange)
      // DELETE events carry only the primary key, so they can't be filtered by
      // project; removing an unknown key is a no-op.
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table }, onChange)
      .subscribe((state) => {
        if (state === 'SUBSCRIBED') void reload();
      });
    let channel: RealtimeChannel | null = open();

    // Load immediately too — Realtime may be slow to connect or unavailable.
    void reload();

    // A tab left in the background lets its channel go after a while (every list in the Studio holds one, and the
    // database does the work of each); coming back opens it again, and the open reloads, so nothing is missed.
    let releaseTimer: ReturnType<typeof setTimeout> | null = null;
    const stopRelease = () => { if (releaseTimer) { clearTimeout(releaseTimer); releaseTimer = null; } };
    const onVisible = () => {
      if (document.visibilityState === 'hidden') {
        stopRelease();
        releaseTimer = setTimeout(() => {
          releaseTimer = null;
          if (channel) { void supabase.removeChannel(channel); channel = null; }
        }, HIDDEN_RELEASE_MS);
        return;
      }
      stopRelease();
      if (!channel) channel = open();
      void reload();
    };
    const onOnline = () => { if (document.visibilityState === 'visible') void reload(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      stopRelease();
      if (channel) void supabase.removeChannel(channel);
      clearStale(`${copy ?? table}:${scope}`);
    };
  }, [scope, table, filter, copy, reload, upsertLocal, removeLocal]);

  return { rows, status, error, reload, upsertLocal, removeLocal };
}
