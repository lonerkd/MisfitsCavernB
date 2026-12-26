// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ProjectCavern } from './ProjectCavern';
import type { CavernRoom } from '@/lib/brain/cavern';
import type { ProjectNeed } from '@/lib/brain/needs';
import type { Recommendations } from '@/lib/brain/rank';

afterEach(() => { cleanup(); });

const need = (patch: Partial<ProjectNeed> & { id: string; domain: ProjectNeed['domain'] }): ProjectNeed => ({
  label: 'Cast', detail: 'Cast MAYA — 2 scenes blocked', capability: 'casting.decide', unblocks: 2, count: 1,
  place: { kind: 'studio', tab: 'production', view: 'crew' },
  ...patch,
});

const room = (patch: Partial<CavernRoom> & { domain: CavernRoom['domain'] }): CavernRoom => ({
  label: patch.domain, state: 'unlit', needs: [], top: null,
  home: { kind: 'studio', tab: 'production', view: 'readiness' },
  ...patch,
});

const QUIET: Recommendations = { items: [], quiet: true };

const rooms: CavernRoom[] = [
  room({ domain: 'scenes', label: 'Scenes', state: 'blocked', needs: [need({ id: 'scenes:cast', domain: 'scenes' })], top: need({ id: 'scenes:cast', domain: 'scenes' }) }),
  room({ domain: 'casting', label: 'Casting', state: 'flowing' }),
  room({ domain: 'budget', label: 'Budget', state: 'unlit' }),
];

