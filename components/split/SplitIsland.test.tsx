// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SplitIsland } from './SplitIsland';

afterEach(cleanup);

const projects = [
  { id: 'p1', title: 'Lighthouse', accent_color: '#e8431a' },
  { id: 'p2', title: 'Night Ferry', accent_color: null },
];

function mount(over: Partial<Parameters<typeof SplitIsland>[0]> = {}) {
  const props = {
    linked: true,
    onLinked: vi.fn(),
    projects,
    activeProjectId: 'p1',
    focusedLabel: 'Script',
    mapOpen: false,
    onToggleMap: vi.fn(),
    projectOpen: false,
    onProjectOpenChange: vi.fn(),
    onPickProject: vi.fn(),
    ...over,
  };
  render(<SplitIsland {...props} />);
  return props;
}

describe('the split island', () => {
  it('carries the switching verbs only: Map, project, Linked as the disc', () => {
    const props = mount();
    const island = screen.getByRole('navigation', { name: 'Split island' });
    expect(island).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Tool map for the focused pane \(Script\)/ }));
    expect(props.onToggleMap).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Switch project — Lighthouse is open/ })).toBeTruthy();
    const linked = screen.getByRole('switch', { name: 'Linked' });
    expect(linked.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(linked);
    expect(props.onLinked).toHaveBeenCalledWith(false);
  });

  it('the project list picks a project and closes', () => {
    const props = mount({ projectOpen: true });
    expect(screen.getByRole('option', { name: /Lighthouse/ }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getByRole('option', { name: /Night Ferry/ }));
    expect(props.onPickProject).toHaveBeenCalledWith(projects[1]);
    expect(props.onProjectOpenChange).toHaveBeenCalledWith(false);
  });

  it('arrows and Enter pick from the project list', () => {
    const props = mount({ projectOpen: true });
    const btn = screen.getByRole('button', { name: /Switch project/ });
    fireEvent.keyDown(btn, { key: 'ArrowDown' });
    fireEvent.keyDown(btn, { key: 'Enter' });
    expect(props.onPickProject).toHaveBeenCalledWith(projects[1]);
  });
});
