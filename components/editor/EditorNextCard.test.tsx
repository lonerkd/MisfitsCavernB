// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { EditorNextCard } from './EditorNextCard';

const card = vi.hoisted(() => vi.fn((_: unknown) => <div data-testid="next-card" />));
const view = vi.hoisted(() => ({ as: null as string | null }));
vi.mock('@/components/guides/NextCard', () => ({ NextCard: card }));
vi.mock('@/lib/brief', () => ({ useBriefAnswer: () => 'three_act' }));
vi.mock('@/lib/os', () => ({ useCurrentUser: () => ({ user: { id: 'u1', role: 'Writer' } }) }));
vi.mock('@/lib/os/viewAs', () => ({ useViewAs: () => view.as, effectiveOwner: (o: boolean, as: string | null) => (as ? false : o) }));

const project = { id: 'p1', title: 'T', status: 'concept', creator_id: 'u1', accent_color: '#123456' };
const signals = { project_type: 'Short Film' } as never;

describe('EditorNextCard', () => {
  beforeEach(() => { card.mockClear(); view.as = null; });
  afterEach(cleanup);

  it('gives the Next card the same facts the project page does', () => {
    render(<EditorNextCard project={project} signals={signals} />);
    expect(screen.getByTestId('next-card')).toBeTruthy();
    expect(card.mock.calls[0][0]).toMatchObject({
      projectId: 'p1', isOwner: true, format: 'Short Film', structure: 'three_act',
      compact: true, accent: '#123456', userId: 'u1', role: 'Writer', projectOff: false,
    });
  });

  it('follows View as and the project’s own guidance switch', () => {
    view.as = 'crew';
    render(<EditorNextCard project={{ ...project, settings: { guidanceOff: true } as never }} signals={signals} />);
    expect(card.mock.calls[0][0]).toMatchObject({ isOwner: false, projectOff: true });
  });

  it('draws nothing before the project’s figures are read', () => {
    render(<EditorNextCard project={project} signals={null} />);
    expect(screen.queryByTestId('next-card')).toBeNull();
  });
});