describe('ProjectCavern — the hub cavern', () => {
  it('a blocked room is marked, counts its needs, and shows the top need', () => {
    render(<ProjectCavern projectId="p1" rooms={rooms} next={QUIET} blockedScenes={2} accent="#e8431a" />);
    expect(screen.getByText('1 need')).toBeTruthy();
    expect(screen.getAllByText('Cast MAYA — 2 scenes blocked').length).toBeGreaterThan(0);
    expect(screen.getByText(/2 scenes blocked · 1 room needs work/)).toBeTruthy();
  });

  it('a blocked room is a door to its top need’s fix', () => {
    render(<ProjectCavern projectId="p1" rooms={rooms} next={QUIET} blockedScenes={2} accent="#e8431a" />);
    const door = screen.getByRole('link', { name: /Cast MAYA/ });
    expect(door.getAttribute('href')).toBe('/studio?tab=production&view=crew&project=p1');
  });

  it('a flowing room is lit and says nothing blocks it', () => {
    render(<ProjectCavern projectId="p1" rooms={rooms} next={QUIET} blockedScenes={2} accent="#e8431a" />);
    expect(screen.getByText('Flowing')).toBeTruthy();
    expect(screen.getByText('Nothing blocking here.')).toBeTruthy();
  });

  it('an unread room is dark and honest about it — never drawn as flowing', () => {
    render(<ProjectCavern projectId="p1" rooms={rooms} next={QUIET} blockedScenes={2} accent="#e8431a" />);
    expect(screen.getByText('Not read')).toBeTruthy();
    expect(screen.getByText('The brain has not read this room yet.')).toBeTruthy();
    const door = screen.getByRole('link', { name: /has not read this room/ });
    expect(door.getAttribute('href')).toBe('/studio?tab=production&view=readiness&project=p1');
  });

  it('the also-open line speaks only when the ranking has something for this viewer', () => {
    const next: Recommendations = { items: [need({ id: 'scenes:cast', domain: 'scenes' }), need({ id: 'scenes:shots', domain: 'scenes', detail: 'No shots planned for 1 scene' })], quiet: false };
    const { rerender } = render(<ProjectCavern projectId="p1" rooms={rooms} next={next} blockedScenes={2} accent="#e8431a" />);
    expect(screen.getByText('Also open:')).toBeTruthy();
    expect(screen.getByText('· +1 more')).toBeTruthy();
    rerender(<ProjectCavern projectId="p1" rooms={rooms} next={QUIET} blockedScenes={2} accent="#e8431a" />);
    expect(screen.queryByText('Also open:')).toBeNull();
    // The Next press above already says it: the cavern does not repeat the line (3.83).
    rerender(<ProjectCavern projectId="p1" rooms={rooms} next={next} blockedScenes={2} accent="#e8431a" hideAlsoOpen />);
    expect(screen.queryByText('Also open:')).toBeNull();
  });

  it('an all-lit cavern says so in one line', () => {
    const lit: CavernRoom[] = [room({ domain: 'scenes', label: 'Scenes', state: 'flowing' }), room({ domain: 'budget', label: 'Budget', state: 'flowing' })];
    render(<ProjectCavern projectId="p1" rooms={lit} next={QUIET} blockedScenes={0} accent="#e8431a" />);
    expect(screen.getByText(/Every room the brain can read is lit/)).toBeTruthy();
  });

  describe('dismissing into the viewer’s memory (layer 2)', () => {
    const next: Recommendations = { items: [need({ id: 'scenes:cast', domain: 'scenes' })], quiet: false };

    it('no dismiss is offered when the surface was not given one', () => {
      render(<ProjectCavern projectId="p1" rooms={rooms} next={next} blockedScenes={2} accent="#e8431a" />);
      expect(screen.queryByRole('button', { name: /Dismiss:/ })).toBeNull();
    });

    it('the next-up line carries the dismissal for its need', () => {
      const onDismiss = vi.fn();
      render(<ProjectCavern projectId="p1" rooms={rooms} next={next} blockedScenes={2} accent="#e8431a" onDismiss={onDismiss} />);
      const buttons = screen.getAllByRole('button', { name: 'Dismiss: Cast MAYA — 2 scenes blocked' });
      expect(buttons.length).toBeGreaterThan(0);
      fireEvent.click(buttons[0]);
      expect(onDismiss).toHaveBeenCalledWith(expect.objectContaining({ id: 'scenes:cast' }));
    });

    it('a blocked room’s door carries the dismissal for its top need — and dismissing is not navigating', () => {
      const onDismiss = vi.fn();
      render(<ProjectCavern projectId="p1" rooms={rooms} next={QUIET} blockedScenes={2} accent="#e8431a" onDismiss={onDismiss} />);
      const button = screen.getByRole('button', { name: 'Dismiss: Cast MAYA — 2 scenes blocked' });
      fireEvent.click(button);
      expect(onDismiss).toHaveBeenCalledWith(expect.objectContaining({ id: 'scenes:cast' }));
      // WCAG 2.2 target size: the little round door button is at least 24 px (it was 22 and failed the accessibility spec).
      expect(parseInt(button.style.width, 10)).toBeGreaterThanOrEqual(24);
      expect(parseInt(button.style.height, 10)).toBeGreaterThanOrEqual(24);
      // The room stays marked — the cavern is the project’s state, not the viewer’s list.
      expect(screen.getByText('1 need')).toBeTruthy();
    });
  });

  it('offers the suggestion lane below the blockers, and a dismissal can be undone', () => {
    const onDismissOffer = vi.fn(); const onRestore = vi.fn();
    const offer = { id: 'stripboard:proposal', kind: 'stripboard' as const, label: 'A first board: 3 days', detail: '12 scenes placed', weight: 12, place: { kind: 'studio' as const, tab: 'production' as const, view: 'schedule' as const } };
    render(<ProjectCavern projectId="p1" rooms={rooms} next={QUIET} blockedScenes={0} accent="#e8431a" offers={[offer]} onDismissOffer={onDismissOffer} setAside={[{ id: 'scenes:cast', label: 'Cast MAYA' }]} onRestore={onRestore} />);
    expect(screen.getByText('A first board: 3 days')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss offer: A first board: 3 days' }));
    expect(onDismissOffer).toHaveBeenCalledWith(offer);
    fireEvent.click(screen.getByRole('button', { name: 'Undo: Cast MAYA' }));
    expect(onRestore).toHaveBeenCalledWith('scenes:cast');
  });

  it('says nothing about offers or set-aside needs when there are none', () => {
    render(<ProjectCavern projectId="p1" rooms={rooms} next={QUIET} blockedScenes={0} accent="#e8431a" />);
    expect(screen.queryByTestId('brain-offers')).toBeNull();
    expect(screen.queryByTestId('brain-set-aside')).toBeNull();
  });

  it('offers Why this? on the next-up need', () => {
    const top = need({ id: 'scenes:cast', domain: 'scenes' });
    render(<ProjectCavern projectId="p1" rooms={rooms} next={{ items: [top], quiet: false } as never} blockedScenes={2} accent="#e8431a" />);
    fireEvent.click(screen.getByRole('button', { name: 'Why this?' }));
    expect(screen.getByTestId('brain-why').textContent).toContain('Cast MAYA');
  });

  it('keeps room for the dismiss button beside the card\'s words', () => {
    const next: Recommendations = { items: [need({ id: 'scenes:cast', domain: 'scenes' })], quiet: false };
    const { container } = render(<ProjectCavern projectId="p1" rooms={rooms} next={next} blockedScenes={2} accent="#e8431a" onDismiss={() => {}} />);
    expect([...container.querySelectorAll('a')].some((a) => a.style.paddingRight === '48px')).toBe(true);
  });
});
