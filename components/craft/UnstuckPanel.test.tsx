// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { UnstuckPanel } from './UnstuckPanel';
import { EMPTY_SIGNALS } from '@/lib/os/progress';

const t = vi.hoisted(() => ({ readSignals: vi.fn(), getInterview: vi.fn() }));
vi.mock('@/lib/supabase/progress', () => ({ readSignals: t.readSignals }));
vi.mock('@/lib/supabase/story', () => ({ getInterview: t.getInterview, saveStructure: vi.fn() }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: () => {} }) }));

const entities = [
  { id: 's1', kind: 'scene', label: 'The vote' }, { id: 's2', kind: 'scene', label: 'The storm' }, { id: 's3', kind: 'scene', label: 'The boat' },
  { id: 'c1', kind: 'character', label: 'Ada' },
];
const links = [{ from_entity: 's2', to_entity: 'c1' }];
// Scene numbers held out of order: the script's order (ordinal) puts s2 in the middle.
const scenes = [{ id: 's1', scene_number: 30, ordinal: 0 }, { id: 's2', scene_number: 2, ordinal: 1 }, { id: 's3', scene_number: 12, ordinal: 2 }];

afterEach(() => { cleanup(); t.readSignals.mockReset(); t.getInterview.mockReset(); });

describe('UnstuckPanel', () => {
  it('reads nothing until Stuck? is pressed, then shows the four parts', async () => {
    t.readSignals.mockResolvedValue({ ...EMPTY_SIGNALS, status: 'concept' });
    t.getInterview.mockResolvedValue({ structureId: 'three-act', answers: {} });
    const onOpen = vi.fn();
    render(<UnstuckPanel projectId="p1" format="Feature" entity={entities[1]} entities={entities} links={links} scenes={scenes} onOpen={onOpen} />);
    expect(t.readSignals).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Stuck?' }));
    expect(await screen.findByRole('region', { name: /Stuck\? Help/ })).toBeTruthy();
    expect(screen.getByText('Try this')).toBeTruthy();
    expect(screen.getByText('Ask yourself')).toBeTruthy();
    // The middle scene of three sits at the midpoint of the chosen three-act structure.
    expect(await screen.findByText(/It sits near “Midpoint” in Three-act/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ada' }));
    expect(onOpen).toHaveBeenCalledWith('c1');
    expect(t.readSignals).toHaveBeenCalledWith('p1');
  });

  it('says so plainly when the Path cannot be read', async () => {
    t.readSignals.mockRejectedValue(new Error('offline'));
    render(<UnstuckPanel projectId="p1" format="Music" entity={{ id: 't1', kind: 'track', label: 'Salt' }} status="Idea" entities={[]} links={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Stuck?' }));
    expect(await screen.findByText(/Could not read the Path just now/)).toBeTruthy();
    expect(screen.getByText(/Nothing to point to yet/)).toBeTruthy();
    expect(screen.getByText(/built around/)).toBeTruthy();
    expect(t.getInterview).not.toHaveBeenCalled();
  });
});
