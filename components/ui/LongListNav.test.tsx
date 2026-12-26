// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LongListNav, longListKeyDown, useLongListChoice } from './LongListNav';

afterEach(() => { cleanup(); localStorage.clear(); });

describe('LongListNav — jump, grouping, density in one sticky bar', () => {
  it('jumps on Enter and says plainly when nothing matches', () => {
    const onJump = vi.fn((q: string) => q === '12');
    render(<LongListNav label="Scene list" jumpLabel="Jump to scene" jumpPlaceholder="Jump to scene…"
      onJump={onJump} density="comfortable" onDensity={vi.fn()} />);
    const input = screen.getByLabelText('Jump to scene');
    fireEvent.change(input, { target: { value: 'harbour' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onJump).toHaveBeenCalledWith('harbour');
    expect(screen.getByRole('status').textContent).toContain('No scene matches');
    fireEvent.change(input, { target: { value: '12' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('a surface can name what it jumps to (missLabel)', () => {
    render(<LongListNav label="Location list" jumpLabel="Jump to location" jumpPlaceholder="Jump…" missLabel="No location matches"
      onJump={() => false} density="comfortable" onDensity={vi.fn()} />);
    const input = screen.getByLabelText('Jump to location');
    fireEvent.change(input, { target: { value: 'cave' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByRole('status').textContent).toContain('No location matches');
  });

  it('"/" focuses the jump box, but never while typing in a field', () => {
    render(<>
      <input aria-label="Elsewhere" />
      <LongListNav label="Scene list" jumpLabel="Jump to scene" jumpPlaceholder="Jump to scene…"
        onJump={() => true} density="comfortable" onDensity={vi.fn()} />
    </>);
    fireEvent.keyDown(document.body, { key: '/' });
    expect(document.activeElement).toBe(screen.getByLabelText('Jump to scene'));
    const elsewhere = screen.getByLabelText('Elsewhere');
    elsewhere.focus();
    fireEvent.keyDown(elsewhere, { key: '/' });
    expect(document.activeElement).toBe(elsewhere);
  });

  it('density rides the stepped disc and steps to compact', () => {
    const onDensity = vi.fn();
    render(<LongListNav label="Scene list" jumpLabel="Jump to scene" jumpPlaceholder="Jump to scene…"
      onJump={() => true} density="comfortable" onDensity={onDensity} />);
    fireEvent.click(screen.getByRole('slider', { name: 'Density' }));
    expect(onDensity).toHaveBeenCalledWith('compact');
  });

  it('renders the surface groups in the FilterBar language', () => {
    const onGroup = vi.fn();
    render(<LongListNav label="Scene list" jumpLabel="Jump to scene" jumpPlaceholder="Jump to scene…"
      onJump={() => true} density="compact" onDensity={vi.fn()}
      groups={[{ name: 'Group', value: 'day', onChange: onGroup, options: [
        { value: 'day', label: 'Day' }, { value: 'location', label: 'Location' },
      ] }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Location' }));
    expect(onGroup).toHaveBeenCalledWith('location');
  });
});

describe('longListKeyDown — j/k traversal between rows', () => {
  function Rows() {
    return (
      <div onKeyDown={longListKeyDown}>
        {[1, 2, 3].map((i) => <button key={i} type="button" data-longlist-row>Scene {i}</button>)}
        <input aria-label="Inside" />
      </div>
    );
  }

  it('moves focus with j/k and arrows, clamping at the ends', () => {
    Element.prototype.scrollIntoView = vi.fn();
    render(<Rows />);
    const rows = [1, 2, 3].map((i) => screen.getByRole('button', { name: `Scene ${i}` }));
    rows[0].focus();
    fireEvent.keyDown(rows[0], { key: 'j' });
    expect(document.activeElement).toBe(rows[1]);
    fireEvent.keyDown(rows[1], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(rows[2]);
    fireEvent.keyDown(rows[2], { key: 'j' });
    expect(document.activeElement).toBe(rows[2]);
    fireEvent.keyDown(rows[2], { key: 'k' });
    expect(document.activeElement).toBe(rows[1]);
    fireEvent.keyDown(rows[1], { key: 'End' });
    expect(document.activeElement).toBe(rows[2]);
    fireEvent.keyDown(rows[2], { key: 'Home' });
    expect(document.activeElement).toBe(rows[0]);
  });

  it('never hijacks typing inside the list', () => {
    render(<Rows />);
    const inside = screen.getByLabelText('Inside');
    inside.focus();
    fireEvent.keyDown(inside, { key: 'j' });
    expect(document.activeElement).toBe(inside);
  });
});

describe('useLongListChoice — device-local persistence', () => {
  function Probe() {
    const [density, setDensity] = useLongListChoice('mc_test_probe_density', ['comfortable', 'compact'] as const, 'comfortable');
    return <button type="button" onClick={() => setDensity('compact')}>{density}</button>;
  }

  it('adopts the stored choice and writes changes back', () => {
    localStorage.setItem('mc_test_probe_density', 'compact');
    render(<Probe />);
    expect(screen.getByRole('button').textContent).toBe('compact');
    cleanup();
    localStorage.clear();
    render(<Probe />);
    expect(screen.getByRole('button').textContent).toBe('comfortable');
    fireEvent.click(screen.getByRole('button'));
    expect(localStorage.getItem('mc_test_probe_density')).toBe('compact');
  });
});
