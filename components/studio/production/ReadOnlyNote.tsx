'use client';

import { Eye } from 'lucide-react';
import { NOT_YOURS } from './useSettingsList';
import s from '../studio.module.css';

/** Shown in a record tool the person reads but does not save in, with the reason (`useSettingsList`'s `readOnlyReason`). */
export function ReadOnlyNote({ reason }: { reason?: string | null }) {
  return (
    <p className={s.hint} role="note" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      <Eye size={12} aria-hidden /> {reason || NOT_YOURS}
    </p>
  );
}
