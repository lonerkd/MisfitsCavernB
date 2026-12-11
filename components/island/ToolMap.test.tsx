// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
afterEach(cleanup);
import { fireEvent, render, screen } from '@testing-library/react';
import { ToolMap } from './ToolMap';

describe('the Map', () => {
  it('lights the current place and pre-highlights the previous one for the bounce', () => {
    window.localStorage.setItem('mc_place_mru', JSON.stringify(['money', 'schedule']));
    const onGo = vi.fn();
    render(<ToolMap current="money" projectId="p1" compact={false} onGo={onGo} onClose={() => {}} />);
    expect(screen.getByRole('option', { name: /Money/ }).dataset.lit).toBe('true');
    const schedule = screen.getByRole('option', { name: /Schedule/ });
    expect(schedule.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByLabelText('Filter places'), { key: 'Enter' });
    expect(onGo).toHaveBeenCalledWith('/studio?tab=production&view=schedule');
  });

  it('dims non-matches in place and Shift+Enter opens beside', () => {
    window.localStorage.setItem('mc_place_mru', JSON.stringify(['schedule']));
    const onGo = vi.fn();
    render(<ToolMap current="schedule" projectId="p1" compact={false} onGo={onGo} onClose={() => {}} />);
    const filter = screen.getByLabelText('Filter places');
    fireEvent.change(filter, { target: { value: 'breakdown' } });
    expect(screen.getByRole('option', { name: /Schedule/ }).dataset.dim).toBe('true');
    expect(screen.getByRole('option', { name: /Breakdown/ }).dataset.dim).toBeUndefined();
    fireEvent.mouseEnter(screen.getByRole('option', { name: /Breakdown/ }));
    fireEvent.keyDown(filter, { key: 'Enter', shiftKey: true });
    expect(onGo.mock.calls[0][0]).toContain('/split');
    expect(onGo.mock.calls[0][0]).toContain(encodeURIComponent('section=breakdown'));
  });

  it('on split, Enter goes to the focused pane and Shift+Enter to the other (onGoBeside, no new split)', () => {
    window.localStorage.setItem('mc_place_mru', JSON.stringify(['schedule']));
    const onGo = vi.fn();
    const onGoBeside = vi.fn();
    render(<ToolMap current="schedule" projectId="p1" compact={false} onGo={onGo} onGoBeside={onGoBeside} onClose={() => {}} />);
    const filter = screen.getByLabelText('Filter places');
    fireEvent.mouseEnter(screen.getByRole('option', { name: /Breakdown/ }));
    fireEvent.keyDown(filter, { key: 'Enter', shiftKey: true });
    expect(onGoBeside).toHaveBeenCalledWith('/studio?tab=story&section=breakdown');
    expect(onGo).not.toHaveBeenCalled();
  });

  it('arrows move spatially across columns', () => {
    window.localStorage.removeItem('mc_place_mru');
    render(<ToolMap current="overview" projectId="p1" compact={false} onGo={() => {}} onClose={() => {}} />);
    const filter = screen.getByLabelText('Filter places');
    fireEvent.keyDown(filter, { key: 'ArrowRight' });
    // Project column row 0 -> Write column row 0 = Script.
    expect(screen.getByRole('option', { name: 'Script' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(filter, { key: 'ArrowDown' });
    expect(screen.getByRole('option', { name: /^Story/ }).getAttribute('aria-selected')).toBe('true');
  });
});
