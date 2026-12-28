// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

// A finished path is one quiet line inside the Path, not a card with its own heading (3.57).
const view = vi.hoisted(() => ({ next: null as null | { id: string }, totals: { done: 12, total: 12 } }));
vi.mock('./useGuideView', () => ({
  useGuideView: () => ({ loaded: true, progress: { done: [], hidden: false }, progressLoaded: true, update: vi.fn(), profile: {}, view: { next: view.next, totals: view.totals } }),
}));
vi.mock('@/lib/guides/useGuidance', () => ({ useGuidance: () => ({ state: { off: false } }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
import { NextCard } from './NextCard';

afterEach(cleanup);
const props = { projectId: 'p', signals: {} as never, isOwner: true, format: null, structure: null, userId: 'u', role: null };

describe('NextCard when every step is done', () => {
  it('inside the Path it is one line with no eyebrow or heading', () => {
    render(<NextCard bare {...props} />);
    expect(screen.getByText('Every step is done.')).toBeTruthy();
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.queryByText(/12 of 12 steps/)).toBeNull();
  });

  it('on its own it keeps its card, eyebrow and heading', () => {
    render(<NextCard {...props} />);
    expect(screen.getByRole('heading', { name: 'Every step is done.' })).toBeTruthy();
    expect(screen.getByText(/12 of 12 steps/)).toBeTruthy();
  });
});
