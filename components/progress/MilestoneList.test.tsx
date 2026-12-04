// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import type { ProjectProgress } from '@/lib/os/progress';

vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('./Bricks', () => ({
  Brick: () => null,
  accentVars: () => ({}),
  PlaceLink: ({ children }: { children: React.ReactNode }) => <a href="#go">{children}</a>,
}));
import { MilestoneList } from './PhasePanel';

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
});
