// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
afterEach(cleanup);
import { computeProgress, EMPTY_SIGNALS, type ProjectSignals } from '@/lib/os/progress';
import { placeHref } from '@/lib/os/place-href';
import { NextPress } from './NextPress';

const signals = (patch: Partial<ProjectSignals> = {}): ProjectSignals =>
  ({ ...EMPTY_SIGNALS, status: 'concept', project_type: 'Short Film', ...patch });

describe('NextPress', () => {
  it('shows stage, next press and evidence; whole card links to the place', () => {
    const s = signals({ logline: true, media: 12 });
    render(<NextPress projectId="p1" signals={s} progress={computeProgress(s)} />);
    expect(screen.getByText(/Next press · Shaping/)).toBeTruthy();
    expect(screen.getAllByText(/12 references/)[0]).toBeTruthy();
    const link = screen.getByRole('link', { name: /^Next press ·/ });
    expect(link.getAttribute('href')).toBe(placeHref({ kind: 'studio', tab: 'story', view: 'story' }, 'p1'));
  });

  it('Pre-production shape: Prep eyebrow, crew press, open fraction, behind-you line', () => {
    const s = signals({
      status: 'pre-production', logline: true, scripts: 1, scenes: 184, characters: 77,
      media: 1, media_shared: 1, cast_roles: 77, cast_roles_cast: 0,
      budget_lines: 19, breakdown_elements: 300, deliverables: 9, deliverables_done: 0, portfolio: 1,
    });
    const { container } = render(<NextPress projectId="p1" signals={s} progress={computeProgress(s)} />);
    expect(screen.getByText(/Next press · Prep/)).toBeTruthy();
    expect(container.textContent).not.toContain('Pre-Production');
    expect(screen.getByText('Bring in your crew')).toBeTruthy();
    // The spine row moved to PhasePanel's one timeline; this card is the press only.
    expect(container.querySelector('[data-spine]')).toBeNull();
    expect(screen.getByText(/Still open behind you:.*Gather five references/)).toBeTruthy();
    expect(screen.getByText(/Then: Cast a role/)).toBeTruthy();
  });

  it('folds a long backlog of earlier steps into one line with a count', () => {
    const s = signals({ status: 'production' });
    const { container } = render(<NextPress projectId="p1" signals={s} progress={computeProgress(s)} />);
    const line = container.textContent?.match(/Still open behind you: (\d+) steps from earlier phases, first [^·]+/);
    expect(line).toBeTruthy();
    expect(Number(line![1])).toBeGreaterThan(3);
    expect(container.textContent).not.toMatch(/\+\d+ more/);
  });

  it('one Next slot: deadline headlines, guide/lifecycle/brain are also-open', () => {
    const s = signals({ status: 'pre-production', logline: true, scripts: 1, selling_deadline: 'closes today' });
    render(<NextPress projectId="p1" signals={s} progress={computeProgress(s)}
      guide={{ label: 'Cast the leads', hint: 'Guide hint', place: { kind: 'hub' } }}
      brain={{ label: '3 scenes have no location', place: { kind: 'hub' } }} />);
    expect(screen.getByText('Deadline: closes today')).toBeTruthy();
    expect(screen.getByText(/Also open: Cast the leads/)).toBeTruthy();
    expect(screen.getByText(/3 scenes have no location/)).toBeTruthy();
  });

  it('guide headlines over lifecycle when no deadline is dated', () => {
    const s = signals({ logline: true, media: 12 });
    render(<NextPress projectId="p1" signals={s} progress={computeProgress(s)}
      guide={{ label: 'Outline three beats', hint: 'Guide hint', place: { kind: 'hub', anchor: 'guide' } }} />);
    expect(screen.getByRole('link', { name: /^Next press ·.*Outline three beats/ })).toBeTruthy();
  });

  it('renders nothing for an unphased format', () => {
    const s = signals({ format: { phase_labels: {}, skip_phases: [], skip_milestones: [], phased: false } });
    const { container } = render(<NextPress projectId="p1" signals={s} progress={computeProgress(s)} />);
    expect(container.firstChild).toBeNull();
  });

  it('says an untouched area in words, not as a status slug', () => {
    const s = signals({ logline: true });
    const { container } = render(<NextPress projectId="p1" signals={s} progress={computeProgress(s)} />);
    expect(container.textContent).toContain('· not started');
    expect(container.textContent).not.toContain('not-started');
  });
});
