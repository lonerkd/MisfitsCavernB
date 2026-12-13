// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
afterEach(cleanup);
import { computeProgress, EMPTY_SIGNALS, placeHref, type ProjectSignals } from '@/lib/os/progress';
import { NextPress } from './NextPress';

const signals = (patch: Partial<ProjectSignals> = {}): ProjectSignals =>
  ({ ...EMPTY_SIGNALS, status: 'concept', project_type: 'Short Film', ...patch });

describe('NextPress', () => {
  it('shows stage, next press and evidence; whole card links to the place', () => {
    const s = signals({ logline: true, media: 12 });
    render(<NextPress projectId="p1" signals={s} progress={computeProgress(s)} />);
    expect(screen.getByText(/Next press · Shaping/)).toBeTruthy();
    expect(screen.getAllByText(/12 references/)[0]).toBeTruthy();
    const link = screen.getByRole('link', { name: /Next press:/ });
    expect(link.getAttribute('href')).toBe(placeHref({ kind: 'studio', tab: 'story', view: 'story' }, 'p1'));
  });

  it('Femme Fatale shape: Prep eyebrow, crew press, open fraction, behind-you line', () => {
    const s = signals({
      status: 'pre-production', logline: true, scripts: 1, scenes: 184, characters: 77,
      media: 1, media_shared: 1, cast_roles: 77, cast_roles_cast: 0,
      budget_lines: 19, breakdown_elements: 300, deliverables: 9, deliverables_done: 0, portfolio: 1,
    });
    const { container } = render(<NextPress projectId="p1" signals={s} progress={computeProgress(s)} />);
    expect(screen.getByText(/Next press · Prep/)).toBeTruthy();
    expect(container.textContent).not.toContain('Pre-Production');
    expect(screen.getByText('Bring in your crew')).toBeTruthy();
    expect(container.querySelector('[data-spine="prep"]')?.getAttribute('data-state')).toBe('current');
    expect(container.querySelector('[data-spine="prep"]')?.textContent).toContain('2/12');
    expect(container.querySelector('[data-spine="release"]')?.getAttribute('data-state')).toBe('ahead');
    expect(container.querySelector('[data-spine="write"]')?.textContent).not.toContain('✓');
    expect(screen.getByText(/Still open behind you:.*Gather five references/)).toBeTruthy();
    expect(screen.getByText(/Then: Cast a role/)).toBeTruthy();
  });

  it('renders nothing for an unphased format', () => {
    const s = signals({ format: { phase_labels: {}, skip_phases: [], skip_milestones: [], phased: false } });
    const { container } = render(<NextPress projectId="p1" signals={s} progress={computeProgress(s)} />);
    expect(container.firstChild).toBeNull();
  });
});
