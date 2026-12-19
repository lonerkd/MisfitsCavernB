// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const setActiveProject = vi.fn();
const state = { activeProject: { id: 'other' } as { id: string } | null };
vi.mock('@/lib/os/hooks', () => ({
  useProject: () => ({ projects: [{ id: 'other' }, { id: 'p1' }], activeProject: state.activeProject, setActiveProject }),
}));
vi.mock('next/link', () => ({
  default: ({ href, onClick, children, ...rest }: { href: string; onClick?: (e: React.MouseEvent) => void; children: React.ReactNode }) => (
    <a href={href} {...rest} onClick={(e) => { onClick?.(e); e.preventDefault(); }}>{children}</a>
  ),
}));

import { PlaceLink } from './Bricks';

afterEach(() => { cleanup(); setActiveProject.mockClear(); state.activeProject = { id: 'other' }; });

describe('PlaceLink: a place opens in the project it belongs to', () => {
  it('a Studio place names the project in its address', () => {
    render(<PlaceLink place={{ kind: 'studio', tab: 'production', view: 'schedule' }} projectId="p1" className="x">Go</PlaceLink>);
    expect(screen.getByRole('link').getAttribute('href')).toBe('/studio?tab=production&view=schedule&project=p1');
  });

  it('the editor makes this project the active one before it opens, when another was active', () => {
    render(<PlaceLink place={{ kind: 'path', path: '/editor' }} projectId="p1" className="x">Write</PlaceLink>);
    fireEvent.click(screen.getByRole('link'));
    expect(setActiveProject).toHaveBeenCalledWith({ id: 'p1' });
  });

  it('leaves the active project alone when it is already this one', () => {
    state.activeProject = { id: 'p1' };
    render(<PlaceLink place={{ kind: 'path', path: '/editor' }} projectId="p1" className="x">Write</PlaceLink>);
    fireEvent.click(screen.getByRole('link'));
    expect(setActiveProject).not.toHaveBeenCalled();
  });
});
