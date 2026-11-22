'use client';

// A row that scrolls sideways should say so: a soft fade on the side that still has something hidden past it (the `mc-scroll-fade` class in
// globals.css reads these two data attributes). Put `ref` and `fadeProps` on the scrolling element and add the class `mc-scroll-fade`.
import { useCallback, useEffect, useState } from 'react';
import { scrollEdges } from '@/lib/studio/scroll-edges';

export function useScrollEdges<T extends HTMLElement = HTMLElement>() {
  const [el, setEl] = useState<T | null>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const ref = useCallback((node: T | null) => setEl(node), []);

  useEffect(() => {
    if (!el) return;
    const update = () => setEdges((prev) => {
      const n = scrollEdges(el.scrollLeft, el.clientWidth, el.scrollWidth);
      return n.left === prev.left && n.right === prev.right ? prev : n;
    });
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    // The content can grow after the first measure (fonts load, items arrive): watch the row's children too.
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(update) : null;
    mo?.observe(el, { childList: true, subtree: true });
    return () => { el.removeEventListener('scroll', update); ro?.disconnect(); mo?.disconnect(); };
  }, [el]);

  const fadeProps = {
    'data-more-left': edges.left || undefined,
    'data-more-right': edges.right || undefined,
  } as const;
  return { ref, edges, fadeProps };
}
