'use client';

// A part of a page loaded when first shown, like `next/dynamic`, that does not take the page with it offline: a part
// whose code cannot be fetched with no signal says so where it would be, and loads when the connection is back.
// Any other failure, and a missing file while online (a new deploy), still throws to the page's error screen.

import React, { useEffect, useState, type ComponentType } from 'react';
import { isChunkLoadError } from '@/lib/errors/chunkPattern';
import { Button } from '@/components/ui/Button';

// `dialog`: the part is a full-screen dialog, so its note is one too (in the page flow it would sit unseen behind).
// `silent`: a part with nothing to show where it sits (a key handler, a background sender, app chrome), so no note.
interface Options { what?: string; loading?: ComponentType; dialog?: boolean; silent?: boolean }

// Typed as the part itself, so each caller keeps its own props (all of these are function components).
export function lazyPanel<C extends (props: never) => React.ReactNode>(load: () => Promise<C>, { what = 'This part of the page', loading: Loading, dialog, silent }: Options = {}): C {
  let loaded: ComponentType<object> | undefined;
  // When this part last failed to load with no signal. Right after the signal returns, the network can still refuse a
  // request for a moment, so a missing file within this window is tried again a few times before it counts as a fault.
  let offlineAt = 0;
  const SETTLE_MS = 30_000;
  // The window runs from when the signal comes back, however long it was gone: registered when the part is declared, so it
  // is already set when a retry (or a part opened at that moment) fails.
  if (typeof window !== 'undefined') window.addEventListener('online', () => { if (!loaded) offlineAt = Date.now(); });
  function LazyPanel(props: object) {
    const [state, setState] = useState<{ Part?: ComponentType<object>; offline?: boolean; error?: unknown }>(() => ({ Part: loaded }));
    useEffect(() => {
      if (loaded) return;
      let alive = true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const get = (tries = 0): Promise<void> => load().then(
        (part) => { loaded = part as unknown as ComponentType<object>; if (alive) setState({ Part: loaded }); },
        (error: unknown) => {
          if (!alive) return;
          if (!navigator.onLine && isChunkLoadError(error)) { offlineAt = Date.now(); setState({ offline: true }); return; }
          if (isChunkLoadError(error) && tries < 3 && Date.now() - offlineAt < SETTLE_MS) {
            setState({ offline: true });
            timer = setTimeout(() => { if (alive && !loaded) void get(tries + 1); }, 700 * (tries + 1));
            return;
          }
          setState({ error });
        },
      );
      void get();
      const again = () => { if (!loaded) void get(); };
      window.addEventListener('online', again);
      return () => { alive = false; clearTimeout(timer); window.removeEventListener('online', again); };
    }, []);
    if (state.error) throw state.error;
    if (state.Part) return <state.Part {...props} />;
    if (!state.offline) return Loading ? <Loading /> : null;
    if (silent) return null;
    const note = <p role="status" style={{ margin: 0, padding: 12, fontSize: 12, color: 'var(--fg-muted)' }}>{what} could not load. It will try again when you are back online.</p>;
    if (!dialog) return note;
    const close = (props as { onClose?: () => void }).onClose;
    return (
      <div role="dialog" aria-modal="true" aria-label="Could not load" onKeyDown={(e) => { if (e.key === 'Escape') close?.(); }}
        style={{ position: 'fixed', inset: 0, zIndex: 'var(--z-modal)', background: 'var(--scrim-flat)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'max(16px, var(--mc-safe-top)) max(16px, var(--mc-safe-right)) max(16px, var(--mc-safe-bottom)) max(16px, var(--mc-safe-left))' }}>
        <div style={{ background: 'var(--surface)', borderRadius: 14, padding: 20, maxWidth: 360, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center' }}>
          {note}
          <Button variant="quiet" size="sm" autoFocus onClick={close}>Close</Button>
        </div>
      </div>
    );
  }
  return LazyPanel as unknown as C;
}
