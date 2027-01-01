import { describe, expect, it } from 'vitest';
import { liveDay, paceLine, pagesInWords, pickLiveSheet, type LiveDayInput, type LiveScene, type LiveShot } from './live-day';
import type { ScriptTake } from '@/lib/studio/lined-script';

const at = (t: string) => new Date(`2026-12-20T${t}:00`).toISOString();
const scene = (id: string, n: number, over: Partial<LiveScene> = {}): LiveScene => ({ id, scene_number: n, heading: `INT. ROOM ${n} - DAY`, title: '', est_duration: '4/8 pg', status: 'planned', shoot_day: 1, ...over });
const shot = (id: string, sceneId: string, n: string, over: Partial<LiveShot> = {}): LiveShot => ({ id, scene_id: sceneId, shot_number: n, order_index: null, status: null, ...over });
const take = (id: string, over: Partial<ScriptTake>): ScriptTake => ({ id, take: id, circle: false, ...over });

const base = (over: Partial<LiveDayInput> = {}): LiveDayInput => ({
  sheet: { id: 'd1', shoot_day: 1, shoot_date: '2026-12-20', estimated_wrap: '19:00' },
  clockRows: [{ kind: 'call', at: at('07:00') }, { kind: 'rolling', at: at('08:00') }],
  scenes: [scene('a', 1, { status: 'wrapped' }), scene('b', 2), scene('c', 3, { est_duration: '6/8 pg' }), scene('x', 9, { shoot_day: 2 })],
  shots: [shot('b1', 'b', '2A'), shot('b2', 'b', '2B'), shot('b3', 'b', '2C', { status: 'omitted' }), shot('c1', 'c', '3A'), shot('x1', 'x', '9A')],
  takes: [take('t1', { shot_id: 'b1', scene_ids: ['b'], circle: true, from_line: 1, to_line: 4 }), take('t2', { shot_id: 'b2', scene_ids: ['b'], from_line: 3, to_line: 6 })],
  now: new Date(`2026-12-20T11:10:00`),
  ...over,
});

describe('pagesInWords', () => {
  it('reads eighths as pages', () => {
    expect(pagesInWords(4)).toBe('4/8 page');
    expect(pagesInWords(8)).toBe('1 page');
    expect(pagesInWords(12)).toBe('1 4/8 pages');
    expect(pagesInWords(16)).toBe('2 pages');
  });
});

describe('paceLine', () => {
  it('is on pace within half a page, and says how far behind or ahead past that', () => {
    const p = { eighths: 40, onSetMinutes: 360, plannedMinutes: 720, phase: 'shooting' as const };
    expect(paceLine({ ...p, eighthsDone: 18 })).toBe('On pace');
    expect(paceLine({ ...p, eighthsDone: 8 })).toBe('About 1 4/8 pages behind');
    expect(paceLine({ ...p, eighthsDone: 28 })).toBe('About 1 page ahead');
  });
  it('says nothing before the camera rolls or without a planned day', () => {
    expect(paceLine({ eighths: 40, eighthsDone: 0, onSetMinutes: 30, plannedMinutes: 720, phase: 'prep' })).toBeNull();
    expect(paceLine({ eighths: 40, eighthsDone: 0, onSetMinutes: 30, plannedMinutes: null, phase: 'shooting' })).toBeNull();
  });
});

describe('pickLiveSheet', () => {
  it('finds today’s sheet, and the next one for the empty state', () => {
    const sheets = [{ shoot_day: 1, shoot_date: '2026-12-18' }, { shoot_day: 2, shoot_date: '2026-12-22' }, { shoot_day: 3, shoot_date: null }];
    expect(pickLiveSheet(sheets, '2026-12-18')).toEqual({ today: sheets[0], next: sheets[1] });
    expect(pickLiveSheet(sheets, '2026-12-20')).toEqual({ today: null, next: sheets[1] });
    expect(pickLiveSheet(sheets, '2026-12-23')).toEqual({ today: null, next: null });
  });
});

