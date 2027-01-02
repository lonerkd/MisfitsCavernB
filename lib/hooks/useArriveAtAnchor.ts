'use client';

import { useEffect, useRef } from 'react';

/**
 * A link that names a part of a long view (`…&view=schedule#call-sheets`) should land on that part, not on the list above it.
 * The view's data loads after the page does, so the part scrolls itself into view once it is `ready`, once per visit.
 * `placeHref` (lib/os/place-href.ts) builds those links: one entry there, one `id` on the part, this hook in its view.
 * A part inside a collapsed `<details>` opens its sections first; the part takes focus so a keyboard continues from it.
 */
export function useArriveAtAnchor(id: string, ready: boolean) {
  const arrived = useRef(false);
  useEffect(() => {
    if (!ready || arrived.current || typeof window === 'undefined' || window.location.hash !== `#${id}`) return;
    arrived.current = true;
    // The list may draw a moment after its data is ready: look for the part for about two seconds, then give up quietly.
    let tries = 0;
    const go = () => {
      const el = document.getElementById(id);
      if (!el) { if (++tries < 120) requestAnimationFrame(go); return; }
      for (let p = el.parentElement; p; p = p.parentElement) if (p instanceof HTMLDetailsElement) p.open = true;
      el.scrollIntoView({ block: 'start' });
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
    };
    requestAnimationFrame(go);
  }, [id, ready]);
}
