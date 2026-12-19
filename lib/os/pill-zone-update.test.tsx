// @vitest-environment jsdom
// A zone whose owner re-renders with a fresh descriptor (new closures, same words) while the zone
// is hovered or pinned must settle. Before, the update changed the island's state, which re-rendered
// the owner, which updated the zone again: the Library's section pills rewrote the page at about
// 200 commits a second after one click (the scheduled studio-journey spec could not type a link).
import React, { useEffect } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PillProvider, usePill } from './PillContext';
import { PillZone } from '@/components/island/PillZone';

afterEach(cleanup);

let owner = 0;
let held: ReturnType<typeof usePill>;

function Owner({ label }: { label: string }) {
  const pill = usePill(); // the owner reads the island's state, as the Studio page does
  useEffect(() => { held = pill; owner++; });
  return (
    <PillZone descriptor={{ module: 'studio', title: 'Library', actions: [{ id: 'open', label, slot: 'open', onClick: () => void pill }] }}>
      <button type="button">zone</button>
    </PillZone>
  );
}

describe('a held zone', () => {
  it('settles when its owner re-renders with the same words', async () => {
    render(<PillProvider><Owner label="Open" /></PillProvider>);
    await act(async () => { fireEvent.click(screen.getByText('zone')); });
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    const settled = owner;
    await act(async () => { await new Promise((r) => setTimeout(r, 100)); });
    expect(owner).toBe(settled);
    expect(held.zoneActive).toBe(true);
  });

  it('still takes a descriptor that says something new', async () => {
    const { rerender } = render(<PillProvider><Owner label="Open" /></PillProvider>);
    await act(async () => { fireEvent.click(screen.getByText('zone')); });
    await act(async () => { rerender(<PillProvider><Owner label="Open Library" /></PillProvider>); });
    expect(held.activeDescriptor?.actions?.[0]?.label).toBe('Open Library');
  });

  it('stays selected when the mouse or focus comes back after a pin (a phone sends both after a long-press)', async () => {
    const { container } = render(<PillProvider><Owner label="Open" /></PillProvider>);
    await act(async () => { fireEvent.click(screen.getByText('zone')); });
    const zone = container.querySelector('[data-mc-zone]') as HTMLElement;
    expect(zone.dataset.mcZone).toBe('selected');
    await act(async () => { fireEvent.mouseEnter(zone); fireEvent.focus(zone); });
    expect(zone.dataset.mcZone).toBe('selected');
    await act(async () => { fireEvent.mouseLeave(zone); fireEvent.blur(zone); });
    expect(zone.dataset.mcZone).toBe('selected');
  });
});
