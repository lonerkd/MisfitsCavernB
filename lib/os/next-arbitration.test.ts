import { describe, expect, it } from 'vitest';
import { EMPTY_SIGNALS, type ProjectSignals } from './progress';
import { arbitrateNext, deadlineCandidate, type NextCandidate } from './next-arbitration';

const cand = (source: NextCandidate['source'], label: string): NextCandidate => ({
  source, label, hint: `${label} hint`, place: { kind: 'hub' },
});
const signals = (patch: Partial<ProjectSignals> = {}): ProjectSignals =>
  ({ ...EMPTY_SIGNALS, status: 'pre-production', project_type: 'Feature', ...patch });

describe('one Next slot arbitration (deadline > guide > lifecycle, brain also-open)', () => {
  it('deadline beats guide and lifecycle; losers and brain stay also-open', () => {
    const r = arbitrateNext({
      deadline: cand('deadline', 'Deadline: closes today'),
      guide: cand('guide', 'Cast the leads'),
      lifecycle: cand('lifecycle', 'Bring in your crew'),
      brain: { label: '3 scenes have no location', place: { kind: 'hub' } },
    });
    expect(r.winner?.source).toBe('deadline');
    expect(r.alsoOpen.map((a) => a.source)).toEqual(['guide', 'lifecycle', 'brain']);
  });

  it('guide beats lifecycle when no deadline is dated', () => {
    const r = arbitrateNext({ guide: cand('guide', 'Outline beats'), lifecycle: cand('lifecycle', 'Write the logline') });
    expect(r.winner?.label).toBe('Outline beats');
    expect(r.alsoOpen).toEqual([{ source: 'lifecycle', label: 'Write the logline', place: { kind: 'hub' } }]);
  });

  it('lifecycle is the floor, and brain never headlines alone', () => {
    expect(arbitrateNext({ lifecycle: cand('lifecycle', 'Bring in your crew') }).winner?.source).toBe('lifecycle');
    const brainOnly = arbitrateNext({ brain: { label: 'Needs work', place: { kind: 'hub' } } });
    expect(brainOnly.winner).toBeNull();
    expect(brainOnly.alsoOpen).toHaveLength(1);
  });

  it('dedupes an also-open that repeats the winner', () => {
    const r = arbitrateNext({
      guide: cand('guide', 'Bring in your crew'),
      lifecycle: cand('lifecycle', 'Bring in your crew'),
      brain: { label: 'bring in your crew', place: { kind: 'hub' } },
    });
    expect(r.alsoOpen).toEqual([]);
  });

  it('deadline candidate: shoot today and selling deadline only, never a slipped date', () => {
    expect(deadlineCandidate(signals({ shoot_start: '2026-12-13' }), '2026-12-13')?.label).toBe('Shoot day is today');
    expect(deadlineCandidate(signals({ shoot_start: '2026-12-01' }), '2026-12-13')).toBeNull();
    expect(deadlineCandidate(signals({ selling_deadline: 'closes in 2 days' }), '2026-12-13')?.label)
      .toBe('Deadline: closes in 2 days');
    expect(deadlineCandidate(signals(), '2026-12-13')).toBeNull();
  });
});
