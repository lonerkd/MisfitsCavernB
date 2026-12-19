// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { clampRailPair, clampRailWidth, PanelResizeHandle, RAIL } from './panelResize';

afterEach(cleanup);

describe('rail widths (Dec 12 panels)', () => {
  it('defaults and ranges are the spec: left 300/232–560, right 320/248–720', () => {
    expect(RAIL.left).toMatchObject({ def: 300, min: 232, max: 560 });
    expect(RAIL.right).toMatchObject({ def: 320, min: 248, max: 720 });
  });

  it('clamps to min, max and the viewport share', () => {
    expect(clampRailWidth('right', 100, 1600, 300)).toBe(248);
    expect(clampRailWidth('right', 5000, 1600, 300)).toBe(720);
    expect(clampRailWidth('left', 5000, 1000, 0)).toBe(450); // 45vw
    expect(clampRailWidth('right', 5000, 1000, 0)).toBe(520); // pair cap 1000−480 beats 55vw
  });

  it('the pair never squeezes the script below 480', () => {
    const { left, right } = clampRailPair(560, 720, 1280);
    expect(left + right).toBeLessThanOrEqual(1280 - 480);
    const wide = clampRailPair(300, 320, 1920);
    expect(wide).toEqual({ left: 300, right: 320 });
  });

  it('keyboard: arrows widen the right rail leftwards, Home/End hit the ends, double-click resets', () => {
    const onWidth = vi.fn();
    render(<PanelResizeHandle side="right" width={320} otherWidth={300} viewportW={1600} onWidth={onWidth} />);
    const handle = screen.getByRole('separator', { name: 'Resize tools panel' });
    expect(handle.getAttribute('aria-valuenow')).toBe('320');
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    expect(onWidth).toHaveBeenLastCalledWith(336);
    fireEvent.keyDown(handle, { key: 'ArrowRight', shiftKey: true });
    expect(onWidth).toHaveBeenLastCalledWith(256);
    fireEvent.keyDown(handle, { key: 'Home' });
    expect(onWidth).toHaveBeenLastCalledWith(248);
    fireEvent.doubleClick(handle);
    expect(onWidth).toHaveBeenLastCalledWith(320);
  });

  it('keyboard mirrors for the left rail', () => {
    const onWidth = vi.fn();
    render(<PanelResizeHandle side="left" width={300} otherWidth={320} viewportW={1600} onWidth={onWidth} />);
    const handle = screen.getByRole('separator', { name: 'Resize scenes panel' });
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(onWidth).toHaveBeenLastCalledWith(316);
  });
});