describe('liveDay', () => {
  it('says where the day stands, the scene now with its shots, and what is left', () => {
    const d = liveDay(base({ lineCounts: { b: 8 } }));
    expect(d.phase).toBe('shooting');
    expect(d.state).toBe('Shooting, 4h 10m in, wrap planned 19:00');
    expect(d.now?.scene_number).toBe(2);
    expect(d.now?.shots.map((s) => [s.shot, s.shot_done, s.covered, s.omitted])).toEqual([
      ['2A', true, true, false], ['2B', true, false, false], ['2C', false, false, true],
    ]);
    expect(d.now?.planned).toBe(2);
    expect(d.now?.covered).toBe(1);
    expect(d.now?.uncoveredLines).toBe(4);
    expect(d.left.map((s) => [s.scene_number, s.eighths, s.planned, s.covered])).toEqual([[3, 6, 1, 0]]);
    expect(d.allDone).toBe(false);
  });

  it('reads the day by its record: a scene linked to another day stays off this one, whatever number it carries', () => {
    const d = liveDay(base({
      sheet: { id: 'd1', shoot_day: 1, shoot_day_id: 'day-1', shoot_date: '2026-12-20', estimated_wrap: '19:00' },
      scenes: [scene('a', 1, { status: 'wrapped', shoot_day_id: 'day-1' }), scene('b', 2, { shoot_day_id: 'day-1' }), scene('c', 3, { shoot_day_id: 'day-2' }), scene('x', 9, { shoot_day: 2, shoot_day_id: 'day-1' })],
    }));
    expect(d.now?.scene_number).toBe(2);
    expect(d.left.map((s) => s.scene_number)).toEqual([9]);
  });

  it('shows no gap count when the scene’s lines are not known', () => {
    expect(liveDay(base()).now?.uncoveredLines).toBeNull();
  });

  it('reads lunch, prep, wrap and overtime in words', () => {
    expect(liveDay(base({ clockRows: [...base().clockRows, { kind: 'lunch', at: at('13:00') }], now: new Date('2026-12-20T13:20:00') })).state)
      .toBe('At lunch since 13:00, wrap planned 19:00');
    expect(liveDay(base({ clockRows: [{ kind: 'call', at: at('07:00') }], now: new Date('2026-12-20T07:30:00') })).state)
      .toBe('Crew called at 07:00, not rolling yet, wrap planned 19:00');
    expect(liveDay(base({ clockRows: [...base().clockRows, { kind: 'wrap', at: at('18:42') }], now: new Date('2026-12-20T20:00:00') })).state)
      .toBe('Wrapped at 18:42');
    expect(liveDay(base({ now: new Date('2026-12-20T19:30:00') })).state).toBe('Shooting, 12h 30m in, 30m past the planned wrap');
    expect(liveDay(base({ clockRows: [] })).state).toBe('Not started yet, wrap planned 19:00');
  });

  it('measures pace against the planned day', () => {
    // 12 hours planned, 4h10m on set: about 35% of 14 eighths ≈ 5 expected, 4 done: on pace (within half a page).
    expect(liveDay(base()).pace).toBe('On pace');
    // Still 4 done at 17:00 (10h of 12): about 12 of 14 expected.
    expect(liveDay(base({ now: new Date('2026-12-20T17:00:00') })).pace).toBe('About 1 page behind');
  });

  it('knows a day with no scenes, and a day that is done', () => {
    const empty = liveDay(base({ scenes: [scene('x', 9, { shoot_day: 2 })] }));
    expect(empty.noScenes).toBe(true);
    expect(empty.now).toBeNull();
    const done = liveDay(base({ scenes: [scene('a', 1, { status: 'wrapped' })] }));
    expect(done.allDone).toBe(true);
    expect(done.left).toEqual([]);
  });

  it('uses the given clock format', () => {
    expect(liveDay(base({ timeOf: () => '7 PM' })).state).toBe('Shooting, 4h 10m in, wrap planned 7 PM');
  });
});
