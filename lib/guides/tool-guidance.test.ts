import { describe, expect, it } from 'vitest';
import { stepForTab, stepForTool } from './tool-guidance';
import type { GuideStep, GuideView } from './engine';

const step = (id: string, view: string, done = false): GuideStep => ({
  id, title: id, phase: 'production', phaseIndex: 2, place: { kind: 'studio', tab: 'production', view: view as never },
  hours: 1, done, auto: false, learn: false, progress: null, reads: [], text: { do: `do ${id}` },
});
const guide = (steps: GuideStep[], next: GuideStep | null): GuideView => ({
  workflow: {} as never, depth: 'tips', phases: [{ id: 'production', label: 'Production', index: 2, steps, done: 0, total: steps.length }],
  currentIndex: 2, next, thisWeek: [], hoursLeft: 0, weeksLeft: 0, totals: { done: 0, total: steps.length },
});

describe('the guide step for a tool', () => {
  it('shows the guide’s own next step when it lives in this tool', () => {
    const a = step('a', 'money'), b = step('b', 'money');
    expect(stepForTool(guide([a, b], b), 'money')?.id).toBe('b');
  });
  it('else the first open step that lives here, never a done one or another tool’s', () => {
    const done = step('d', 'money', true), open = step('o', 'money'), other = step('x', 'crew');
    expect(stepForTool(guide([other, done, open], other), 'money')?.id).toBe('o');
    expect(stepForTool(guide([other], other), 'money')).toBeNull();
  });
  it('says nothing without a guide', () => {
    expect(stepForTool(null, 'money')).toBeNull();
  });
});

describe('the guide step for a Studio tab', () => {
  const at = (id: string, tab: 'story' | 'post' | 'share', section?: string, done = false): GuideStep => ({
    ...step(id, 'x', done), place: { kind: 'studio', tab, ...(section ? { section: section as never } : {}) },
  });
  it('finds a step whose place is the tab, and matches the section when one is named', () => {
    const cut = at('cut', 'post'), share = at('share', 'share'), shots = at('shots', 'story', 'scenes');
    const g = guide([cut, share, shots], cut);
    expect(stepForTab(g, 'post')?.id).toBe('cut');
    expect(stepForTab(g, 'share')?.id).toBe('share');
    expect(stepForTab(g, 'story', 'scenes')?.id).toBe('shots');
    expect(stepForTab(g, 'story', 'characters')).toBeNull();
  });
  it('skips done steps, prefers the guide’s next, and says nothing without a guide', () => {
    const a = at('a', 'post', undefined, true), b = at('b', 'post'), c = at('c', 'post');
    expect(stepForTab(guide([a, b, c], c), 'post')?.id).toBe('c');
    expect(stepForTab(guide([a, b], null), 'post')?.id).toBe('b');
    expect(stepForTab(null, 'post')).toBeNull();
  });
});
