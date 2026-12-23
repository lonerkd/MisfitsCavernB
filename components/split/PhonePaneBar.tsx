'use client';

// The phone form of split screen (owner, Dec 13 2026: split was "still not
// usable on mobile in any capacity"). Two half-height panes squeeze both
// pages into a space neither fits, so on a phone one pane stands at full
// width and full height — both stay mounted, so linked switching and each
// pane's state survive — and this frosted bar at the thumb switches between
// them. The whole card is the button: each pane's name and project, Swap,
// and Close, all at least the 44 pt touch target, clear of the home
// indicator. It sits in flow under the pane, never over it, so neither it
// nor the split island can bury a pane's own controls.

import React from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import s from './phone-pane-bar.module.css';

export type PhonePaneSide = 'a' | 'b';

export interface PhonePane {
  side: PhonePaneSide;
  /** The surface in this pane ("Script", "Scenes"…). */
  label: string;
  /** The project it works in, by name, when it works in one. */
  projectTitle: string | null;
  /** Linked attention landed here while the other pane was showing. */
  updated?: boolean;
}

export function PhonePaneBar({ panes, active, onSelect, onSwap, onClose }: {
  panes: PhonePane[];
  active: PhonePaneSide;
  onSelect: (side: PhonePaneSide) => void;
  onSwap: () => void;
  onClose: () => void;
}) {
  return (
    <nav className={s.bar} aria-label="Split panes" data-phone-pane-bar>
      {panes.map((pane, i) => (
        <Button
          key={pane.side}
          type="button"
          variant="ghost"
          size="lg"
          className={`${s.card} ${pane.side === active ? s.cardOn : ''}`}
          aria-pressed={pane.side === active}
          aria-label={`Show ${i === 0 ? 'first' : 'second'} pane: ${pane.label}${pane.projectTitle ? ` in ${pane.projectTitle}` : ''}${pane.updated && pane.side !== active ? ' (updated)' : ''}`}
          onClick={() => onSelect(pane.side)}
        >
          <span className={s.cardLabel}>
            {pane.label}
            {pane.updated && pane.side !== active && <span className={s.dot} aria-hidden />}
          </span>
          <span className={s.cardSub}>{pane.projectTitle ?? (i === 0 ? 'First pane' : 'Second pane')}</span>
        </Button>
      ))}
      <Button type="button" variant="ghost" size="lg" className={s.action} aria-label="Swap the panes" onClick={onSwap}>
        <ArrowLeftRight className={s.icon} aria-hidden />
        <span>Swap</span>
      </Button>
      <Button type="button" variant="ghost" size="lg" className={s.action} aria-label="Close split screen" onClick={onClose}>
        <X className={s.icon} aria-hidden />
        <span>Close</span>
      </Button>
    </nav>
  );
}
