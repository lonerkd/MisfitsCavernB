/// <reference lib="webworker" />
import { readScript } from './read-script';
import type { ParseContext } from './parser';
import type { ScriptFormat } from '@/lib/formats/script-formats';

/** Reads a long script off the editor's main thread, so typing never waits on it (components/editor/useScriptReading.ts). */
self.onmessage = (e: MessageEvent<{ id: number; key?: string | null; source: string; format: ScriptFormat; context?: ParseContext }>) => {
  if (e.origin && e.origin !== self.location.origin) return;
  const { id, key, source, format, context } = e.data;
  try {
    (self as unknown as Worker).postMessage({ id, key, reading: readScript(source, format, context) });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, key, error: err instanceof Error ? err.message : String(err) });
  }
};
