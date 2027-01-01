// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ getProvenance: vi.fn() }));
vi.mock('@/lib/intake/client', () => ({ getProvenance: mocks.getProvenance }));

import { ProvenancePanel } from './ProvenancePanel';

const root = { id: 'root', kind: 'note', label: 'The thing', tier: 'concept' };
const walk = (over: Record<string, unknown> = {}) => ({
  root: 'root',
  nodes: [
    root,
    { id: 'a', kind: 'spark', label: 'Foghorn idea', tier: 'spark' },
    { id: 'b', kind: 'scene', label: 'INT. KITCHEN - DAY', tier: 'craft' },
  ],
  edges: [{ id: 'e1', from: 'a', to: 'root', kind: 'derived_from', backwards: false }],
  truncated: false,
  kept_from: { kept_at: '2026-12-30T10:00:00Z' },
  ...over,
});

beforeEach(() => { vi.clearAllMocks(); mocks.getProvenance.mockResolvedValue(walk()); });
afterEach(() => { cleanup(); });

describe('ProvenancePanel', () => {
  it('groups the chain by tier (root left out), names the link kinds, and says kept_from', async () => {
    render(<ProvenancePanel projectId="p1" entityId="root" />);
    expect(await screen.findByText(/You kept the spark this came from/)).toBeTruthy();
    expect(screen.getByText('Spark · 1')).toBeTruthy();
    expect(screen.getByText('Craft · 1')).toBeTruthy();
    expect(screen.getByText('Foghorn idea')).toBeTruthy();
    expect(screen.getByText('INT. KITCHEN - DAY')).toBeTruthy();
    expect(screen.queryByText('The thing')).toBeNull();
    expect(screen.getByText(/derived_from/)).toBeTruthy();
    expect(mocks.getProvenance).toHaveBeenCalledWith('p1', 'root');
  });

  it('clicking a node opens it in the card trail', async () => {
    const onOpen = vi.fn();
    render(<ProvenancePanel projectId="p1" entityId="root" onOpen={onOpen} />);
    fireEvent.click(await screen.findByRole('button', { name: /Foghorn idea/ }));
    expect(onOpen).toHaveBeenCalledWith('a');
  });

  it('says so plainly when nothing is linked yet', async () => {
    mocks.getProvenance.mockResolvedValue(walk({ nodes: [root], edges: [], kept_from: null }));
    render(<ProvenancePanel projectId="p1" entityId="root" />);
    expect(await screen.findByText(/Nothing is linked to this yet/)).toBeTruthy();
  });

  it('notes a truncated chain', async () => {
    mocks.getProvenance.mockResolvedValue(walk({ truncated: true }));
    render(<ProvenancePanel projectId="p1" entityId="root" />);
    expect(await screen.findByText(/This chain is long/)).toBeTruthy();
  });

  it('a load failure says so and Try again reloads', async () => {
    mocks.getProvenance.mockRejectedValueOnce(new Error('down'));
    render(<ProvenancePanel projectId="p1" entityId="root" />);
    expect(await screen.findByText(/Could not trace where this came from/)).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
    expect(await screen.findByText('Foghorn idea')).toBeTruthy();
  });
});
