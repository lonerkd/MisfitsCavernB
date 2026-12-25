'use client';

// A part of a page loaded when first shown, that can fail without taking the page with it: offline, `next/dynamic`
// throws to the page's error screen. This says so where the part would be, and tries again when the connection is back.

import React, { useEffect, useState, type ComponentType } from 'react';

export function lazyPanel<P extends object>(load: () => Promise<ComponentType<P>>, what: string): ComponentType<P> {
  return function LazyPanel(props: P) {
    const [state, setState] = useState<{ Part?: ComponentType<P>; failed?: boolean }>({});
    useEffect(() => {
      let alive = true;
      const get = () => load().then(
        (Part) => { if (alive) setState({ Part }); },
        () => { if (alive) setState((s) => (s.Part ? s : { failed: true })); },
      );
      void get();
      window.addEventListener('online', get);
      return () => { alive = false; window.removeEventListener('online', get); };
    }, []);
    if (state.Part) return <state.Part {...props} />;
    if (!state.failed) return null;
    return <p role="status" style={{ margin: 0, fontSize: 12, color: 'var(--fg-muted)' }}>{what} could not load. It will try again when you are back online.</p>;
  };
}
