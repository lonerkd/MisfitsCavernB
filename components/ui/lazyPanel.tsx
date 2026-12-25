'use client';

// A part of a page loaded when first shown, like `next/dynamic`, that does not take the page with it offline: a part
// whose code cannot be fetched with no signal says so where it would be, and loads when the connection is back.
// Any other failure, and a missing file while online (a new deploy), still throws to the page's error screen.

import React, { useEffect, useState, type ComponentType } from 'react';
import { isChunkLoadError } from '@/lib/errors/chunkPattern';

interface Options { what?: string; loading?: ComponentType }

// Typed as the part itself, so each caller keeps its own props (all of these are function components).
export function lazyPanel<C extends (props: never) => React.ReactNode>(load: () => Promise<C>, { what = 'This part of the page', loading: Loading }: Options = {}): C {
  let loaded: ComponentType<object> | undefined;
  function LazyPanel(props: object) {
    const [state, setState] = useState<{ Part?: ComponentType<object>; offline?: boolean; error?: unknown }>(() => ({ Part: loaded }));
    useEffect(() => {
      if (loaded) return;
      let alive = true;
      const get = () => load().then(
        (part) => { loaded = part as unknown as ComponentType<object>; if (alive) setState({ Part: loaded }); },
        (error: unknown) => { if (alive) setState(!navigator.onLine && isChunkLoadError(error) ? { offline: true } : { error }); },
      );
      void get();
      const again = () => { if (!loaded) void get(); };
      window.addEventListener('online', again);
      return () => { alive = false; window.removeEventListener('online', again); };
    }, []);
    if (state.error) throw state.error;
    if (state.Part) return <state.Part {...props} />;
    if (!state.offline) return Loading ? <Loading /> : null;
    return <p role="status" style={{ margin: 0, padding: 12, fontSize: 12, color: 'var(--fg-muted)' }}>{what} could not load. It will try again when you are back online.</p>;
  }
  return LazyPanel as unknown as C;
}
