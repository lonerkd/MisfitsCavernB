'use client';

import { VerticalFadeScroller } from '@/components/ui/fades';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, EyeOff, RotateCcw } from 'lucide-react';
import { checkCharacters, RULE_LABELS, type CharacterWarning } from '@/lib/scriptos/character-checks';
import { readDismissed, writeDismissed } from '@/lib/scriptos/warning-dismissals';
import type { ScriptLine, Scene } from '@/lib/scriptos/types';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { isScriptId, syncShared, tellSharedFailure, updateShared } from '@/lib/scriptos/script-shared';

/** Two lists of one script can be on screen (the Script panel and the Characters window): a change in one tells the other. */
const CHANGED = 'mc:character-dismissals';
const toIds = (v: unknown): Set<string> | null => (Array.isArray(v) ? new Set(v.filter((x): x is string => typeof x === 'string')) : null);
const SHARED = {
  fromJson: toIds,
  toJson: (v: Set<string>) => [...v].slice(0, 500),
  merge: (a: Set<string>, b: Set<string>) => new Set([...b, ...a]),
  same: (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((x) => b.has(x)),
};

/**
 * A dismissal set per script: kept with the script for everyone who works on it (script_metadata), with a copy on this
 * device for the first paint. A key that is not a stored script (a world page) keeps it on this device only.
 */
export function useDismissedWarnings(storageKey: string) {
  const [state, setState] = useState<{ key: string; ids: Set<string> }>(() => ({ key: storageKey, ids: readDismissed(storageKey) }));
  const ids = state.key === storageKey ? state.ids : readDismissed(storageKey);
  const { toast } = useToast();
  const shared = isScriptId(storageKey);

  // The script's copy, once it answers (lib/scriptos/script-shared). A failed read keeps this device's copy. A change made
  // here while it was on its way is applied after it, so its answer (not this one) is what the page shows.
  const edits = useRef(0);
  useEffect(() => {
    if (!shared) return;
    let alive = true;
    const at = edits.current;
    syncShared(storageKey, 'warning_dismissals', () => readDismissed(storageKey), SHARED)
      .then((v) => { if (!alive || edits.current !== at) return; writeDismissed(storageKey, v); setState({ key: storageKey, ids: v }); })
      .catch(() => {});
    return () => { alive = false; };
  }, [storageKey, shared]);

  // Kept for this visit either way; a device that will not store it is told so (BACKLOG 3.55). With no key there is
  // nothing to keep it under (no script open yet), which is not the device's failure, so nothing is said. For a stored
  // script the one change is applied to the script's current set, so a co-writer's change made meanwhile is kept.
  useEffect(() => {
    const heard = (e: Event) => { const d = (e as CustomEvent<{ key: string; ids: Set<string> }>).detail; if (d.key === storageKey) setState(d); };
    window.addEventListener(CHANGED, heard);
    return () => window.removeEventListener(CHANGED, heard);
  }, [storageKey]);

  const change = useCallback((id: string, dismissed: boolean) => {
    const apply = (from: Set<string>) => { const n = new Set(from); if (dismissed) n.add(id); else n.delete(id); return n; };
    const next = apply(ids);
    if (storageKey && !writeDismissed(storageKey, next) && !shared) toast('This device could not keep that change, so it lasts only until the page is closed.', 'error');
    window.dispatchEvent(new CustomEvent(CHANGED, { detail: { key: storageKey, ids: next } }));
    if (!shared) return;
    const mine = ++edits.current;
    updateShared(storageKey, 'warning_dismissals', (current) => apply(current ?? new Set()), SHARED)
      .then((v) => { if (edits.current !== mine) return; writeDismissed(storageKey, v); setState({ key: storageKey, ids: v }); })
      .catch((e) => tellSharedFailure(e, (m) => toast(m, 'error')));
  }, [ids, storageKey, shared, toast]);
  return {
    ids,
    dismiss: (id: string) => change(id, true),
    restore: (id: string) => change(id, false),
  };
}

/**
 * The script's own consistency warnings about its characters, as a quiet list: each says what it saw and why, jumps to the line, and can be
 * dismissed (kept with the script for everyone who works on it). Derived from the parse; nothing is stored about the warnings themselves.
 */
export function CharacterWarnings({ lines, scenes, rejectedNames, storageKey, onJump, jumpLabel = 'Go to line' }: {
  lines: ScriptLine[];
  scenes: Scene[];
  rejectedNames: readonly string[];
  storageKey: string;
  onJump: (line: number) => void;
  jumpLabel?: string;
}) {
  const all = useMemo(() => checkCharacters(lines, scenes, { rejectedNames }), [lines, scenes, rejectedNames]);
  const { ids, dismiss, restore } = useDismissedWarnings(storageKey);
  const shown = all.filter((w) => !ids.has(w.id));
  const hidden = all.filter((w) => ids.has(w.id));
  const item = (w: CharacterWarning, dismissed: boolean) => (
    <li key={w.id} data-testid="character-warning" data-rule={w.rule} style={{ padding: '10px 12px', borderRadius: 8, background: 'rgba(var(--ink-rgb), 0.04)', border: '1px solid rgba(var(--ink-rgb), 0.08)', display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ fontSize: 11, color: w.severity === 'warn' ? 'var(--warn)' : 'var(--fg-muted)', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)' }}>{RULE_LABELS[w.rule]}</div>
      <div style={{ fontSize: 13, color: 'var(--fg)' }}>{w.message}</div>
      <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{w.reason}</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
        <Button variant="quiet" size="sm" type="button" onClick={() => onJump(w.line)} leftIcon={<ArrowRight size={12} aria-hidden />}>
          {jumpLabel} {w.line + 1}
        </Button>
        {dismissed
          ? <Button variant="quiet" size="sm" type="button" onClick={() => restore(w.id)} aria-label={`Show again: ${w.message}`} leftIcon={<RotateCcw size={12} aria-hidden />}>Show again</Button>
          : <Button variant="quiet" size="sm" type="button" onClick={() => dismiss(w.id)} aria-label={`It is on purpose: ${w.message}`} leftIcon={<EyeOff size={12} aria-hidden />}>It is on purpose</Button>}
      </div>
    </li>
  );
  return (
    <section aria-label="Consistency warnings" data-testid="character-warnings" style={{ marginTop: 20, paddingTop: 12, borderTop: '1px solid rgba(var(--ink-rgb), 0.08)' }}>
      <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--fg-strong)', margin: '0 0 4px' }}>Consistency {shown.length > 0 && <span style={{ color: 'var(--fg-muted)', fontWeight: 400 }}>· {shown.length}</span>}</h3>
      <p style={{ fontSize: 12, color: 'var(--fg-muted)', margin: '0 0 10px' }}>Read from the script itself. Dismissing hides a warning for everyone working on this script.</p>
      {all.length === 0 && <p style={{ fontSize: 12, color: 'var(--fg-muted)', margin: 0 }}>Nothing looks inconsistent: no name spelled two ways, no one speaking after dying.</p>}
      {all.length > 0 && shown.length === 0 && <p style={{ fontSize: 12, color: 'var(--fg-muted)', margin: 0 }}>Every warning is dismissed.</p>}
      {shown.length > 0 && (
        <VerticalFadeScroller maxHeight={shown.length > 4 ? '55dvh' : 'none'} aria-label={shown.length > 4 ? 'All warnings' : undefined}>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>{shown.map((w) => item(w, false))}</ul>
        </VerticalFadeScroller>
      )}
      {hidden.length > 0 && (
        <details style={{ marginTop: 10 }}>
          <summary style={{ fontSize: 12, color: 'var(--fg-muted)', cursor: 'pointer' }}>Dismissed · {hidden.length}</summary>
          <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>{hidden.map((w) => item(w, true))}</ul>
        </details>
      )}
    </section>
  );
}
