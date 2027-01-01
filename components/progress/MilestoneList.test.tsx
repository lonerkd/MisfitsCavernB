// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import type { ProjectProgress } from '@/lib/os/progress';

vi.mock('@/components/ui/lazyPanel', () => ({ lazyPanel: () => () => null }));
vi.mock('./Bricks', () => ({
  Brick: () => null,
  accentVars: () => ({}),
  PlaceLink: ({ children }: { children: React.ReactNode }) => <a href="#go">{children}</a>,
}));
import { MilestoneList } from './PhasePanel';
import { PackShapeContext } from '@/components/studio/StudioSections';
import { toPackShape } from '@/lib/os/studio-sections';
import { MILESTONE_ROLES } from '@/lib/os/phase-needs';

const ms = (id: string, done: boolean) => ({ id, label: id, hint: `hint ${id}`, done, place: { kind: 'project' } });
const progress = { phases: [{ milestones: [ms('a', true), ms('b', false), ms('c', false)] }] } as unknown as ProjectProgress;

afterEach(cleanup);

describe('MilestoneList', () => {
  it('marks only the first open milestone as the live row, and never a done one', () => {
    const { container } = render(<MilestoneList progress={progress} phaseIndex={0} projectId="p1" />);
    const rows = Array.from(container.querySelectorAll('li'));
    expect(rows).toHaveLength(3);
    const now = rows.map((r) => /milestoneNow/.test(r.className));
    expect(now).toEqual([false, true, false]);
  });
  it('draws only the milestones asked for, and still marks the phase\'s own next one', () => {
    const { container } = render(<MilestoneList progress={progress} phaseIndex={0} projectId="p1" only={new Set(['c'])} />);
    const rows = Array.from(container.querySelectorAll('li'));
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('c');
    // "b" is the phase's next, so "c" is not the live row and does not explain itself.
    expect(/milestoneNow/.test(rows[0].className)).toBe(false);
  });
  it('says a milestone the brief rules out is not for this project, with no Go link', () => {
    const p = { phases: [{ milestones: [{ ...ms('a', true), notFor: true }, ms('b', false)] }] } as unknown as ProjectProgress;
    const { container, getByText } = render(<MilestoneList progress={p} phaseIndex={0} projectId="p1" />);
    expect(container.querySelectorAll('li')[0].textContent).toMatch(/not for this project/i);
    expect(getByText(/rules this out/)).toBeTruthy();
    expect(container.querySelectorAll('li')[0].querySelector('a')).toBeNull();
  });
  describe('the crafts a milestone usually needs', () => {
    afterEach(() => { delete MILESTONE_ROLES.b; });
    it('names them on a pack with the production layer, and not on one without it', () => {
      MILESTONE_ROLES.b = ['Director'];
      const film = render(<MilestoneList progress={progress} phaseIndex={0} projectId="p1" />);
      expect(film.container.textContent).toContain('Usually: Director');
      cleanup();
      const song = render(
        <PackShapeContext.Provider value={toPackShape({ layers: ['core', 'story'] })}>
          <MilestoneList progress={progress} phaseIndex={0} projectId="p1" />
        </PackShapeContext.Provider>,
      );
      expect(song.container.textContent).not.toContain('Usually');
    });
  });
});
