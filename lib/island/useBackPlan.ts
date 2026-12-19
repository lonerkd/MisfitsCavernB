'use client';

import { useEffect, useState, type MouseEvent } from 'react';
import { PARENT, planBack, type BackPlan } from './back';
import { closeTopOverlay } from '@/lib/os/overlayStack';

interface NavigationLike {
  entries(): { url: string | null }[];
  currentEntry: { index: number } | null;
  addEventListener(type: 'currententrychange', cb: () => void): void;
  removeEventListener(type: 'currententrychange', cb: () => void): void;
}

// Without the Navigation API, what this tab is known to have walked through. Module-level, so every back control on the page
// (the island, the phone's pill, the editor's bar) shares one record however often each of them mounts.
const walk = { current: null as string | null, previous: null as string | null, enteredAt: 0, popped: false, listening: false };

function noteWalk(pathname: string): void {
  if (typeof window === 'undefined') return;
  if (!walk.listening) {
    walk.listening = true;
    // A browser back or forward: where one more step back lands is no longer known, so the parent is used instead.
    window.addEventListener('popstate', () => { walk.popped = true; walk.previous = null; });
  }
  if (walk.current === pathname) return;
  walk.previous = walk.popped || walk.current === null ? null : walk.current;
  walk.current = pathname;
  walk.enteredAt = window.history.length;
  walk.popped = false;
}

/** What a back control should do on this page (`planBack`); re-read whenever the page or the history changes. */
export function useBackPlan(pathname: string): BackPlan {
  const [plan, setPlan] = useState<BackPlan>(PARENT);
  useEffect(() => {
    noteWalk(pathname);
    const nav = (window as unknown as { navigation?: NavigationLike }).navigation;
    const read = () => {
      const index = nav?.currentEntry?.index ?? -1;
      setPlan(planBack({
        currentPath: window.location.pathname,
        entries: nav && index >= 0 ? nav.entries().map((e) => e.url) : null,
        index,
        origin: window.location.origin,
        previousPath: walk.popped ? null : walk.previous,
        samePageEntries: window.history.length - walk.enteredAt,
      }));
    };
    read();
    nav?.addEventListener('currententrychange', read);
    window.addEventListener('popstate', read);
    return () => { nav?.removeEventListener('currententrychange', read); window.removeEventListener('popstate', read); };
  }, [pathname]);

  return plan;
}

/**
 * The click of a back control whose link points at the page's logical parent. A layer over the page (the Lounge's search, Capture)
 * is where the person just was, so it closes first; then back returns to the page they were on, and the link's own href (the
 * parent) is followed only when there is no such page. A modified or middle click opens the link elsewhere and is left alone.
 */
export function followBack(e: MouseEvent, plan: BackPlan): void {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  if (closeTopOverlay()) { e.preventDefault(); return; }
  if (plan.kind !== 'history') return;
  e.preventDefault();
  window.history.go(-plan.steps);
}
