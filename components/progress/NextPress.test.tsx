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

  it('renders nothing for an unphased format', () => {
    const s = signals({ format: { phase_labels: {}, skip_phases: [], skip_milestones: [], phased: false } });
    const { container } = render(<NextPress projectId="p1" signals={s} progress={computeProgress(s)} />);
    expect(container.firstChild).toBeNull();
  });
});
