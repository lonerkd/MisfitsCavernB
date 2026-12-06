'use client';

import React from 'react';
import { CloudOff } from 'lucide-react';
import { useStaleCopy } from '@/lib/studio/stale-copy';
import s from './studio.module.css';

/** Says so when a Studio list is the copy this device saved and not the live rows: saving needs the connection back. */
export function StaleCopyBanner() {
  const { count, oldest } = useStaleCopy();
  if (!count || !oldest) return null;
  const at = new Date(oldest).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return (
    <p className={s.hint} role="status" data-testid="stale-copy" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 12px' }}>
      <CloudOff size={13} aria-hidden />
      <span>No connection: this is the copy saved on this device{count > 1 ? ` (${count} lists, the oldest from ${at})` : ` from ${at}`}. You can read it; changes are saved once you are back online.</span>
    </p>
  );
}
