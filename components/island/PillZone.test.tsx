// @vitest-environment jsdom
// Zone registrations (Caps remainder, 2026-12-13): hovering, focusing or
// pinning the thing itself publishes its verb-slotted controls; the child
// keeps its own handlers and no wrapper box is added.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

afterEach(cleanup);
import { PillProvider, usePill } from '@/lib/os/PillContext';
import { PillZone } from './PillZone';

function Probe() {
  const { activeDescriptor, contextSource } = usePill();
  return <output data-testid="probe">{contextSource}:{activeDescriptor?.title ?? 'none'}:{activeDescriptor?.actions?.map((a) => `${a.slot}=${a.label}`).join(',') ?? ''}</output>;
}

describe('PillZone', () => {
  it('hover publishes the zone, leave withdraws it, click pins it past hover-out', () => {
    const own = vi.fn();
    render(
      <PillProvider>
        <Probe />
        <PillZone descriptor={{ module: 'jobs', title: 'Gaffer', actions: [{ id: 'apply', slot: 'create', label: 'Apply', onClick: () => {} }] }}>
          <article onClick={own}>Gaffer card</article>
        </PillZone>
      </PillProvider>,
    );
    const card = screen.getByText('Gaffer card');
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
    fireEvent.mouseEnter(card);
    expect(screen.getByTestId('probe').textContent).toBe('hover:Gaffer:create=Apply');
    expect(card.dataset.mcZone).toBe('hover');
    fireEvent.mouseLeave(card);
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
    fireEvent.click(card);
    expect(own).toHaveBeenCalledTimes(1); // the child's own handler still runs
    fireEvent.mouseLeave(card);
    expect(screen.getByTestId('probe').textContent).toBe('selected:Gaffer:create=Apply');
    expect(card.dataset.mcZone).toBe('selected');
  });

  it('keyboard focus is hover; a null descriptor registers nothing', () => {
    render(
      <PillProvider>
        <Probe />
        <PillZone descriptor={{ module: 'crew', title: 'Sam', actions: [{ id: 'm', slot: 'people', label: 'Message', onClick: () => {} }] }}>
          <a href="#sam">Sam</a>
        </PillZone>
        <PillZone descriptor={null}><span>Plain</span></PillZone>
      </PillProvider>,
    );
    fireEvent.focus(screen.getByText('Sam'));
    expect(screen.getByTestId('probe').textContent).toBe('hover:Sam:people=Message');
    fireEvent.focusOut(screen.getByText('Sam'));
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
    fireEvent.mouseEnter(screen.getByText('Plain'));
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
  });
});
