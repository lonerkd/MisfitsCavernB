'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';

/**
 * A sheet that rises from the bottom of the screen: the phone's replacement for a side panel or a menu. It keeps clear of the
 * home indicator (safe area) and of the keyboard, scrolls inside itself, closes on its backdrop, its close button and Escape,
 * and hands focus back to whatever opened it. In landscape it takes at most 92% of a short screen. Its foot clears the island
 * as it stands — resting reserve or the open deck, whichever is taller — so the last rows are never trapped under the deck
 * (owner shot, Nov 27, 2026: the Tools sheet's track list running under the expanded island).
 */
export function BottomSheet({ open, onClose, title, children, keyboard = 0, full = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; keyboard?: number; full?: boolean }) {
  const panel = useRef<HTMLDivElement>(null);
  // The owner hands a new onClose on every render; read it from a ref, so that only opening and closing move focus
  // (re-running on each render pulled focus out of the field being typed in).
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!open) return;
    const from = document.activeElement as HTMLElement | null;
    panel.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); from?.focus?.(); };
  }, [open]);
  if (!open) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 200 }}>
      <div onClick={onClose} aria-hidden style={{ position: 'absolute', inset: 0, background: 'color-mix(in srgb, var(--bg) 65%, transparent)' }} />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} style={{
        position: 'absolute', left: 0, right: 0, bottom: keyboard, maxHeight: keyboard ? `calc(100dvh - ${keyboard}px - var(--mc-safe-top) - 8px)` : full ? 'min(96%, calc(100dvh - var(--mc-safe-top) - 8px))' : 'min(92%, calc(100dvh - var(--mc-safe-top) - 8px))', minHeight: full && !keyboard ? '70%' : undefined, display: 'flex', flexDirection: 'column',
        background: 'var(--bg-2)', color: 'var(--fg)', borderTopLeftRadius: 20, borderTopRightRadius: 20, boxShadow: '0 -20px 60px color-mix(in srgb, var(--bg) 70%, transparent)', outline: 'none',
        // With the keyboard up the island and the home indicator are under it: reserving for them left a sideways sheet no room.
        paddingBottom: keyboard ? 0 : 'calc(env(safe-area-inset-bottom) + max(var(--taskbar-height, 0px), var(--island-height, 0px) + var(--mc-dock-gap)))', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', padding: '12px 8px 4px 20px', flexShrink: 0 }}>
          <h2 style={{ margin: 0, flex: 1, fontSize: 16, fontWeight: 600 }}>{title}</h2>
          <IconButton label="Close" size="lg" onClick={onClose}><X size={20} aria-hidden /></IconButton>
        </div>
        <div style={{ overflowY: 'auto', overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch', padding: '4px 16px 16px', flex: 1, minHeight: 0 }}>{children}</div>
      </div>
    </div>
  );
}
