'use client';
import { useCallback, useState } from 'react';

/** A section's open/closed state, kept on this device (a layout preference, not an account setting). */
export function usePersistedOpen(key: string, initial = true): [boolean, () => void] {
  const [open, setOpen] = useState<boolean>(() => {
    try {
      if (typeof window === 'undefined') return initial;
      const v = localStorage.getItem(key);
      return v === null ? initial : v === '1';
    } catch { return initial; }
  });
  const toggle = useCallback(() => {
    setOpen((o) => {
      try { localStorage.setItem(key, o ? '0' : '1'); } catch { /* device-level only */ }
      return !o;
    });
  }, [key]);
  return [open, toggle];
}
