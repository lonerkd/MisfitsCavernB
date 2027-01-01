'use client';

import { useEffect, useRef } from 'react';

/**
 * A link that names a part of a long view (`…&view=schedule#call-sheets`) should land on that part, not on the list above it.
 * The view's data loads after the page does, so the part scrolls itself into view once it is `ready`, once per visit.
 * `placeHref` (lib/os/place-href.ts) builds those links: one entry there, one `id` on the part, this hook in its view.
 */
export function useArriveAtAnchor(id: string, ready: boolean) {
  const arrived = useRef(false);
  useEffect(() => {
    if (!ready || arrived.current || typeof window === 'undefined' || window.location.hash !== `#${id}`) return;
    arrived.current = true;
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }));
  }, [id, ready]);
}
