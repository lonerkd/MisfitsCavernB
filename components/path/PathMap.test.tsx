// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { FormatRules } from '@/lib/os/phases';
import { computeProgress, EMPTY_SIGNALS, type ProjectSignals } from '@/lib/os/progress';
import { placeHref } from '@/lib/os/place-href';
import { PathMap } from './PathMap';
import type { MapPack } from './map';

afterEach(cleanup);

const signals = (patch: Partial<ProjectSignals> = {}): ProjectSignals => ({ ...EMPTY_SIGNALS, status: 'concept', project_type: 'Short Film', ...patch });

const MUSIC: FormatRules = {
  phase_labels: {
    development: { label: 'Idea', abbr: 'IDEA' }, production: { label: 'Make', abbr: 'MAKE' },
    'post-production': { label: 'Finish', abbr: 'FIN' }, delivery: { label: 'Share', abbr: 'OUT' },
  },
  skip_phases: ['pre-production'],
  skip_milestones: ['characters', 'casting', 'casting-complete', 'shots', 'schedule', 'call-sheet', 'wrap-first', 'wrap-all', 'breakdown', 'locations', 'permits', 'festival'],
};
const CORE_ONLY: MapPack = { shows: (key) => !key.startsWith('production:') && key !== 'scenes' && key !== 'story' && key !== 'characters' };

describe('PathMap', () => {
  it('opens on the stage the project is in, pins where it stands and links each place to where it is done', () => {
    const s = signals({ logline: true });
    render(<PathMap projectId="p1" progress={computeProgress(s)} />);
    expect(screen.getByRole('heading', { name: 'You are in Development' })).toBeTruthy();
    expect(screen.getByText(/Next place: Start the script/)).toBeTruthy();
    const here = screen.getByRole('button', { name: /Development: .*you are here/ });
    expect(here.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('link', { name: 'Start the script, you are here' }).getAttribute('href')).toBe(placeHref({ kind: 'path', path: '/editor' }, 'p1'));
    expect(screen.getByRole('link', { name: 'Write the logline, reached' })).toBeTruthy();
  });

  it('shows another stage on a tap, with the tools it opens still to pick up', () => {
    render(<PathMap projectId="p1" progress={computeProgress(signals())} />);
    fireEvent.click(screen.getByRole('button', { name: /^Pre-Production:/ }));
    expect(screen.getByText('Picked up when the project reaches Pre-Production')).toBeTruthy();
    expect(screen.getByText('Schedule & call sheets')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Schedule & call sheets/ })).toBeNull();
  });

  it('a music project sees its own stages and no set tools', () => {
    const { container } = render(<PathMap projectId="p1" progress={computeProgress(signals({ project_type: 'Single', format: MUSIC }))} pack={CORE_ONLY} />);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      expect.stringContaining('Idea'), expect.stringContaining('Make'), expect.stringContaining('Finish'), expect.stringContaining('Share'),
    ]);
    for (const stage of ['Make', 'Finish', 'Share']) fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${stage}:`) }));
    expect(container.textContent).not.toMatch(/call sheet|On set|Breakdown|Scenes & shot lists/i);
  });

  it('draws nothing for a project with no stages', () => {
    const { container } = render(<PathMap projectId="p1" progress={computeProgress(signals({ format: { phase_labels: {}, skip_phases: [], skip_milestones: [], phased: false } }))} />);
    expect(container.innerHTML).toBe('');
  });

  it('never speaks of streaks or lateness', () => {
    const { container } = render(<PathMap projectId="p1" progress={computeProgress(signals({ status: 'post-production' }))} />);
    expect(container.textContent).not.toMatch(/streak|late|overdue|behind schedule|days? (ago|left)/i);
  });
});

// The browser sweep (e2e/themes.spec.ts) reads each icon's width attribute; an unsized lucide icon reports 24.
describe('PathMap icons', () => {
  it('sizes every icon on the 12/14 steps, in every stage', () => {
    const { container } = render(<PathMap projectId="p1" progress={computeProgress(signals({ logline: true }))} />);
    for (const stage of ['Development', 'Pre-Production', 'Production']) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${stage}:`) }));
      const widths = [...container.querySelectorAll('svg.lucide')].map((s) => s.getAttribute('width'));
      expect(widths.length).toBeGreaterThan(0);
      expect(widths.filter((w) => w !== '12' && w !== '14')).toEqual([]);
    }
  });
});
