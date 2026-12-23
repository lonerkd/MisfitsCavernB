'use client';

import { matchChord } from '@/lib/os/chords';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { postToSplit, splitHref } from '@/lib/split/pane';
import { readKeymapOverrides, resolveKeymap } from '@/lib/island/keymap';

/**
 * In a pane: tell the split page where this pane is, so its bar can name it
 * and a reload restores it. Tabs and views change the URL with
 * history.replaceState, which fires no event, so the URL is also checked on
 * a short interval (panes only).
 */
export function PaneReporter() {
  useEffect(() => {
    let last = '';
    const report = () => {
      const href = window.location.pathname + window.location.search;
      if (href === last) return;
      last = href;
      postToSplit({ type: 'navigated', href, title: document.title });
    };
    report();
    const t = setInterval(report, 400);
    // The chrome (search, the shortcuts panel) belongs to the split page, so a pane hands it the global chords it cannot answer.
    const onKey = (e: KeyboardEvent) => {
      const id = matchChord(e)?.id;
      if (id === 'palette' || id === 'help') {
        e.preventDefault();
        postToSplit({ type: 'chord', id });
        return;
      }
      // The island's switching verbs, Caps+0 (the Map) and Caps+Tab
      // (project): a pane has no island of its own, so the split island
      // answers. Never while typing — Caps Lock letters in the script are
      // capital letters, exactly as on the full-screen island.
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (typeof e.getModifierState !== 'function' || !e.getModifierState('CapsLock')) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      const key = e.key.toLowerCase();
      const verbs = resolveKeymap(readKeymapOverrides()).islandKeys;
      if (key !== verbs.map && !(key === verbs.project && !e.shiftKey)) return;
      e.preventDefault();
      postToSplit({ type: 'chord', id: key === verbs.map ? 'map' : 'project' });
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('popstate', report);
    // Typing in a pane: the split page cannot see focus inside the frame, so
    // the pane says so — on a phone its chrome steps aside for the keyboard.
    const typable = (el: EventTarget | null) => {
      const t = el as HTMLElement | null;
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    };
    const onFocusIn = (e: FocusEvent) => { if (typable(e.target)) postToSplit({ type: 'typing', typing: true }); };
    const onFocusOut = () => { setTimeout(() => { if (!typable(document.activeElement)) postToSplit({ type: 'typing', typing: false }); }, 0); };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => { clearInterval(t); window.removeEventListener('popstate', report); window.removeEventListener('keydown', onKey); document.removeEventListener('focusin', onFocusIn); document.removeEventListener('focusout', onFocusOut); };
  }, []);
  return null;
}

/** Ctrl+\ (⌘\ on a Mac) splits the screen: this page, and its companion beside it. */
export function SplitShortcut() {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (matchChord(e)?.id !== 'split') return;
      if (pathname === '/split' || pathname === '/auth' || /^\/(shared|p|s)\//.test(pathname)) return;
      e.preventDefault();
      router.push(splitHref(window.location.pathname + window.location.search));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router, pathname]);
  return null;
}
