'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { readScript, READ_OFF_THREAD_CHARS, EMPTY_READING, type ScriptReading } from '@/lib/scriptos/read-script';
import type { ParseContext } from '@/lib/scriptos/parser';
import type { ScriptFormat } from '@/lib/formats/script-formats';

type Job = { source: string; format: ScriptFormat; context?: ParseContext; key?: string | null };

/**
 * The editor's reading of the script. A short script is read in place, as it always was. A long one is read in a worker:
 * reading a 220-page script takes about 300 ms, and in place that ran on every keystroke and every time a piece of the
 * project's context arrived after opening (Dec 19 2026, measured on a 10,477-line script in a real browser). The first
 * reading of a script is still done in place, so it never opens unstyled; after that the last reading stays on screen
 * until the next one is ready. One job is in flight at a time and only the newest waiting text is sent next, so a fast
 * typist never builds a queue. If the worker cannot start or fails, the editor goes back to reading in place.
 */
export function useScriptReading(source: string, format: ScriptFormat, context: ParseContext | undefined, scriptKey: string | null | undefined): ScriptReading {
  const long = source.length > READ_OFF_THREAD_CHARS && typeof Worker !== 'undefined';
  const [offThread, setOffThread] = useState<{ key: string | null | undefined; reading: ScriptReading } | null>(null);
  const [workerFailed, setWorkerFailed] = useState(false);
  const useWorker = long && !workerFailed;

  // In place: a short script, a failed worker, or the first reading of a long script (no reading of this script yet).
  const needInPlace = !useWorker || !offThread || offThread.key !== scriptKey;
  const inPlace = useMemo(
    () => (needInPlace ? readScript(source, format, context) : null),
    // Read in place again only when it is still the way this script is read; a long script leaves this alone once its worker answers.
    [needInPlace, source, format, context],
  );

  const worker = useRef<Worker | null>(null);
  const busy = useRef(false);
  const pending = useRef<Job | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (!useWorker) return;
    let w: Worker;
    try {
      w = new Worker(new URL('../../lib/scriptos/read-script.worker.ts', import.meta.url));
    } catch {
      // No worker here (an old browser, a blocked script): read in place from the next render on.
      queueMicrotask(() => setWorkerFailed(true));
      return;
    }
    worker.current = w;
    const sendNext = () => {
      const job = pending.current;
      if (!job) { busy.current = false; return; }
      pending.current = null;
      busy.current = true;
      w.postMessage({ id: ++seq.current, ...job });
    };
    w.onmessage = (e: MessageEvent<{ id: number; key?: string | null; reading?: ScriptReading; error?: string }>) => {
      if (e.data.error || !e.data.reading) { setWorkerFailed(true); return; }
      // One job is in flight at a time, so each answer is for the newest text sent and is newer than what is on screen.
      if (e.data.id === seq.current) setOffThread({ key: e.data.key, reading: e.data.reading });
      sendNext();
    };
    w.onerror = () => setWorkerFailed(true);
    (w as Worker & { sendNext?: () => void }).sendNext = sendNext;
    return () => { w.terminate(); worker.current = null; busy.current = false; pending.current = null; };
  }, [useWorker]);

  useEffect(() => {
    const w = worker.current as (Worker & { sendNext?: () => void }) | null;
    if (!useWorker || !w) return;
    pending.current = { source, format, context, key: scriptKey };
    if (!busy.current) w.sendNext?.();
  }, [useWorker, source, format, context, scriptKey]);

  if (!source) return EMPTY_READING;
  if (inPlace) return inPlace;
  return offThread?.reading ?? EMPTY_READING;
}
