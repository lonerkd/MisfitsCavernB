'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronDown, ListChecks } from 'lucide-react';
import { placeHref } from '@/lib/os/place-href';
import type { BreakdownFocus as Focus, FocusAction, FocusItem } from '@/lib/studio/breakdown-focus';
import { cx } from '../ui';
import s from '../studio.module.css';
import v from './breakdownView.module.css';
import { Skeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';

/**
 * Readiness, the lead of the Breakdown tab: what is blocking the project and what comes next, each with the numbers behind it and a
 * button to the tool that fixes it. Read from the project's own data (lib/studio/breakdown-focus.ts), never ticked by hand.
 */
export function BreakdownFocus({ focus, projectId, onAction, readinessHref }: {
  focus: Focus;
  projectId: string;
  onAction: (a: FocusAction) => void;
  /** The scene-by-scene view of the same readiness. */
  readinessHref?: string;
}) {
  if (focus.state === 'loading') {
    return <Skeleton label="Reading readiness" height={96} radius="md" style={{ marginBottom: 16 }} />;
  }
  const tone = focus.state === 'blocked' ? v.focusBlocked : focus.state === 'clear' ? v.focusClear : '';
  const Icon = focus.state === 'blocked' ? AlertTriangle : focus.state === 'clear' ? CheckCircle2 : ListChecks;
  return (
    <section className={cx(v.focus, tone)} aria-labelledby="bd-focus-title" data-testid="breakdown-focus" data-state={focus.state}>
      <div className={v.focusHead}>
        <Icon size={18} aria-hidden className={v.focusIcon} />
        <div className={v.focusTitles}>
          <h2 id="bd-focus-title" className={v.focusTitle}>{focus.headline}</h2>
          {focus.context && <p className={v.focusContext}>Readiness · {focus.context}</p>}
        </div>
        {readinessHref && focus.state !== 'unphased' && <Link href={readinessHref} className={cx(s.btn, s.small)}>Scene by scene <ArrowRight size={12} aria-hidden /></Link>}
      </div>
      {focus.items.length > 0 && (
        <ol className={v.focusList}>
          {focus.items.map((i) => <FocusRow key={i.id} item={i} projectId={projectId} onAction={onAction} />)}
        </ol>
      )}
      {focus.more > 0 && <p className={v.focusMore}>and {focus.more} more after these.</p>}
    </section>
  );
}

function FocusRow({ item, projectId, onAction }: { item: FocusItem; projectId: string; onAction: (a: FocusAction) => void }) {
  // One line per item — kind, title, the way to fix it — with the numbers behind a tap. A blocker
  // used to be a whole block (label, title, paragraph, button), so eleven of them were eleven
  // screens of scroll (owner, Nov 26, 2026). The kind rides inside the line now, never in a
  // column of its own, so nothing can render outside the card at any width.
  const [open, setOpen] = useState(false);
  const label = <>{item.actionLabel} <ArrowRight size={12} aria-hidden /></>;
  const to = item.to;
  return (
    <li className={cx(v.focusRow, item.kind === 'blocker' && v.focusRowBlocker)} data-kind={item.kind}>
      <Button variant="bare" type="button" className={v.focusToggle} aria-expanded={open} title={item.title} onClick={() => setOpen((x) => !x)}>
        <span className={v.focusKind}>{item.kind === 'blocker' ? 'Blocking' : 'Next'}</span>
        <span className={v.focusRowTitle}>{item.title}</span>
        <ChevronDown size={14} aria-hidden className={open ? v.focusChevOpen : v.focusChev} />
      </Button>
      {'action' in to
        ? <Button type="button" variant="quiet" size="sm" onClick={() => onAction(to.action)}>{label}</Button>
        : <Link href={placeHref(to.place, projectId)} className={cx(s.btn, s.small)}>{label}</Link>}
      {open && <div className={v.focusRowDetail}>{item.detail}</div>}
    </li>
  );
}
