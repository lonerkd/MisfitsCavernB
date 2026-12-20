// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
afterEach(cleanup);
import { computeProgress, EMPTY_SIGNALS, type ProjectSignals } from '@/lib/os/progress';
import { lifecycleOf } from '@/lib/os/lifecycle';
import { PhaseTimeline } from './PhaseTimeline';

const signals = (patch: Partial<ProjectSignals> = {}): ProjectSignals =>
  ({ ...EMPTY_SIGNALS, status: 'pre-production', project_type: 'Feature', ...patch });

describe('PhaseTimeline — the one timeline', () => {
  it('Pre-production shape: Prep current with fraction, Write open and unticked, words select phases', () => {
    const s = signals({
      logline: true, scripts: 1, scenes: 184, characters: 77, media: 1,
      cast_roles: 77, budget_lines: 19, breakdown_elements: 300, deliverables: 9, portfolio: 1,
    });
    const progress = computeProgress(s);
    const life = lifecycleOf(s, progress, '2026-12-13')!;
    const onSelect = vi.fn();
    const { container } = render(
      <PhaseTimeline spine={life.spine} progress={progress} selectedIndex={progress.currentIndex} onSelect={onSelect} />,
    );
    const prep = container.querySelector('[data-spine="prep"]')!;
    expect(prep.getAttribute('data-state')).toBe('current');
    expect(prep.textContent).toContain('Prep');
    expect(prep.textContent).toContain('2/12');
    const write = container.querySelector('[data-spine="write"]')!;
    expect(write.getAttribute('data-state')).toBe('open');
    expect(write.textContent).not.toContain('✓');
    // No second score language: no ring, no DEV/PRE abbreviations.
    expect(container.textContent).not.toContain('PRE');
    fireEvent.click(screen.getByRole('button', { name: /Release/ }));
    expect(onSelect).toHaveBeenCalledWith(progress.phases.findIndex((ph) => ph.id === 'delivery'));
  });

  it('reads a renamed phase in the format’s own word', () => {
    const rules = { phase_labels: { production: { label: 'Animation', abbr: 'ANIM' }, 'pre-production': { label: 'Boards & design', abbr: 'BOARD' } }, skip_phases: [], skip_milestones: [], approval_gates: [] };
    const s = signals({ status: 'production', project_type: 'Anime', format: rules as never });
    const progress = computeProgress(s);
    const life = lifecycleOf(s, progress, '2026-12-20')!;
    const { container } = render(<PhaseTimeline spine={life.spine} progress={progress} selectedIndex={progress.currentIndex} onSelect={() => {}} />);
    expect(container.querySelector('[data-spine="shoot"]')!.textContent).toContain('Animation');
    expect(container.querySelector('[data-spine="prep"]')!.textContent).toContain('Boards & design');
    expect(container.querySelector('[data-spine="write"]')!.textContent).toContain('Write');
  });

  it('draws the stages a format adds, with the current one marked', () => {
    const stages = [
      { id: 'storyboard', label: 'Storyboard', phase: 'pre-production' as const, done: 1, total: 1, state: 'done' as const },
      { id: 'layout', label: 'Layout', phase: 'pre-production' as const, done: 0, total: 1, state: 'current' as const },
    ];
    const s = signals({ status: 'pre-production' });
    const progress = computeProgress(s);
    const life = lifecycleOf(s, progress, '2026-12-20')!;
    const { container } = render(<PhaseTimeline spine={life.spine} progress={progress} selectedIndex={progress.currentIndex} onSelect={() => {}} stages={stages} />);
    const list = container.querySelector('[data-testid="format-stages"]')!;
    expect(list.textContent).toContain('Storyboard');
    expect(list.querySelector('[aria-current="step"]')!.textContent).toContain('Layout');
  });
});
