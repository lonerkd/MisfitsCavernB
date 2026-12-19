'use client';

// A zone registration (Caps layer, owner 2026-12-12): wrap the thing itself —
// a card, a row, a channel — and while it is hovered, focused or clicked to
// pin, its controls own the digit row (selection > hover > page; the deck
// names the winner and the thing wears the outline). On a phone, where
// there is no hover, a touch hold pins the zone the same way (the press
// itself lives in usePillZone, so every zone — rooms included — gets it
// from this one merge, never a per-surface hack). The child keeps its own
// handlers and layout: this clones it and merges the zone's, so registering
// a surface never adds a wrapper box or moves a pixel. Controls declare
// their verb slot (lib/island/keymap.ts VERB_GRAMMAR), never a digit.

import React from 'react';
import { usePillZone, type PillZoneDescriptor } from '@/lib/os/PillContext';

type Handler = ((e: never) => void) | undefined;

export function PillZone({ descriptor, depth = 2, children }: {
  descriptor: PillZoneDescriptor | null;
  depth?: number;
  children: React.ReactElement;
}) {
  const zone = usePillZone(descriptor, depth);
  if (!descriptor) return children;
  const child = children as React.ReactElement<Record<string, Handler>>;
  const merge = (own: Handler, zoneHandler: (e: never) => void) => (e: never) => {
    own?.(e);
    zoneHandler(e);
  };
  return React.cloneElement(child, {
    onMouseEnter: merge(child.props.onMouseEnter, zone.onMouseEnter as (e: never) => void),
    onMouseLeave: merge(child.props.onMouseLeave, zone.onMouseLeave as (e: never) => void),
    onClick: merge(child.props.onClick, zone.onClick as (e: never) => void),
    onFocus: merge(child.props.onFocus, zone.onFocus as (e: never) => void),
    onBlur: merge(child.props.onBlur, zone.onBlur as (e: never) => void),
    onPointerDown: merge(child.props.onPointerDown, zone.onPointerDown as (e: never) => void),
    onPointerMove: merge(child.props.onPointerMove, zone.onPointerMove as (e: never) => void),
    onPointerUp: merge(child.props.onPointerUp, zone.onPointerUp as (e: never) => void),
    onPointerCancel: merge(child.props.onPointerCancel, zone.onPointerCancel as (e: never) => void),
    onPointerLeave: merge(child.props.onPointerLeave, zone.onPointerLeave as (e: never) => void),
    onContextMenu: merge(child.props.onContextMenu, zone.onContextMenu as (e: never) => void),
  });
}
