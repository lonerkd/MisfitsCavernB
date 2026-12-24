'use client';

import { useEffect, useRef, useState } from 'react';
import { afterPress } from '@/lib/island/after-press';
import { barAside, type BarAside } from '@/lib/os/usePhone';

/**
 * The step-aside (barAside) wired to focus, for the bar, the island and the rooms. It steps aside at once; it comes back only
 * once no pointer is down: a press on a button takes focus off the field, and a bar returning mid-press took the release,
 * so the first tap on a button near the foot of a phone screen did nothing.
 */
export function useBarAside(seen: number, isEditable: (el: Element | null) => boolean, enabled = true): BarAside {
  const [aside, setAside] = useState<BarAside>('off');
  // One per mount: it has to know a press is down even if `seen` changes during it.
  const gateRef = useRef<ReturnType<typeof afterPress> | null>(null);
  useEffect(() => {
    const gate = afterPress(window);
    gateRef.current = gate;
    return () => gate.dispose();
  }, []);
  useEffect(() => {
    const gate = gateRef.current;
    if (!enabled || !gate) return;
    const read = () => {
      const editable = isEditable(document.activeElement);
      if (editable) { gate.cancel(); setAside((prev) => barAside(prev, seen, true)); return; }
      gate.run(() => setAside('off'));
    };
    read();
    document.addEventListener('focusin', read);
    document.addEventListener('focusout', read);
    return () => { document.removeEventListener('focusin', read); document.removeEventListener('focusout', read); };
  }, [seen, isEditable, enabled]);
  return aside;
}
