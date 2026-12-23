// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ProjectPitchDeck } from './PitchDeck';
import { UnderTabHeaderContext } from './ToolHeader';
import type { Project } from '@/lib/os';

vi.mock('@/lib/supabase/scripts', () => ({ listScriptCharacters: vi.fn(async () => []) }));
vi.mock('@/lib/studio', () => ({ fetchScriptContent: vi.fn(async () => '') }));
vi.mock('@/lib/os/PresenceContext', () => ({ usePresence: () => ({ onlineUsers: [] }) }));
vi.mock('@/lib/os', () => ({ useCurrentUser: () => ({ user: null }) }));

afterEach(cleanup);

const project = { id: 'p1', title: 'Night Shift', description: 'A nurse finds a door.' } as Project;
const draw = () => render(
  <UnderTabHeaderContext.Provider value>
    <ProjectPitchDeck project={project} concepts={[]} beats={[]} scriptId={null} />
  </UnderTabHeaderContext.Provider>,
);

describe('ProjectPitchDeck', () => {
  it('is a second-level tool under the section header, with four slides', () => {
    draw();
    expect(screen.getByRole('heading', { level: 3, name: 'Pitch deck' })).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
    expect(screen.getAllByRole('heading', { level: 4 })).toHaveLength(4);
  });

  it('presents with arrows and Escape, and gives focus back', () => {
    draw();
    const present = screen.getByRole('button', { name: 'Present' });
    present.focus();
    fireEvent.click(present);
    const dialog = screen.getByRole('dialog', { name: 'Pitch deck presentation' });
    expect(document.activeElement).toBe(dialog);
    expect(screen.getByRole('status').textContent).toBe('1 / 4');
    expect((screen.getByRole('button', { name: 'Previous slide' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByRole('status').textContent).toBe('2 / 4');
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(screen.getByRole('status').textContent).toBe('1 / 4');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(present);
  });
});
