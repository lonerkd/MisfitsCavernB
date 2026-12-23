// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ColourView } from './ColourView';
import { TitlesView } from './TitlesView';

// What Colour and Titles show while their rows load and when the load fails.
const t = vi.hoisted(() => ({ status: 'loading' as 'loading' | 'error', reload: vi.fn(async () => undefined) }));

vi.mock('./useKindItems', () => ({ useKindItems: () => ({ rows: [], status: t.status, reload: t.reload }) }));
vi.mock('../StudioContext', () => ({ useStudio: () => ({ project: { id: 'p1', creator_id: 'u1' } }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/supabase/crew-management', () => ({ getProjectTeam: vi.fn(async () => []) }));

afterEach(() => { cleanup(); t.reload.mockClear(); });

describe.each([
  ['Colour', ColourView, 'Loading the looks', 'Could not load the looks.'],
  ['Titles', TitlesView, 'Loading the credits', 'Could not load the credits.'],
] as const)('%s', (_name, View, loading, failed) => {
  it('shows a labelled skeleton while loading', () => {
    t.status = 'loading';
    render(<View />);
    expect(screen.getByLabelText(loading)).toBeTruthy();
  });

  it('says the load failed and tries again on request', () => {
    t.status = 'error';
    render(<View />);
    expect(screen.getByRole('alert').textContent).toContain(failed);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(t.reload).toHaveBeenCalledTimes(1);
  });
});
