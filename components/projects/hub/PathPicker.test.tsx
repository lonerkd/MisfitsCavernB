// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MILESTONES, toSignals } from '@/lib/os/progress';
import { NEED_TITLES, NO_PROJECT_PATH } from '@/lib/os/project-path';

const signals = toSignals({ project_type: 'Film', status: 'development' })!;
vi.mock('@/lib/hooks/useProjectProgress', () => ({ useProjectProgress: () => ({ signals }) }));
import { PathPicker } from './PathPicker';

afterEach(cleanup);
const open = () => fireEvent.click(screen.getByRole('button', { expanded: false }));

describe('PathPicker', () => {
  it('switches a milestone off for this project', () => {
    const onChange = vi.fn();
    render(<PathPicker projectId="p" path={NO_PROJECT_PATH} onChange={onChange} accent="#000" />);
    open();
    const first = MILESTONES.find((m) => !m.formats)!;
    fireEvent.click(screen.getByRole('switch', { name: `track ${first.label}` }));
    expect(onChange).toHaveBeenCalledWith({ skip_milestones: [first.id], skip_needs: [] });
  });
  it('keeps a switched-off item listed, and switches it back on', () => {
    const onChange = vi.fn();
    render(<PathPicker projectId="p" path={{ skip_milestones: [], skip_needs: ['brief.open'] }} onChange={onChange} accent="#000" />);
    expect(screen.getByRole('button').textContent).toBe('1 switched off');
    open();
    const sw = screen.getByRole('switch', { name: `track ${NEED_TITLES['brief.open']}` });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(sw);
    expect(onChange).toHaveBeenCalledWith(NO_PROJECT_PATH);
  });
});
