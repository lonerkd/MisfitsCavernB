import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createActivityStore } from './activityStore';
import { holdNotice, NOTICE_HOLD_MS, noticeActivity, releaseNotice } from './noticeActivity';

describe('noticeActivity', () => {
  it('names the notification on one line, with Open when it links and always Dismiss', () => {
    const a = noticeActivity({ id: '1', title: 'Call sheet\nDay 2', body: 'Your call  07:15.', link: '/call/x' }, () => {}, () => {});
    expect(a).toMatchObject({ id: 'notice', kind: 'notice', title: 'Call sheet Day 2', detail: 'Your call 07:15.', tone: 'info' });
    expect(a.controls?.map((c) => c.label)).toEqual(['Open', 'Dismiss']);
    expect(noticeActivity({ id: '2', title: 'A note', link: null }, () => {}, () => {}).controls?.map((c) => c.label)).toEqual(['Dismiss']);
  });
});

describe('holdNotice', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { releaseNotice(); vi.useRealTimers(); });

  it('holds for the hold time, then lets go', () => {
    const store = createActivityStore();
    holdNotice({ id: '1', title: 'One' }, () => {}, NOTICE_HOLD_MS, store);
    expect(store.getSnapshot().map((a) => a.title)).toEqual(['One']);
    vi.advanceTimersByTime(NOTICE_HOLD_MS - 1);
    expect(store.getSnapshot()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(store.getSnapshot()).toHaveLength(0);
  });
  it('a newer notice takes the place of the older, and the older timer does not drop it', () => {
    const store = createActivityStore();
    holdNotice({ id: '1', title: 'One' }, () => {}, 1000, store);
    vi.advanceTimersByTime(900);
    holdNotice({ id: '2', title: 'Two' }, () => {}, 1000, store);
    vi.advanceTimersByTime(200);
    expect(store.getSnapshot().map((a) => a.title)).toEqual(['Two']);
    vi.advanceTimersByTime(800);
    expect(store.getSnapshot()).toHaveLength(0);
  });
  it('Open lets it go and then opens; Dismiss only lets it go', () => {
    const store = createActivityStore();
    const open = vi.fn();
    holdNotice({ id: '1', title: 'One', link: '/x' }, open, 1000, store);
    store.getSnapshot()[0].controls!.find((c) => c.id === 'open')!.run();
    expect(open).toHaveBeenCalledOnce();
    expect(store.getSnapshot()).toHaveLength(0);
    holdNotice({ id: '2', title: 'Two', link: '/x' }, open, 1000, store);
    store.getSnapshot()[0].controls!.find((c) => c.id === 'dismiss')!.run();
    expect(open).toHaveBeenCalledOnce();
    expect(store.getSnapshot()).toHaveLength(0);
  });
});
