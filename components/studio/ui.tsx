'use client';

import React from 'react';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { InlineSpinner } from '@/components/ui/Loading';
import s from './studio.module.css';
import { Button } from '@/components/ui/Button';

export const cx = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(' ');

export function SectionHeader({ id, title, subtitle, actions }: { id?: string; title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className={s.header}>
      <div>
        <h2 id={id} className={s.title}>{title}</h2>
        {subtitle && <p className={s.subtitle}>{subtitle}</p>}
      </div>
      {actions && <div className={s.actions}>{actions}</div>}
    </div>
  );
}

export function StatusPill({ tone, children, title }: { tone: 'ok' | 'busy' | 'error' | 'idle'; children: React.ReactNode; title?: string }) {
  const toneClass = tone === 'ok' ? s.statusOk : tone === 'busy' ? s.statusBusy : tone === 'error' ? s.statusError : undefined;
  return (
    <span className={cx(s.status, toneClass)} title={title} role="status">
      {tone === 'busy' ? <InlineSpinner /> : <span className={s.dot} aria-hidden />}
      {children}
    </span>
  );
}

// The Studio's switch is the suite's disc (components/ui/DiscSwitch.tsx): one look for every on/off.
export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean; title?: string }) {
  return <DiscSwitch on={on} onChange={onChange} label={label} disabled={disabled} />;
}

export function ErrorBar({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className={s.error} role="alert">
      <span>{message}</span>
      {onRetry && <Button type="button" variant="quiet" size="sm" onClick={onRetry}>Retry</Button>}
    </div>
  );
}

// The Studio's own Modal folded into the suite's one dialog chrome (components/ui/Modal,
// design upgrade 3.72, 2027-01-01): a dialog in the Studio imports it from there.
