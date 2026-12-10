'use client';

import { Eye } from 'lucide-react';
import s from '../studio.module.css';

/** Shown in a record tool the person reads but does not save in, with the reason (`useSettingsList`'s `readOnlyReason`).
 *  No reason yet means the permission is still being asked: show nothing rather than guess one. */
export function ReadOnlyNote({ reason }: { reason?: string | null }) {
  if (!reason) return null;
  return (
    <p className={s.hint} role="note" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      <Eye size={12} aria-hidden /> {reason}
    </p>
  );
}
