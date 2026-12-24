import { describe, expect, it, vi } from 'vitest';
import { onSetActivity } from './onSetActivity';

const running = { label: 'On set · Day 2', line: { short: 'Rolling · 1h', full: 'Rolling · 1h on set' }, away: () => {}, wrap: { projectId: 'p', sheetId: 's' } };

describe('the shoot day on the island', () => {
  it('holds a running day with a way to the tools and Wrap', () => {
    const wrap = vi.fn();
    const a = onSetActivity(running, () => {}, wrap)!;
    expect([a.title, a.detail, a.controls!.map((c) => c.label)]).toEqual(['On set · Day 2', 'Rolling · 1h on set', ['Open', 'Wrap', 'Step out']]);
    a.controls![1].run();
    expect(wrap).toHaveBeenCalledOnce();
  });
  it('offers no Open on the On set page itself', () => {
    expect(onSetActivity(running, undefined, () => {})!.controls!.map((c) => c.label)).toEqual(['Wrap', 'Step out']);
  });
  it('holds nothing off a shoot day, before the crew call, or once wrapped', () => {
    expect(onSetActivity(null, undefined, () => {})).toBeNull();
    expect(onSetActivity({ ...running, line: null, wrap: null }, undefined, () => {})).toBeNull();
    expect(onSetActivity({ ...running, wrap: null }, undefined, () => {})).toBeNull();
  });
});
